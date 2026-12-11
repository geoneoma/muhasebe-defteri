import React, { useEffect, useState } from 'react';
import {
  Alert,
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { FONTS, RADII, SPACING, TABULAR_STYLE } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { useFinance } from '../context/FinanceContext';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../constants/categories';
import {
  formatDayHeader,
  formatInputFromKurus,
  formatShortTime,
  formatTRY,
  parseAmountToKurus,
  sanitizeMoneyInput,
} from '../utils/format';
import { sendTestHabitNotification } from '../notify';

const ICON_OPTIONS = [
  'coffee-outline',
  'silverware-fork-knife',
  'bus',
  'cart-outline',
  'cash-fast',
  'gas-station-outline',
  'medical-bag',
  'flash-outline',
];

const HABIT_HOURS = [20, 21, 22];

export default function SettingsScreen({ visible, onClose }) {
  const { theme, isDark, toggleTheme, animatedColors } = useTheme();
  const c = theme.colors;
  const {
    wallets,
    quickButtons,
    monthlyBudgetLimitKurus,
    savingsGoalKurus,
    soundEnabled,
    hideBalances,
    notifyPrefs,
    scheduledNotifyCount,
    rpgBridgeLastSyncAt,
    rpgBridgeSyncing,
    syncRpgBridgeNow,
    toggleSoundEnabled,
    toggleHideBalances,
    upsertQuickButton,
    removeQuickButton,
    updateBudgetGoals,
    updateNotifyPrefs,
    resetAllData,
  } = useFinance();

  const [budgetText, setBudgetText] = useState('');
  const [goalText, setGoalText] = useState('');
  const [testingNotify, setTestingNotify] = useState(false);

  // Quick button form modal
  const [editingBtn, setEditingBtn] = useState(null);
  const [btnLabel, setBtnLabel] = useState('');
  const [btnIcon, setBtnIcon] = useState('coffee-outline');
  const [btnType, setBtnType] = useState('expense');
  const [btnAmountText, setBtnAmountText] = useState('');
  const [btnCategory, setBtnCategory] = useState('yemek');
  const [btnAskMethod, setBtnAskMethod] = useState(true);
  const [btnWalletId, setBtnWalletId] = useState(null);
  const [btnTargetWalletId, setBtnTargetWalletId] = useState(null);

  useEffect(() => {
    if (visible) {
      setBudgetText(formatInputFromKurus(monthlyBudgetLimitKurus));
      setGoalText(formatInputFromKurus(savingsGoalKurus));
    }
  }, [visible, monthlyBudgetLimitKurus, savingsGoalKurus]);

  const handleToggleMasterNotify = async (nextVal) => {
    const res = await updateNotifyPrefs(
      { enabled: nextVal },
      { requestPermission: nextVal }
    );
    if (nextVal && !res.granted) {
      Alert.alert(
        'Bildirim İzni Gerekli',
        'Android ayarlarından Muhasebe Defteri için bildirim izni vermeniz gerekiyor.'
      );
    }
  };

  const handleSendTestHabit = async () => {
    setTestingNotify(true);
    try {
      const res = await sendTestHabitNotification();
      if (res.sent) {
        Alert.alert(
          'Test Bildirimi Planlandı',
          '3 saniye içinde Evet / Hayır butonlu bildirim gelecektir.'
        );
      } else {
        Alert.alert(
          'Bildirim Gönderilemedi',
          'Cihazda bildirim izni verilmemiş olabilir veya bu ortam yerel bildirimleri desteklemiyor.'
        );
      }
    } finally {
      setTestingNotify(false);
    }
  };

  const handleSaveGoals = async () => {
    const budgetKurus = parseAmountToKurus(budgetText);
    const goalKurus = parseAmountToKurus(goalText);
    if (budgetKurus === null || goalKurus === null) {
      Alert.alert('Geçersiz Değer', 'Lütfen geçerli limit ve hedef giriniz.');
      return;
    }
    try {
      await updateBudgetGoals({
        budgetLimitKurus: budgetKurus,
        goalKurus,
      });
      Alert.alert('Kaydedildi', 'Bütçe limiti ve birikim hedefi güncellendi.');
    } catch (err) {
      Alert.alert('Hata', err.message || 'Güncellenemedi.');
    }
  };

  const openQuickButtonForm = (btn = null) => {
    if (btn) {
      setEditingBtn(btn);
      setBtnLabel(btn.label);
      setBtnIcon(btn.icon || 'flash-outline');
      setBtnType(btn.type || 'expense');
      setBtnAmountText(
        btn.amount_kurus > 0 ? formatInputFromKurus(btn.amount_kurus) : ''
      );
      setBtnCategory(btn.category_key || 'diger');
      setBtnAskMethod(Boolean(btn.ask_payment_method));
      setBtnWalletId(btn.default_wallet_id || wallets[0]?.id || null);
      setBtnTargetWalletId(
        btn.default_target_wallet_id || wallets[1]?.id || wallets[0]?.id || null
      );
    } else {
      setEditingBtn({});
      setBtnLabel('');
      setBtnIcon('coffee-outline');
      setBtnType('expense');
      setBtnAmountText('');
      setBtnCategory('yemek');
      setBtnAskMethod(true);
      setBtnWalletId(wallets[0]?.id || null);
      setBtnTargetWalletId(wallets[1]?.id || wallets[0]?.id || null);
    }
  };

  const handleSaveQuickButton = async () => {
    const amountKurus = btnAmountText
      ? parseAmountToKurus(btnAmountText) || 0
      : 0;
    if (!btnLabel.trim()) {
      Alert.alert('Eksik Bilgi', 'Buton adını giriniz.');
      return;
    }
    try {
      await upsertQuickButton({
        id: editingBtn?.id || null,
        label: btnLabel,
        icon: btnIcon,
        type: btnType,
        amountKurus,
        categoryKey: btnType === 'transfer' ? 'virman' : btnCategory,
        defaultWalletId: btnWalletId,
        defaultTargetWalletId: btnType === 'transfer' ? btnTargetWalletId : null,
        askPaymentMethod: btnAskMethod,
      });
      setEditingBtn(null);
    } catch (err) {
      Alert.alert('Hata', err.message || 'Hızlı buton kaydedilemedi.');
    }
  };

  const confirmDeleteQuickButton = (btn) => {
    Alert.alert(
      'Hızlı Butonu Sil',
      `"${btn.label}" butonunu silmek istiyor musunuz?`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: () => removeQuickButton(btn.id),
        },
      ]
    );
  };

  const confirmResetAll = () => {
    Alert.alert(
      'Her Şeyi Sıfırla',
      'Tüm gelir/gider kayıtları, cüzdan bakiyeleri, kredi kartları, krediler, abonelikler ve bildirimler sıfırlanacak. Bu işlem geri alınamaz.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Evet, Sıfırla',
          style: 'destructive',
          onPress: async () => {
            await resetAllData();
            onClose();
          },
        },
      ]
    );
  };

  const categoryPool =
    btnType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const lastSyncLabel = rpgBridgeLastSyncAt
    ? `${formatDayHeader(rpgBridgeLastSyncAt)} ${formatShortTime(rpgBridgeLastSyncAt)}`
    : 'Henüz yok';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <Animated.View style={[styles.safe, { backgroundColor: animatedColors.bg }]}>
        <SafeAreaView style={styles.safe}>
          <Animated.View
            style={[
              styles.header,
              { borderBottomColor: animatedColors.borderSubtle },
            ]}
          >
            <Text style={[styles.headerTitle, { color: c.textPrimary }]}>
              Ayarlar & Tercihler
            </Text>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              style={[styles.closeBtn, { backgroundColor: c.surface }]}
            >
              <MaterialCommunityIcons
                name="close"
                size={20}
                color={c.textSecondary}
              />
            </Pressable>
          </Animated.View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Appearance, Privacy & Sound */}
          <Text
            style={[
              styles.sectionTitle,
              { color: c.textPrimary, marginBottom: SPACING.sm },
            ]}
          >
            Görünüm, Gizlilik & Ses
          </Text>
          <Animated.View
            style={[
              styles.card,
              {
                backgroundColor: animatedColors.surface,
                borderColor: animatedColors.border,
              },
            ]}
          >
            <View style={styles.switchRow}>
              <View style={styles.flex}>
                <Text style={[styles.switchTitle, { color: c.textPrimary }]}>
                  Karanlık Tema
                </Text>
                <Text style={[styles.switchSub, { color: c.textSecondary }]}>
                  {isDark
                    ? 'Antrasit & lacivert gece modu'
                    : 'Sıcak krem defter modu'}
                </Text>
              </View>
              <Switch
                value={isDark}
                onValueChange={toggleTheme}
                trackColor={{ false: c.border, true: c.primary }}
              />
            </View>

            <View
              style={[
                styles.switchRow,
                styles.dividerTop,
                { borderTopColor: c.borderSubtle },
              ]}
            >
              <View style={styles.flex}>
                <Text style={[styles.switchTitle, { color: c.textPrimary }]}>
                  Bakiyeleri Gizle
                </Text>
                <Text style={[styles.switchSub, { color: c.textSecondary }]}>
                  Tüm tutarları ekranda ₺•••••• olarak maskeler
                </Text>
              </View>
              <Switch
                value={hideBalances}
                onValueChange={toggleHideBalances}
                trackColor={{ false: c.border, true: c.primary }}
              />
            </View>

            <View
              style={[
                styles.switchRow,
                styles.dividerTop,
                { borderTopColor: c.borderSubtle },
              ]}
            >
              <View style={styles.flex}>
                <Text style={[styles.switchTitle, { color: c.textPrimary }]}>
                  Ses Efektleri
                </Text>
                <Text style={[styles.switchSub, { color: c.textSecondary }]}>
                  Cihaz sessiz veya titreşim modundaysa otomatik susar
                </Text>
              </View>
              <Switch
                value={soundEnabled}
                onValueChange={toggleSoundEnabled}
                trackColor={{ false: c.border, true: c.primary }}
              />
            </View>
          </Animated.View>

          {/* Notifications Section */}
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>
              Hatırlatmalar & Bildirimler
            </Text>
            {notifyPrefs.enabled ? (
              <View
                style={[styles.countPill, { backgroundColor: c.incomeSoft }]}
              >
                <Text
                  style={[
                    styles.countPillText,
                    { color: c.income },
                    TABULAR_STYLE,
                  ]}
                >
                  {scheduledNotifyCount} planlı
                </Text>
              </View>
            ) : null}
          </View>

          <Animated.View
            style={[
              styles.card,
              {
                backgroundColor: animatedColors.surface,
                borderColor: animatedColors.border,
              },
            ]}
          >
            <View style={styles.switchRow}>
              <View style={styles.flex}>
                <Text style={[styles.switchTitle, { color: c.textPrimary }]}>
                  Bildirimleri Etkinleştir
                </Text>
                <Text style={[styles.switchSub, { color: c.textSecondary }]}>
                  Son ödemeler, ay sonu birikimi ve günlük alışkanlık takibi
                </Text>
              </View>
              <Switch
                value={Boolean(notifyPrefs.enabled)}
                onValueChange={handleToggleMasterNotify}
                trackColor={{ false: c.border, true: c.primary }}
              />
            </View>

            {notifyPrefs.enabled ? (
              <>
                <View
                  style={[
                    styles.switchRow,
                    styles.dividerTop,
                    { borderTopColor: c.borderSubtle },
                  ]}
                >
                  <View style={styles.flex}>
                    <Text style={[styles.subSwitchTitle, { color: c.textPrimary }]}>
                      Kart Son Ödeme Hatırlatması
                    </Text>
                    <Text style={[styles.switchSub, { color: c.textMuted }]}>
                      Son ödeme tarihinden 2 gün önce uyarır
                    </Text>
                  </View>
                  <Switch
                    value={Boolean(notifyPrefs.cardDue)}
                    onValueChange={(v) => updateNotifyPrefs({ cardDue: v })}
                    trackColor={{ false: c.border, true: c.primary }}
                  />
                </View>

                <View
                  style={[
                    styles.switchRow,
                    styles.dividerTop,
                    { borderTopColor: c.borderSubtle },
                  ]}
                >
                  <View style={styles.flex}>
                    <Text style={[styles.subSwitchTitle, { color: c.textPrimary }]}>
                      Abonelik Yenilemeleri
                    </Text>
                    <Text style={[styles.switchSub, { color: c.textMuted }]}>
                      Yenilemeden 1 gün önce hatırlatır
                    </Text>
                  </View>
                  <Switch
                    value={Boolean(notifyPrefs.subDue)}
                    onValueChange={(v) => updateNotifyPrefs({ subDue: v })}
                    trackColor={{ false: c.border, true: c.primary }}
                  />
                </View>

                <View
                  style={[
                    styles.switchRow,
                    styles.dividerTop,
                    { borderTopColor: c.borderSubtle },
                  ]}
                >
                  <View style={styles.flex}>
                    <Text style={[styles.subSwitchTitle, { color: c.textPrimary }]}>
                      Banka Kredisi Taksitleri
                    </Text>
                    <Text style={[styles.switchSub, { color: c.textMuted }]}>
                      Taksit gününden 2 gün önce uyarır
                    </Text>
                  </View>
                  <Switch
                    value={Boolean(notifyPrefs.loanDue)}
                    onValueChange={(v) => updateNotifyPrefs({ loanDue: v })}
                    trackColor={{ false: c.border, true: c.primary }}
                  />
                </View>

                <View
                  style={[
                    styles.switchRow,
                    styles.dividerTop,
                    { borderTopColor: c.borderSubtle },
                  ]}
                >
                  <View style={styles.flex}>
                    <Text style={[styles.subSwitchTitle, { color: c.textPrimary }]}>
                      Ay Sonu Birikim Güncellemesi
                    </Text>
                    <Text style={[styles.switchSub, { color: c.textMuted }]}>
                      Her ayın son günü saat 19:00’da hatırlatır
                    </Text>
                  </View>
                  <Switch
                    value={Boolean(notifyPrefs.monthEndSavings)}
                    onValueChange={(v) =>
                      updateNotifyPrefs({ monthEndSavings: v })
                    }
                    trackColor={{ false: c.border, true: c.primary }}
                  />
                </View>

                <View
                  style={[
                    styles.switchRow,
                    styles.dividerTop,
                    { borderTopColor: c.borderSubtle },
                  ]}
                >
                  <View style={styles.flex}>
                    <Text style={[styles.subSwitchTitle, { color: c.textPrimary }]}>
                      Günlük Alışkanlık (Evet / Hayır)
                    </Text>
                    <Text
                      style={[
                        styles.switchSub,
                        { color: c.textMuted },
                      ]}
                    >
                      &ldquo;Bugünkü harcamalarını girdin mi?&rdquo;
                    </Text>
                  </View>
                  <Switch
                    value={Boolean(notifyPrefs.habitDaily)}
                    onValueChange={(v) => updateNotifyPrefs({ habitDaily: v })}
                    trackColor={{ false: c.border, true: c.primary }}
                  />
                </View>

                {notifyPrefs.habitDaily ? (
                  <View style={styles.hourRow}>
                    <Text style={[styles.hourLabel, { color: c.textSecondary }]}>
                      Hatırlatma Saati:
                    </Text>
                    <View style={styles.hourPills}>
                      {HABIT_HOURS.map((h) => {
                        const active = notifyPrefs.habitHour === h;
                        return (
                          <Pressable
                            key={h}
                            onPress={() =>
                              updateNotifyPrefs({ habitHour: h, habitMinute: 0 })
                            }
                            style={[
                              styles.hourPill,
                              {
                                backgroundColor: active
                                  ? c.incomeSoft
                                  : c.surfaceElevated,
                                borderColor: active ? c.primary : c.borderSubtle,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.hourPillText,
                                {
                                  color: active ? c.primary : c.textSecondary,
                                },
                                TABULAR_STYLE,
                              ]}
                            >
                              {h}:00
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ) : null}

                <Pressable
                  onPress={handleSendTestHabit}
                  disabled={testingNotify}
                  style={[
                    styles.testNotifyBtn,
                    {
                      backgroundColor: c.surfaceElevated,
                      borderColor: c.border,
                      opacity: testingNotify ? 0.65 : 1,
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    name="bell-ring-outline"
                    size={16}
                    color={c.primary}
                  />
                  <Text
                    style={[styles.testNotifyText, { color: c.textPrimary }]}
                  >
                    {testingNotify
                      ? 'Planlanıyor...'
                      : 'Evet / Hayır Test Bildirimi Gönder'}
                  </Text>
                </Pressable>
              </>
            ) : null}
          </Animated.View>

          {/* Quick Buttons Section */}
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>
              Hızlı Butonlar
            </Text>
            <Pressable
              onPress={() => openQuickButtonForm(null)}
              style={[styles.addBtn, { backgroundColor: c.incomeSoft }]}
            >
              <MaterialCommunityIcons name="plus" size={16} color={c.income} />
              <Text style={[styles.addBtnText, { color: c.income }]}>
                Yeni Buton
              </Text>
            </Pressable>
          </View>

          <Animated.View
            style={[
              styles.card,
              {
                backgroundColor: animatedColors.surface,
                borderColor: animatedColors.border,
              },
            ]}
          >
            {quickButtons.length === 0 ? (
              <Text style={[styles.emptyText, { color: c.textMuted }]}>
                Henüz hızlı buton eklenmemiş.
              </Text>
            ) : (
              quickButtons.map((btn, index) => (
                <View
                  key={btn.id}
                  style={[
                    styles.qbRow,
                    index < quickButtons.length - 1 && {
                      borderBottomWidth: 1,
                      borderBottomColor: c.borderSubtle,
                    },
                  ]}
                >
                  <View style={styles.qbLeft}>
                    <View
                      style={[
                        styles.qbIcon,
                        { backgroundColor: c.surfaceElevated },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name={btn.icon}
                        size={18}
                        color={c.primary}
                      />
                    </View>
                    <View style={styles.flex}>
                      <Text style={[styles.qbTitle, { color: c.textPrimary }]}>
                        {btn.label}
                      </Text>
                      <Text
                        style={[
                          styles.qbMeta,
                          { color: c.textSecondary },
                          TABULAR_STYLE,
                        ]}
                      >
                        {btn.amount_kurus > 0
                          ? formatTRY(btn.amount_kurus)
                          : 'Tutar sorulur'}{' '}
                        ·{' '}
                        {btn.ask_payment_method
                          ? 'Ödeme yöntemi sor'
                          : btn.default_wallet_name || 'Otomatik'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.qbActions}>
                    <Pressable
                      onPress={() => openQuickButtonForm(btn)}
                      style={[
                        styles.miniAction,
                        { backgroundColor: c.surfaceElevated },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name="pencil-outline"
                        size={16}
                        color={c.textSecondary}
                      />
                    </Pressable>
                    <Pressable
                      onPress={() => confirmDeleteQuickButton(btn)}
                      style={[
                        styles.miniAction,
                        { backgroundColor: c.surfaceElevated },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name="trash-can-outline"
                        size={16}
                        color={c.expense}
                      />
                    </Pressable>
                  </View>
                </View>
              ))
            )}
          </Animated.View>

          {/* Budget & Savings Goals */}
          <Text
            style={[
              styles.sectionTitle,
              { color: c.textPrimary, marginBottom: SPACING.sm },
            ]}
          >
            Bütçe & Birikim Hedefleri
          </Text>
          <Animated.View
            style={[
              styles.card,
              {
                backgroundColor: animatedColors.surface,
                borderColor: animatedColors.border,
              },
            ]}
          >
            <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>
              Aylık Güvenli Harcama Limiti (₺)
            </Text>
            <TextInput
              value={budgetText}
              onChangeText={(t) => setBudgetText(sanitizeMoneyInput(t))}
              keyboardType="decimal-pad"
              style={[
                styles.input,
                {
                  backgroundColor: c.surfaceElevated,
                  borderColor: c.border,
                  color: c.textPrimary,
                },
                TABULAR_STYLE,
              ]}
            />

            <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>
              Birikim Hedefi (₺)
            </Text>
            <TextInput
              value={goalText}
              onChangeText={(t) => setGoalText(sanitizeMoneyInput(t))}
              keyboardType="decimal-pad"
              style={[
                styles.input,
                {
                  backgroundColor: c.surfaceElevated,
                  borderColor: c.border,
                  color: c.textPrimary,
                },
                TABULAR_STYLE,
              ]}
            />

            <Pressable
              onPress={handleSaveGoals}
              style={[styles.saveGoalsBtn, { backgroundColor: c.primary }]}
            >
              <Text style={[styles.saveGoalsText, { color: c.textOnAccent }]}>
                Hedefleri Kaydet
              </Text>
            </Pressable>
          </Animated.View>

          {/* Danger Zone: Reset All */}
          <Text
            style={[
              styles.sectionTitle,
              { color: c.expense, marginBottom: SPACING.sm },
            ]}
          >
            Veri Yönetimi
          </Text>
          <Animated.View
            style={[
              styles.card,
              { backgroundColor: animatedColors.surface, borderColor: c.expense },
            ]}
          >
            <Text style={[styles.resetDesc, { color: c.textSecondary }]}>
              Uygulamayı temiz başlangıca döndürür: tüm hareketleri, kartları,
              kredileri, abonelikleri ve cüzdan bakiyelerini sıfırlar.
            </Text>
            <Pressable
              onPress={confirmResetAll}
              style={[styles.resetBtn, { backgroundColor: c.expenseSoft }]}
            >
              <MaterialCommunityIcons
                name="delete-alert-outline"
                size={18}
                color={c.expense}
              />
              <Text style={[styles.resetBtnText, { color: c.expense }]}>
                Her Şeyi Sıfırla
              </Text>
            </Pressable>
          </Animated.View>

          {/* Silent RPG Bridge Status */}
          <View style={styles.rpgBridgeRow}>
            <View style={styles.rpgBridgeLeft}>
              <MaterialCommunityIcons
                name="cloud-sync-outline"
                size={14}
                color={c.textMuted}
              />
              <Text
                numberOfLines={1}
                ellipsizeMode="tail"
                accessibilityLabel={`RPG Köprüsü: Son Senkronizasyon ${lastSyncLabel}`}
                style={[
                  styles.rpgBridgeText,
                  { color: c.textMuted },
                  TABULAR_STYLE,
                ]}
              >
                RPG Köprüsü · Son: {lastSyncLabel}
              </Text>
            </View>
            <Pressable
              onPress={() => syncRpgBridgeNow()}
              disabled={rpgBridgeSyncing}
              hitSlop={6}
              style={({ pressed }) => [
                styles.rpgSyncBtn,
                {
                  backgroundColor: c.surfaceElevated,
                  borderColor: c.borderSubtle,
                  opacity: rpgBridgeSyncing ? 0.6 : pressed ? 0.8 : 1,
                },
              ]}
            >
              <Text style={[styles.rpgSyncBtnText, { color: c.primary }]}>
                {rpgBridgeSyncing ? 'Eşitleniyor...' : 'Şimdi Eşitle'}
              </Text>
            </Pressable>
          </View>
        </ScrollView>

        {/* Edit / Create Quick Button Modal */}
        <Modal
          visible={Boolean(editingBtn)}
          transparent
          animationType="fade"
          onRequestClose={() => setEditingBtn(null)}
        >
          <View style={[styles.modalBackdrop, { backgroundColor: c.overlay }]}>
            <ScrollView
              contentContainerStyle={styles.modalScroll}
              keyboardShouldPersistTaps="handled"
            >
              <View
                style={[
                  styles.modalCard,
                  { backgroundColor: c.surface, borderColor: c.border },
                ]}
              >
                <Text style={[styles.modalTitle, { color: c.textPrimary }]}>
                  {editingBtn?.id ? 'Hızlı Butonu Düzenle' : 'Yeni Hızlı Buton'}
                </Text>

                <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>
                  Buton Adı
                </Text>
                <TextInput
                  value={btnLabel}
                  onChangeText={setBtnLabel}
                  placeholder="Örn. Kahve / Yakıt"
                  placeholderTextColor={c.textMuted}
                  style={[
                    styles.input,
                    {
                      backgroundColor: c.surfaceElevated,
                      borderColor: c.border,
                      color: c.textPrimary,
                    },
                  ]}
                />

                <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>
                  Varsayılan Tutar (₺, boş bırakılırsa sorulur)
                </Text>
                <TextInput
                  value={btnAmountText}
                  onChangeText={(t) => setBtnAmountText(sanitizeMoneyInput(t))}
                  keyboardType="decimal-pad"
                  placeholder="120"
                  placeholderTextColor={c.textMuted}
                  style={[
                    styles.input,
                    {
                      backgroundColor: c.surfaceElevated,
                      borderColor: c.border,
                      color: c.textPrimary,
                    },
                    TABULAR_STYLE,
                  ]}
                />

                <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>
                  İşlem Türü
                </Text>
                <View style={styles.typeRow}>
                  {[
                    { key: 'expense', label: 'Gider' },
                    { key: 'income', label: 'Gelir' },
                    { key: 'transfer', label: 'Virman' },
                  ].map((t) => {
                    const active = btnType === t.key;
                    return (
                      <Pressable
                        key={t.key}
                        onPress={() => setBtnType(t.key)}
                        style={[
                          styles.typePill,
                          {
                            backgroundColor: active
                              ? c.incomeSoft
                              : c.surfaceElevated,
                            borderColor: active ? c.primary : c.borderSubtle,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.typeText,
                            { color: active ? c.primary : c.textSecondary },
                          ]}
                        >
                          {t.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>
                  İkon
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.iconList}
                >
                  {ICON_OPTIONS.map((ic) => {
                    const active = btnIcon === ic;
                    return (
                      <Pressable
                        key={ic}
                        onPress={() => setBtnIcon(ic)}
                        style={[
                          styles.iconPick,
                          {
                            backgroundColor: active
                              ? c.incomeSoft
                              : c.surfaceElevated,
                            borderColor: active ? c.primary : c.borderSubtle,
                          },
                        ]}
                      >
                        <MaterialCommunityIcons
                          name={ic}
                          size={19}
                          color={active ? c.primary : c.textSecondary}
                        />
                      </Pressable>
                    );
                  })}
                </ScrollView>

                {btnType !== 'transfer' ? (
                  <>
                    <Text
                      style={[styles.fieldLabel, { color: c.textSecondary }]}
                    >
                      Kategori
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.iconList}
                    >
                      {categoryPool.map((cat) => {
                        const active = btnCategory === cat.key;
                        return (
                          <Pressable
                            key={cat.key}
                            onPress={() => setBtnCategory(cat.key)}
                            style={[
                              styles.catPill,
                              {
                                backgroundColor: active
                                  ? c.incomeSoft
                                  : c.surfaceElevated,
                                borderColor: active
                                  ? c.primary
                                  : c.borderSubtle,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.catPillText,
                                {
                                  color: active ? c.primary : c.textSecondary,
                                },
                              ]}
                            >
                              {cat.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  </>
                ) : null}

                <View style={styles.askRow}>
                  <View style={styles.flex}>
                    <Text
                      style={[styles.switchTitle, { color: c.textPrimary }]}
                    >
                      Ödeme Yöntemini Sor
                    </Text>
                    <Text
                      style={[styles.switchSub, { color: c.textSecondary }]}
                    >
                      Açıkken her tıklamada cüzdan/kart seçtirir
                    </Text>
                  </View>
                  <Switch
                    value={btnAskMethod}
                    onValueChange={setBtnAskMethod}
                    trackColor={{ false: c.border, true: c.primary }}
                  />
                </View>

                {!btnAskMethod ? (
                  <View>
                    <Text
                      style={[styles.fieldLabel, { color: c.textSecondary }]}
                    >
                      Varsayılan Cüzdan
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.iconList}
                    >
                      {wallets.map((w) => {
                        const active = btnWalletId === w.id;
                        return (
                          <Pressable
                            key={w.id}
                            onPress={() => setBtnWalletId(w.id)}
                            style={[
                              styles.catPill,
                              {
                                backgroundColor: active
                                  ? c.incomeSoft
                                  : c.surfaceElevated,
                                borderColor: active
                                  ? c.primary
                                  : c.borderSubtle,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.catPillText,
                                {
                                  color: active ? c.primary : c.textSecondary,
                                },
                              ]}
                            >
                              {w.name}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  </View>
                ) : null}

                <View style={styles.modalActions}>
                  <Pressable
                    onPress={() => setEditingBtn(null)}
                    style={[
                      styles.modalBtn,
                      { backgroundColor: c.surfaceElevated },
                    ]}
                  >
                    <Text
                      style={[styles.modalBtnText, { color: c.textSecondary }]}
                    >
                      İptal
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={handleSaveQuickButton}
                    style={[styles.modalBtn, { backgroundColor: c.primary }]}
                  >
                    <Text
                      style={[styles.modalBtnText, { color: c.textOnAccent }]}
                    >
                      Kaydet
                    </Text>
                  </Pressable>
                </View>
              </View>
            </ScrollView>
          </View>
        </Modal>
        </SafeAreaView>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontFamily: FONTS.bold,
    fontSize: 18,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: SPACING.lg,
    paddingBottom: SPACING.xxl,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  sectionTitle: {
    fontFamily: FONTS.bold,
    fontSize: 15,
  },
  countPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: RADII.pill,
  },
  countPillText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    gap: 4,
  },
  addBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
  },
  card: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: SPACING.lg,
    marginBottom: SPACING.lg,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  dividerTop: {
    borderTopWidth: 1,
    paddingTop: SPACING.md,
    marginTop: SPACING.md,
  },
  switchTitle: {
    fontFamily: FONTS.bold,
    fontSize: 14,
  },
  subSwitchTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: 13,
  },
  switchSub: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    marginTop: 2,
  },
  hourRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACING.md,
  },
  hourLabel: {
    fontFamily: FONTS.medium,
    fontSize: 12,
  },
  hourPills: {
    flexDirection: 'row',
    gap: 6,
  },
  hourPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.sm,
    borderWidth: 1,
  },
  hourPillText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
  },
  testNotifyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 42,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: 8,
    marginTop: SPACING.md,
  },
  testNotifyText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
  },
  emptyText: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    textAlign: 'center',
  },
  qbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  qbLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    flex: 1,
  },
  qbIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qbTitle: {
    fontFamily: FONTS.bold,
    fontSize: 14,
  },
  qbMeta: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    marginTop: 2,
  },
  qbActions: {
    flexDirection: 'row',
    gap: 6,
  },
  miniAction: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldLabel: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    marginBottom: 6,
  },
  input: {
    height: 44,
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    fontFamily: FONTS.medium,
    fontSize: 14,
    marginBottom: SPACING.md,
  },
  saveGoalsBtn: {
    height: 44,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveGoalsText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
  },
  resetDesc: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    lineHeight: 18,
    marginBottom: SPACING.md,
  },
  resetBtn: {
    height: 44,
    borderRadius: RADII.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  resetBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
  },
  rpgBridgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    paddingHorizontal: 2,
    paddingTop: 2,
  },
  rpgBridgeLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rpgBridgeText: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 11,
  },
  rpgSyncBtn: {
    height: 28,
    paddingHorizontal: 10,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rpgSyncBtnText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  modalScroll: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  modalCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: SPACING.xl,
  },
  modalTitle: {
    fontFamily: FONTS.bold,
    fontSize: 17,
    marginBottom: SPACING.md,
  },
  typeRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  typePill: {
    flex: 1,
    height: 36,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
  },
  iconList: {
    gap: SPACING.sm,
    paddingBottom: SPACING.md,
  },
  iconPick: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  catPillText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
  },
  askRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    marginBottom: SPACING.md,
  },
  modalActions: {
    flexDirection: 'row',
    gap: SPACING.md,
    marginTop: SPACING.sm,
  },
  modalBtn: {
    flex: 1,
    height: 44,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
  },
});
