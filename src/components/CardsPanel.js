import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { FONTS, RADII, SPACING, TABULAR_STYLE, getWalletColors } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { useFinance } from '../context/FinanceContext';
import { EXPENSE_CATEGORIES, getCategoryMeta } from '../constants/categories';
import {
  buildInstallmentSchedule,
  daysBetween,
  formatStatementLabel,
} from '../utils/billing';
import {
  formatDayHeader,
  parseAmountToKurus,
  sanitizeMoneyInput,
} from '../utils/format';
import MoneyText from './MoneyText';

const CARD_COLOR_KEYS = [
  { key: 'bank', label: 'Mavi' },
  { key: 'mealCard', label: 'Turuncu' },
  { key: 'savings', label: 'Altın' },
  { key: 'cash', label: 'Zümrüt' },
];

const INSTALLMENT_COUNTS = [1, 2, 3, 4, 6, 9, 12];

export default function CardsPanel() {
  const { theme } = useTheme();
  const c = theme.colors;
  const {
    wallets,
    creditCards,
    cardInstallments,
    cardSummaryMap,
    totalCardDebtKurus,
    currentMonthCardDueKurus,
    createCreditCard,
    removeCreditCard,
    createCardPurchase,
    payInstallment,
    payStatement,
    removeCardPurchase,
  } = useFinance();

  const [addCardVisible, setAddCardVisible] = useState(false);
  const [purchaseCard, setPurchaseCard] = useState(null);
  const [payPrompt, setPayPrompt] = useState(null); // { mode: 'installment' | 'statement', item }

  // New card form
  const [cardName, setCardName] = useState('');
  const [cardLimitText, setCardLimitText] = useState('');
  const [cutoffDay, setCutoffDay] = useState('15');
  const [dueDay, setDueDay] = useState('25');
  const [cardColorKey, setCardColorKey] = useState('bank');

  // New card purchase form
  const [purchaseTitle, setPurchaseTitle] = useState('');
  const [purchaseAmountText, setPurchaseAmountText] = useState('');
  const [purchaseInstallments, setPurchaseInstallments] = useState(3);
  const [purchaseCategory, setPurchaseCategory] = useState('elektronik');

  const parsedPurchaseKurus = useMemo(
    () => parseAmountToKurus(purchaseAmountText),
    [purchaseAmountText]
  );

  const previewSchedule = useMemo(() => {
    if (!purchaseCard || !parsedPurchaseKurus || parsedPurchaseKurus <= 0) {
      return [];
    }
    return buildInstallmentSchedule({
      totalKurus: parsedPurchaseKurus,
      installmentCount: purchaseInstallments,
      purchaseDate: new Date(),
      cutoffDay: purchaseCard.cutoff_day,
      dueDay: purchaseCard.due_day,
    });
  }, [purchaseCard, parsedPurchaseKurus, purchaseInstallments]);

  const upcomingInstallments = useMemo(
    () => cardInstallments.filter((i) => !i.is_paid).slice(0, 24),
    [cardInstallments]
  );

  const handleCreateCard = async () => {
    const limitKurus = parseAmountToKurus(cardLimitText);
    if (!cardName.trim() || limitKurus === null) {
      Alert.alert('Eksik Bilgi', 'Kart adı ve limitini giriniz.');
      return;
    }
    try {
      await createCreditCard({
        name: cardName,
        creditLimitKurus: limitKurus,
        cutoffDay: parseInt(cutoffDay, 10) || 15,
        dueDay: parseInt(dueDay, 10) || 25,
        colorKey: cardColorKey,
      });
      setCardName('');
      setCardLimitText('');
      setAddCardVisible(false);
    } catch (err) {
      Alert.alert('Hata', err.message || 'Kart eklenemedi.');
    }
  };

  const handleCreatePurchase = async () => {
    if (!purchaseCard) return;
    if (!parsedPurchaseKurus || parsedPurchaseKurus <= 0) {
      Alert.alert('Tutar Gerekli', 'Sıfırdan büyük bir tutar giriniz.');
      return;
    }
    try {
      await createCardPurchase({
        cardId: purchaseCard.id,
        title: purchaseTitle.trim() || 'Kart Harcaması',
        categoryKey: purchaseCategory,
        totalAmountKurus: parsedPurchaseKurus,
        installmentCount: purchaseInstallments,
        purchaseDate: new Date().toISOString(),
      });
      setPurchaseTitle('');
      setPurchaseAmountText('');
      setPurchaseInstallments(3);
      setPurchaseCard(null);
    } catch (err) {
      Alert.alert('Hata', err.message || 'Harcama kaydedilemedi.');
    }
  };

  const confirmDeleteCard = (card) => {
    Alert.alert(
      'Kartı Sil',
      `"${card.name}" kartını ve bekleyen taksitlerini silmek istiyor musunuz?`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: () => removeCreditCard(card.id),
        },
      ]
    );
  };

  const confirmDeleteInstallmentPurchase = (inst) => {
    Alert.alert(
      'Taksitli İşlemi Sil',
      `"${inst.title}" harcamasının tüm taksitlerini silmek istiyor musunuz?`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: () => removeCardPurchase(inst.card_transaction_id),
        },
      ]
    );
  };

  const handleConfirmPayWithWallet = async (walletId) => {
    if (!payPrompt) return;
    try {
      if (payPrompt.mode === 'installment') {
        await payInstallment({ installmentId: payPrompt.item.id, walletId });
      } else {
        const summary = cardSummaryMap[payPrompt.item.id];
        await payStatement({
          cardId: payPrompt.item.id,
          statementYear: summary.statementYear,
          statementMonth: summary.statementMonth,
          walletId,
        });
      }
      setPayPrompt(null);
    } catch (err) {
      Alert.alert('Ödeme Hatası', err.message || 'Ödeme gerçekleştirilemedi.');
    }
  };

  return (
    <View>
      {/* Summary Strip */}
      <View
        style={[
          styles.summaryCard,
          { backgroundColor: c.surface, borderColor: c.border },
        ]}
      >
        <View style={styles.summaryCol}>
          <Text style={[styles.summaryLabel, { color: c.textSecondary }]}>
            Toplam Kart Borcu
          </Text>
          <MoneyText
            kurus={totalCardDebtKurus}
            weight="extraBold"
            style={[
              styles.summaryValue,
              { color: totalCardDebtKurus > 0 ? c.expense : c.textPrimary },
            ]}
          />
        </View>
        <View style={[styles.summaryDivider, { backgroundColor: c.borderSubtle }]} />
        <View style={styles.summaryCol}>
          <Text style={[styles.summaryLabel, { color: c.textSecondary }]}>
            Güncel Ekstreler
          </Text>
          <MoneyText
            kurus={currentMonthCardDueKurus}
            weight="extraBold"
            style={[
              styles.summaryValue,
              {
                color: currentMonthCardDueKurus > 0 ? c.mealCard : c.safe,
              },
            ]}
          />
        </View>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>
          Kredi Kartlarım
        </Text>
        <Pressable
          onPress={() => setAddCardVisible(true)}
          style={[styles.addBtn, { backgroundColor: c.incomeSoft }]}
        >
          <MaterialCommunityIcons name="plus" size={16} color={c.income} />
          <Text style={[styles.addBtnText, { color: c.income }]}>
            Kart Ekle
          </Text>
        </Pressable>
      </View>

      {creditCards.length === 0 ? (
        <View
          style={[
            styles.emptyCard,
            { backgroundColor: c.surface, borderColor: c.border },
          ]}
        >
          <MaterialCommunityIcons
            name="credit-card-plus-outline"
            size={30}
            color={c.bank}
          />
          <Text style={[styles.emptyTitle, { color: c.textPrimary }]}>
            Henüz kredi kartı eklenmedi
          </Text>
          <Text style={[styles.emptyDesc, { color: c.textSecondary }]}>
            Hesap kesim ve son ödeme gününü tanımlayarak taksitli harcamaları
            otomatik aylara bölebilirsiniz.
          </Text>
          <Pressable
            onPress={() => setAddCardVisible(true)}
            style={[styles.primaryCta, { backgroundColor: c.primary }]}
          >
            <Text style={[styles.primaryCtaText, { color: c.textOnAccent }]}>
              İlk Kartı Tanımla
            </Text>
          </Pressable>
        </View>
      ) : (
        creditCards.map((card) => {
          const palette = getWalletColors(theme, card.color_key);
          const summary = cardSummaryMap[card.id] || {
            currentStatementKurus: 0,
            futureInstallmentsKurus: 0,
            totalDebtKurus: 0,
            availableLimitKurus: card.credit_limit_kurus,
            daysUntilDue: 0,
            statementLabel: '',
          };
          const usageRatio =
            card.credit_limit_kurus > 0
              ? Math.min(1, summary.totalDebtKurus / card.credit_limit_kurus)
              : 0;

          return (
            <View
              key={card.id}
              style={[
                styles.cardItem,
                { backgroundColor: c.surface, borderColor: c.border },
              ]}
            >
              <View style={styles.cardTopRow}>
                <View style={styles.cardIdentity}>
                  <View
                    style={[styles.cardIcon, { backgroundColor: palette.soft }]}
                  >
                    <MaterialCommunityIcons
                      name="credit-card-outline"
                      size={20}
                      color={palette.color}
                    />
                  </View>
                  <View>
                    <Text style={[styles.cardName, { color: c.textPrimary }]}>
                      {card.name}
                    </Text>
                    <Text
                      style={[
                        styles.cardMeta,
                        { color: c.textMuted },
                        TABULAR_STYLE,
                      ]}
                    >
                      Kesim: Ayın {card.cutoff_day}’i · Son Ödeme: Ayın{' '}
                      {card.due_day}’i
                    </Text>
                  </View>
                </View>

                <Pressable
                  onPress={() => confirmDeleteCard(card)}
                  hitSlop={8}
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

              <View style={styles.cardMetricsGrid}>
                <View style={styles.metricBox}>
                  <Text style={[styles.metricLabel, { color: c.textSecondary }]}>
                    Güncel Dönem
                  </Text>
                  <MoneyText
                    kurus={summary.currentStatementKurus}
                    weight="bold"
                    style={[styles.metricVal, { color: c.expense }]}
                  />
                </View>
                <View style={styles.metricBox}>
                  <Text style={[styles.metricLabel, { color: c.textSecondary }]}>
                    Gelecek Taksit
                  </Text>
                  <MoneyText
                    kurus={summary.futureInstallmentsKurus}
                    weight="bold"
                    style={[styles.metricVal, { color: c.textPrimary }]}
                  />
                </View>
                <View style={styles.metricBox}>
                  <Text style={[styles.metricLabel, { color: c.textSecondary }]}>
                    Kalan Limit
                  </Text>
                  <MoneyText
                    kurus={summary.availableLimitKurus}
                    weight="bold"
                    style={[styles.metricVal, { color: c.safe }]}
                  />
                </View>
              </View>

              <View
                style={[
                  styles.limitTrack,
                  { backgroundColor: c.surfaceElevated },
                ]}
              >
                <View
                  style={[
                    styles.limitFill,
                    {
                      width: `${Math.round(usageRatio * 100)}%`,
                      backgroundColor:
                        usageRatio > 0.8 ? c.expense : palette.color,
                    },
                  ]}
                />
              </View>

              <View style={styles.cardActions}>
                <Pressable
                  onPress={() => {
                    setPurchaseCard(card);
                    setPurchaseTitle('');
                    setPurchaseAmountText('');
                  }}
                  style={[
                    styles.cardActionBtn,
                    { backgroundColor: palette.soft },
                  ]}
                >
                  <MaterialCommunityIcons
                    name="plus-circle-outline"
                    size={15}
                    color={palette.color}
                  />
                  <Text
                    style={[styles.cardActionText, { color: palette.color }]}
                  >
                    Taksitli Harcama
                  </Text>
                </Pressable>

                {summary.currentStatementKurus > 0 ? (
                  <Pressable
                    onPress={() =>
                      setPayPrompt({ mode: 'statement', item: card })
                    }
                    style={[
                      styles.cardActionBtn,
                      { backgroundColor: c.incomeSoft },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="check-circle-outline"
                      size={15}
                      color={c.income}
                    />
                    <Text style={[styles.cardActionText, { color: c.income }]}>
                      Dönemi Öde
                    </Text>
                  </Pressable>
                ) : (
                  <View
                    style={[
                      styles.cardActionBtn,
                      { backgroundColor: c.surfaceSoft },
                    ]}
                  >
                    <Text
                      style={[
                        styles.cardActionText,
                        { color: c.textMuted },
                        TABULAR_STYLE,
                      ]}
                    >
                      Son ödemeye {summary.daysUntilDue} gün
                    </Text>
                  </View>
                )}
              </View>
            </View>
          );
        })
      )}

      {/* Upcoming Installments */}
      {upcomingInstallments.length > 0 ? (
        <View style={styles.upcomingSection}>
          <Text
            style={[
              styles.sectionTitle,
              { color: c.textPrimary, marginBottom: SPACING.sm },
            ]}
          >
            Yaklaşan Kart Taksitleri
          </Text>
          {upcomingInstallments.map((inst) => {
            const catMeta = getCategoryMeta(inst.category_key);
            const daysLeft = daysBetween(new Date(), inst.due_date);
            const urgent = daysLeft <= 5;
            return (
              <Pressable
                key={inst.id}
                onLongPress={() => confirmDeleteInstallmentPurchase(inst)}
                style={[
                  styles.instRow,
                  { backgroundColor: c.surface, borderColor: c.borderSubtle },
                ]}
              >
                <View
                  style={[
                    styles.instIcon,
                    {
                      backgroundColor: urgent
                        ? c.expenseSoft
                        : c.surfaceElevated,
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    name={catMeta.icon}
                    size={18}
                    color={urgent ? c.expense : c.bank}
                  />
                </View>

                <View style={styles.instBody}>
                  <Text
                    numberOfLines={1}
                    style={[styles.instTitle, { color: c.textPrimary }]}
                  >
                    {inst.title}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.instSub,
                      { color: c.textSecondary },
                      TABULAR_STYLE,
                    ]}
                  >
                    {inst.card_name} · {inst.installment_no}/
                    {inst.total_installments} Taksit ·{' '}
                    {formatDayHeader(inst.due_date)}
                  </Text>
                </View>

                <View style={styles.instRight}>
                  <MoneyText
                    kurus={inst.amount_kurus}
                    weight="bold"
                    style={[styles.instAmount, { color: c.textPrimary }]}
                  />
                  <Pressable
                    onPress={() =>
                      setPayPrompt({ mode: 'installment', item: inst })
                    }
                    style={[
                      styles.payMiniBtn,
                      { backgroundColor: c.incomeSoft },
                    ]}
                  >
                    <Text style={[styles.payMiniText, { color: c.income }]}>
                      Öde
                    </Text>
                  </Pressable>
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {/* Add Card Modal */}
      <Modal
        visible={addCardVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAddCardVisible(false)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: c.overlay }]}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: c.surface, borderColor: c.border },
            ]}
          >
            <Text style={[styles.modalTitle, { color: c.textPrimary }]}>
              Yeni Kredi Kartı
            </Text>

            <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>
              Kart Adı
            </Text>
            <TextInput
              value={cardName}
              onChangeText={setCardName}
              placeholder="Örn. Bonus / World / Maximum"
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
              Toplam Limit (₺)
            </Text>
            <TextInput
              value={cardLimitText}
              onChangeText={(t) => setCardLimitText(sanitizeMoneyInput(t))}
              keyboardType="decimal-pad"
              placeholder="50000"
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

            <View style={styles.twoCols}>
              <View style={styles.flex}>
                <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>
                  Hesap Kesim Günü
                </Text>
                <TextInput
                  value={cutoffDay}
                  onChangeText={(t) => setCutoffDay(t.replace(/[^0-9]/g, ''))}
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
              <View style={styles.flex}>
                <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>
                  Son Ödeme Günü
                </Text>
                <TextInput
                  value={dueDay}
                  onChangeText={(t) => setDueDay(t.replace(/[^0-9]/g, ''))}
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

            <View style={styles.colorPickRow}>
              {CARD_COLOR_KEYS.map((ck) => {
                const pal = getWalletColors(theme, ck.key);
                const active = cardColorKey === ck.key;
                return (
                  <Pressable
                    key={ck.key}
                    onPress={() => setCardColorKey(ck.key)}
                    style={[
                      styles.colorPill,
                      {
                        backgroundColor: active ? pal.soft : c.surfaceElevated,
                        borderColor: active ? pal.color : c.borderSubtle,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.colorPillText,
                        { color: active ? pal.color : c.textSecondary },
                      ]}
                    >
                      {ck.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setAddCardVisible(false)}
                style={[
                  styles.modalBtn,
                  { backgroundColor: c.surfaceElevated },
                ]}
              >
                <Text style={[styles.modalBtnText, { color: c.textSecondary }]}>
                  İptal
                </Text>
              </Pressable>
              <Pressable
                onPress={handleCreateCard}
                style={[styles.modalBtn, { backgroundColor: c.primary }]}
              >
                <Text style={[styles.modalBtnText, { color: c.textOnAccent }]}>
                  Kaydet
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Card Installment Purchase Modal */}
      <Modal
        visible={Boolean(purchaseCard)}
        transparent
        animationType="fade"
        onRequestClose={() => setPurchaseCard(null)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: c.overlay }]}>
          <ScrollView
            contentContainerStyle={styles.modalScrollWrap}
            keyboardShouldPersistTaps="handled"
          >
            <View
              style={[
                styles.modalCard,
                { backgroundColor: c.surface, borderColor: c.border },
              ]}
            >
              <Text style={[styles.modalTitle, { color: c.textPrimary }]}>
                {purchaseCard?.name} — Kart Harcaması
              </Text>

              <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>
                Harcama Başlığı
              </Text>
              <TextInput
                value={purchaseTitle}
                onChangeText={setPurchaseTitle}
                placeholder="Örn. Telefon / Market / Uçak Bileti"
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
                Toplam Tutar (₺)
              </Text>
              <TextInput
                value={purchaseAmountText}
                onChangeText={(t) =>
                  setPurchaseAmountText(sanitizeMoneyInput(t))
                }
                keyboardType="decimal-pad"
                placeholder="12000"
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
                Taksit Sayısı
              </Text>
              <View style={styles.chipWrap}>
                {INSTALLMENT_COUNTS.map((cnt) => {
                  const active = purchaseInstallments === cnt;
                  return (
                    <Pressable
                      key={cnt}
                      onPress={() => setPurchaseInstallments(cnt)}
                      style={[
                        styles.instChip,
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
                          styles.instChipText,
                          { color: active ? c.bank : c.textSecondary },
                          TABULAR_STYLE,
                        ]}
                      >
                        {cnt === 1 ? 'Tek Çekim' : `${cnt} Taksit`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>
                Kategori
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.catScroll}
              >
                {EXPENSE_CATEGORIES.map((cat) => {
                  const active = purchaseCategory === cat.key;
                  return (
                    <Pressable
                      key={cat.key}
                      onPress={() => setPurchaseCategory(cat.key)}
                      style={[
                        styles.catMiniPill,
                        {
                          backgroundColor: active
                            ? c.expenseSoft
                            : c.surfaceElevated,
                          borderColor: active ? c.expense : c.borderSubtle,
                        },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name={cat.icon}
                        size={14}
                        color={active ? c.expense : c.textSecondary}
                      />
                      <Text
                        style={[
                          styles.catMiniText,
                          { color: active ? c.textPrimary : c.textSecondary },
                        ]}
                      >
                        {cat.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {previewSchedule.length > 0 ? (
                <View
                  style={[
                    styles.previewBox,
                    {
                      backgroundColor: c.surfaceSoft,
                      borderColor: c.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={[styles.previewHeading, { color: c.textSecondary }]}
                  >
                    Aylara Bölünmüş Taksit Planı
                  </Text>
                  {previewSchedule.slice(0, 4).map((s) => (
                    <View key={s.installmentNo} style={styles.previewLine}>
                      <Text
                        style={[
                          styles.previewText,
                          { color: c.textSecondary },
                          TABULAR_STYLE,
                        ]}
                      >
                        {s.installmentNo}/{s.totalInstallments} ·{' '}
                        {formatStatementLabel(
                          s.statementYear,
                          s.statementMonth
                        )}
                      </Text>
                      <MoneyText
                        kurus={s.amountKurus}
                        weight="bold"
                        style={[styles.previewText, { color: c.textPrimary }]}
                      />
                    </View>
                  ))}
                  {previewSchedule.length > 4 ? (
                    <Text style={[styles.moreText, { color: c.textMuted }]}>
                      +{previewSchedule.length - 4} taksit daha...
                    </Text>
                  ) : null}
                </View>
              ) : null}

              <View style={styles.modalActions}>
                <Pressable
                  onPress={() => setPurchaseCard(null)}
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
                  onPress={handleCreatePurchase}
                  style={[styles.modalBtn, { backgroundColor: c.primary }]}
                >
                  <Text
                    style={[styles.modalBtnText, { color: c.textOnAccent }]}
                  >
                    Harcamayı Böl
                  </Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Wallet Picker for Paying Card Installment / Statement */}
      <Modal
        visible={Boolean(payPrompt)}
        transparent
        animationType="fade"
        onRequestClose={() => setPayPrompt(null)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: c.overlay }]}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: c.surface, borderColor: c.border },
            ]}
          >
            <Text style={[styles.modalTitle, { color: c.textPrimary }]}>
              Hangi Cüzdandan Ödensin?
            </Text>
            <Text
              style={[
                styles.payDesc,
                { color: c.textSecondary },
              ]}
            >
              Seçtiğiniz cüzdan bakiyesinden düşülüp deftere işlenecektir.
            </Text>

            {wallets.map((w) => {
              const pal = getWalletColors(theme, w.color_key);
              return (
                <Pressable
                  key={w.id}
                  onPress={() => handleConfirmPayWithWallet(w.id)}
                  style={[
                    styles.walletPayOption,
                    {
                      backgroundColor: c.surfaceElevated,
                      borderColor: c.borderSubtle,
                    },
                  ]}
                >
                  <View style={styles.walletPayLeft}>
                    <MaterialCommunityIcons
                      name={w.icon}
                      size={18}
                      color={pal.color}
                    />
                    <Text
                      style={[styles.walletPayName, { color: c.textPrimary }]}
                    >
                      {w.name}
                    </Text>
                  </View>
                  <MoneyText
                    kurus={w.balance_kurus}
                    weight="bold"
                    style={[styles.walletPayBal, { color: c.textSecondary }]}
                  />
                </Pressable>
              );
            })}

            <Pressable
              onPress={() => setPayPrompt(null)}
              style={[
                styles.modalBtn,
                {
                  backgroundColor: c.surfaceElevated,
                  marginTop: SPACING.sm,
                  flex: 0,
                },
              ]}
            >
              <Text style={[styles.modalBtnText, { color: c.textSecondary }]}>
                Vazgeç
              </Text>
            </Pressable>
          </View>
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
  cardItem: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  cardIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    flex: 1,
  },
  cardIcon: {
    width: 40,
    height: 40,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardName: {
    fontFamily: FONTS.bold,
    fontSize: 16,
  },
  cardMeta: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    marginTop: 2,
  },
  trashBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardMetricsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  metricBox: {
    flex: 1,
  },
  metricLabel: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    marginBottom: 2,
  },
  metricVal: {
    fontSize: 14,
  },
  limitTrack: {
    height: 6,
    borderRadius: RADII.pill,
    overflow: 'hidden',
    marginBottom: SPACING.md,
  },
  limitFill: {
    height: '100%',
    borderRadius: RADII.pill,
  },
  cardActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  cardActionBtn: {
    flex: 1,
    height: 38,
    borderRadius: RADII.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  cardActionText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
  },
  upcomingSection: {
    marginTop: SPACING.md,
  },
  instRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    borderRadius: RADII.md,
    borderWidth: 1,
    marginBottom: SPACING.sm,
  },
  instIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  instBody: {
    flex: 1,
    marginRight: SPACING.sm,
  },
  instTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: 14,
  },
  instSub: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    marginTop: 2,
  },
  instRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  instAmount: {
    fontSize: 14,
  },
  payMiniBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.sm,
  },
  payMiniText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  modalScrollWrap: {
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
    gap: SPACING.md,
  },
  flex: {
    flex: 1,
  },
  colorPickRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginBottom: SPACING.lg,
  },
  colorPill: {
    flex: 1,
    height: 36,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorPillText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  instChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  instChipText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
  },
  catScroll: {
    gap: SPACING.sm,
    paddingBottom: SPACING.md,
  },
  catMiniPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    borderWidth: 1,
    gap: 5,
  },
  catMiniText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
  },
  previewBox: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    gap: 4,
  },
  previewHeading: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    marginBottom: 4,
  },
  previewLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  previewText: {
    fontFamily: FONTS.medium,
    fontSize: 12,
  },
  moreText: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    marginTop: 2,
  },
  modalActions: {
    flexDirection: 'row',
    gap: SPACING.md,
    marginTop: SPACING.xs,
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
  payDesc: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    marginBottom: SPACING.md,
  },
  walletPayOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING.md,
    borderRadius: RADII.md,
    borderWidth: 1,
    marginBottom: SPACING.sm,
  },
  walletPayLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  walletPayName: {
    fontFamily: FONTS.semiBold,
    fontSize: 14,
  },
  walletPayBal: {
    fontSize: 13,
  },
});
