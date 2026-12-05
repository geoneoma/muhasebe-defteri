import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { FONTS, RADII, SPACING, TABULAR_STYLE } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { useFinance } from '../context/FinanceContext';
import { getNextMonthlyDayIso } from '../utils/billing';
import {
  formatDayHeader,
  parseAmountToKurus,
  sanitizeMoneyInput,
} from '../utils/format';
import MoneyText from './MoneyText';

const SUB_PRESETS = [
  { name: 'İnternet', amount: '550', cat: 'faturalar' },
  { name: 'Mobil Hat', amount: '350', cat: 'faturalar' },
  { name: 'Netflix', amount: '230', cat: 'abonelik' },
  { name: 'Spotify', amount: '60', cat: 'abonelik' },
  { name: 'YouTube', amount: '80', cat: 'abonelik' },
  { name: 'Spor Salonu', amount: '1200', cat: 'saglik' },
];

export default function SubsPanel() {
  const { theme } = useTheme();
  const c = theme.colors;
  const {
    wallets,
    creditCards,
    subscriptions,
    monthlySubsKurus,
    createSubscription,
    setSubscriptionActive,
    paySubscription,
    removeSubscription,
  } = useFinance();

  const [addVisible, setAddVisible] = useState(false);
  const [name, setName] = useState('');
  const [amountText, setAmountText] = useState('');
  const [billingCycle, setBillingCycle] = useState('monthly');
  const [billingDay, setBillingDay] = useState('1');
  const [categoryKey, setCategoryKey] = useState('abonelik');
  const [paymentType, setPaymentType] = useState('wallet');
  const [walletId, setWalletId] = useState(null);
  const [cardId, setCardId] = useState(null);

  const currentMonthKey = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}`;
  }, []);

  const openAdd = () => {
    setName('');
    setAmountText('');
    setBillingCycle('monthly');
    setBillingDay('1');
    setCategoryKey('abonelik');
    setPaymentType('wallet');
    setWalletId(wallets[0]?.id || null);
    setCardId(creditCards[0]?.id || null);
    setAddVisible(true);
  };

  const handleSave = async () => {
    const kurus = parseAmountToKurus(amountText);
    if (!name.trim() || !kurus || kurus <= 0) {
      Alert.alert('Eksik Bilgi', 'Abonelik adı ve tutarını giriniz.');
      return;
    }
    try {
      await createSubscription({
        name,
        amountKurus: kurus,
        billingCycle,
        billingDay: parseInt(billingDay, 10) || 1,
        categoryKey,
        paymentMethodType:
          paymentType === 'card' && creditCards.length > 0 ? 'card' : 'wallet',
        walletId: walletId || wallets[0]?.id || null,
        cardId: cardId || creditCards[0]?.id || null,
      });
      setAddVisible(false);
    } catch (err) {
      Alert.alert('Hata', err.message || 'Abonelik eklenemedi.');
    }
  };

  const handlePayMonth = async (sub) => {
    try {
      await paySubscription({
        subId: sub.id,
        walletId: sub.wallet_id || wallets[0]?.id,
        cardId: sub.card_id || null,
      });
    } catch (err) {
      Alert.alert('Hata', err.message || 'Abonelik ödenemedi.');
    }
  };

  const confirmDelete = (sub) => {
    Alert.alert(
      'Aboneliği Sil',
      `"${sub.name}" aboneliğini silmek istiyor musunuz?`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: () => removeSubscription(sub.id),
        },
      ]
    );
  };

  return (
    <View>
      <View
        style={[
          styles.summaryCard,
          { backgroundColor: c.surface, borderColor: c.border },
        ]}
      >
        <View style={styles.summaryCol}>
          <Text style={[styles.summaryLabel, { color: c.textSecondary }]}>
            Aylık Abonelik Yükü
          </Text>
          <MoneyText
            kurus={monthlySubsKurus}
            weight="extraBold"
            style={[styles.summaryValue, { color: c.mealCard }]}
          />
        </View>
        <View style={[styles.summaryDivider, { backgroundColor: c.borderSubtle }]} />
        <View style={styles.summaryCol}>
          <Text style={[styles.summaryLabel, { color: c.textSecondary }]}>
            Yıllık Projeksiyon
          </Text>
          <MoneyText
            kurus={monthlySubsKurus * 12}
            weight="extraBold"
            style={[styles.summaryValue, { color: c.textPrimary }]}
          />
        </View>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>
          Düzenli Abonelikler
        </Text>
        <Pressable
          onPress={openAdd}
          style={[styles.addBtn, { backgroundColor: c.incomeSoft }]}
        >
          <MaterialCommunityIcons name="plus" size={16} color={c.income} />
          <Text style={[styles.addBtnText, { color: c.income }]}>
            Abonelik Ekle
          </Text>
        </Pressable>
      </View>

      {subscriptions.length === 0 ? (
        <View
          style={[
            styles.emptyCard,
            { backgroundColor: c.surface, borderColor: c.border },
          ]}
        >
          <MaterialCommunityIcons
            name="autorenew"
            size={30}
            color={c.mealCard}
          />
          <Text style={[styles.emptyTitle, { color: c.textPrimary }]}>
            Abonelik listesi boş
          </Text>
          <Text style={[styles.emptyDesc, { color: c.textSecondary }]}>
            İnternet, telefon, dijital yayın veya spor salonu gibi aylık/yıllık
            sabit giderlerinizi buradan takip edebilirsiniz.
          </Text>
          <Pressable
            onPress={openAdd}
            style={[styles.primaryCta, { backgroundColor: c.primary }]}
          >
            <Text style={[styles.primaryCtaText, { color: c.textOnAccent }]}>
              İlk Aboneliği Ekle
            </Text>
          </Pressable>
        </View>
      ) : (
        subscriptions.map((sub) => {
          const isPaidThisMonth = sub.last_paid_month === currentMonthKey;
          const nextIso = getNextMonthlyDayIso(sub.billing_day);
          const sourceLabel =
            sub.payment_method_type === 'card'
              ? sub.card_name || 'Kredi Kartı'
              : sub.wallet_name || 'Banka';

          return (
            <View
              key={sub.id}
              style={[
                styles.subCard,
                {
                  backgroundColor: c.surface,
                  borderColor: c.border,
                  opacity: sub.is_active ? 1 : 0.6,
                },
              ]}
            >
              <View style={styles.subTop}>
                <View style={styles.subLeft}>
                  <View
                    style={[
                      styles.subIcon,
                      {
                        backgroundColor: sub.is_active
                          ? c.mealCardSoft
                          : c.surfaceElevated,
                      },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="autorenew"
                      size={20}
                      color={sub.is_active ? c.mealCard : c.textMuted}
                    />
                  </View>
                  <View style={styles.flex}>
                    <Text style={[styles.subName, { color: c.textPrimary }]}>
                      {sub.name}
                    </Text>
                    <Text
                      style={[
                        styles.subMeta,
                        { color: c.textSecondary },
                        TABULAR_STYLE,
                      ]}
                    >
                      {sub.billing_cycle === 'yearly' ? 'Yıllık' : 'Aylık'} ·{' '}
                      {sourceLabel} · {formatDayHeader(nextIso)}
                    </Text>
                  </View>
                </View>

                <MoneyText
                  kurus={sub.amount_kurus}
                  weight="extraBold"
                  style={[styles.subAmount, { color: c.textPrimary }]}
                />
              </View>

              <View style={styles.subActions}>
                <Pressable
                  onPress={() =>
                    setSubscriptionActive(sub.id, sub.is_active ? 0 : 1)
                  }
                  style={[
                    styles.subBtn,
                    { backgroundColor: c.surfaceElevated },
                  ]}
                >
                  <Text
                    style={[styles.subBtnText, { color: c.textSecondary }]}
                  >
                    {sub.is_active ? 'Duraklat' : 'Aktifleştir'}
                  </Text>
                </Pressable>

                {sub.is_active ? (
                  isPaidThisMonth ? (
                    <View
                      style={[
                        styles.subBtn,
                        { backgroundColor: c.incomeSoft },
                      ]}
                    >
                      <Text style={[styles.subBtnText, { color: c.income }]}>
                        Bu Ay Ödendi ✓
                      </Text>
                    </View>
                  ) : (
                    <Pressable
                      onPress={() => handlePayMonth(sub)}
                      style={[
                        styles.subBtn,
                        { backgroundColor: c.incomeSoft },
                      ]}
                    >
                      <Text style={[styles.subBtnText, { color: c.income }]}>
                        Bu Ayı İşle
                      </Text>
                    </Pressable>
                  )
                ) : null}

                <Pressable
                  onPress={() => confirmDelete(sub)}
                  hitSlop={6}
                  style={[
                    styles.trashBtn,
                    { backgroundColor: c.surfaceElevated },
                  ]}
                >
                  <MaterialCommunityIcons
                    name="trash-can-outline"
                    size={16}
                    color={c.textMuted}
                  />
                </Pressable>
              </View>
            </View>
          );
        })
      )}

      {/* Add Subscription Modal */}
      <Modal
        visible={addVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAddVisible(false)}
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
                Yeni Abonelik
              </Text>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.presetRow}
              >
                {SUB_PRESETS.map((p) => (
                  <Pressable
                    key={p.name}
                    onPress={() => {
                      setName(p.name);
                      setAmountText(p.amount);
                      setCategoryKey(p.cat);
                    }}
                    style={[
                      styles.presetChip,
                      {
                        backgroundColor: c.surfaceElevated,
                        borderColor: c.borderSubtle,
                      },
                    ]}
                  >
                    <Text style={[styles.presetText, { color: c.textPrimary }]}>
                      {p.name}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>

              <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>
                Abonelik Adı
              </Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Örn. Fiber İnternet"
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

              <View style={styles.twoCols}>
                <View style={styles.flex}>
                  <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>
                    Tutar (₺)
                  </Text>
                  <TextInput
                    value={amountText}
                    onChangeText={(t) => setAmountText(sanitizeMoneyInput(t))}
                    keyboardType="decimal-pad"
                    placeholder="250"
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
                </View>
                <View style={styles.flex}>
                  <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>
                    Yenileme Günü
                  </Text>
                  <TextInput
                    value={billingDay}
                    onChangeText={(t) =>
                      setBillingDay(t.replace(/[^0-9]/g, ''))
                    }
                    keyboardType="number-pad"
                    maxLength={2}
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
                </View>
              </View>

              <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>
                Dönem
              </Text>
              <View style={styles.twoCols}>
                {[
                  { key: 'monthly', label: 'Aylık' },
                  { key: 'yearly', label: 'Yıllık' },
                ].map((opt) => {
                  const active = billingCycle === opt.key;
                  return (
                    <Pressable
                      key={opt.key}
                      onPress={() => setBillingCycle(opt.key)}
                      style={[
                        styles.togglePill,
                        {
                          backgroundColor: active
                            ? c.mealCardSoft
                            : c.surfaceElevated,
                          borderColor: active ? c.mealCard : c.borderSubtle,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.togglePillText,
                          { color: active ? c.mealCard : c.textSecondary },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>
                Ödeme Kaynağı
              </Text>
              <View style={styles.twoCols}>
                <Pressable
                  onPress={() => setPaymentType('wallet')}
                  style={[
                    styles.togglePill,
                    {
                      backgroundColor:
                        paymentType === 'wallet'
                          ? c.incomeSoft
                          : c.surfaceElevated,
                      borderColor:
                        paymentType === 'wallet' ? c.income : c.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.togglePillText,
                      {
                        color:
                          paymentType === 'wallet' ? c.income : c.textSecondary,
                      },
                    ]}
                  >
                    Cüzdan
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    if (creditCards.length === 0) {
                      Alert.alert(
                        'Kart Yok',
                        'Önce Kartlar sekmesinden bir kredi kartı ekleyiniz.'
                      );
                      return;
                    }
                    setPaymentType('card');
                  }}
                  style={[
                    styles.togglePill,
                    {
                      backgroundColor:
                        paymentType === 'card'
                          ? c.bankSoft
                          : c.surfaceElevated,
                      borderColor:
                        paymentType === 'card' ? c.bank : c.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.togglePillText,
                      {
                        color:
                          paymentType === 'card' ? c.bank : c.textSecondary,
                      },
                    ]}
                  >
                    Kredi Kartı
                  </Text>
                </Pressable>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.presetRow}
              >
                {paymentType === 'card'
                  ? creditCards.map((card) => {
                      const active = cardId === card.id;
                      return (
                        <Pressable
                          key={card.id}
                          onPress={() => setCardId(card.id)}
                          style={[
                            styles.presetChip,
                            {
                              backgroundColor: active
                                ? c.bankSoft
                                : c.surfaceElevated,
                              borderColor: active ? c.bank : c.borderSubtle,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.presetText,
                              { color: active ? c.bank : c.textSecondary },
                            ]}
                          >
                            {card.name}
                          </Text>
                        </Pressable>
                      );
                    })
                  : wallets.map((w) => {
                      const active = walletId === w.id;
                      return (
                        <Pressable
                          key={w.id}
                          onPress={() => setWalletId(w.id)}
                          style={[
                            styles.presetChip,
                            {
                              backgroundColor: active
                                ? c.incomeSoft
                                : c.surfaceElevated,
                              borderColor: active ? c.income : c.borderSubtle,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.presetText,
                              { color: active ? c.income : c.textSecondary },
                            ]}
                          >
                            {w.name}
                          </Text>
                        </Pressable>
                      );
                    })}
              </ScrollView>

              <View style={styles.modalActions}>
                <Pressable
                  onPress={() => setAddVisible(false)}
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
                  onPress={handleSave}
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
    </View>
  );
}

const styles = StyleSheet.create({
  summaryCard: {
    flexDirection: 'row',
    borderRadius: RADII.lg,
    borderWidth: 1,
    paddingVertical: SPACING.md,
    marginBottom: SPACING.lg,
  },
  summaryCol: {
    flex: 1,
    alignItems: 'center',
  },
  summaryDivider: {
    width: 1,
    height: 32,
    alignSelf: 'center',
  },
  summaryLabel: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  sectionTitle: {
    fontFamily: FONTS.bold,
    fontSize: 16,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    gap: 4,
  },
  addBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
  },
  emptyCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: SPACING.xl,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    marginTop: 4,
  },
  emptyDesc: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 8,
  },
  primaryCta: {
    paddingHorizontal: 18,
    height: 40,
    borderRadius: RADII.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryCtaText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
  },
  subCard: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
  },
  subTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  subLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    marginRight: SPACING.sm,
  },
  subIcon: {
    width: 40,
    height: 40,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
  },
  subName: {
    fontFamily: FONTS.bold,
    fontSize: 15,
  },
  subMeta: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    marginTop: 2,
  },
  subAmount: {
    fontSize: 16,
  },
  subActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  subBtn: {
    flex: 1,
    height: 36,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
  },
  trashBtn: {
    width: 36,
    height: 36,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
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
    marginBottom: SPACING.sm,
  },
  presetRow: {
    gap: SPACING.sm,
    paddingVertical: SPACING.sm,
  },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  presetText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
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
  twoCols: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  togglePill: {
    flex: 1,
    height: 38,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  togglePillText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
  },
  modalActions: {
    flexDirection: 'row',
    gap: SPACING.md,
    marginTop: SPACING.md,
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
