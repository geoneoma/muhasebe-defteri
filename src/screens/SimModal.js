import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { FONTS, RADII, SPACING, TABULAR_STYLE, getWalletColors } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { useFinance } from '../context/FinanceContext';
import { simulatePurchase } from '../utils/simulator';
import {
  formatInputFromKurus,
  parseAmountToKurus,
  sanitizeMoneyInput,
} from '../utils/format';
import MoneyText from '../components/MoneyText';

const INSTALLMENT_PRESETS = [2, 3, 6, 9, 12, 18, 24];
const QUICK_PRICES = [1500, 5000, 15000, 35000];

export default function SimModal({ visible, onClose }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const {
    wallets,
    creditCards,
    cardSummaryMap,
    monthlyStats,
    monthlyBudgetLimitKurus,
    savingsGoalKurus,
    totalMonthlyObligationsKurus,
    createIncomeOrExpense,
    createCardPurchase,
  } = useFinance();

  const [itemName, setItemName] = useState('');
  const [priceText, setPriceText] = useState('');
  const [paymentMode, setPaymentMode] = useState('cash');
  const [installments, setInstallments] = useState(6);
  const [selectedWalletId, setSelectedWalletId] = useState(null);
  const [selectedCardId, setSelectedCardId] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setItemName('');
    setPriceText('');
    setPaymentMode('cash');
    setInstallments(6);
    setSaving(false);
    if (wallets.length > 0) {
      setSelectedWalletId(wallets[0].id);
    }
    if (creditCards.length > 0) {
      setSelectedCardId(creditCards[0].id);
    }
  }, [visible, wallets, creditCards]);

  const totalKurus = useMemo(
    () => parseAmountToKurus(priceText) || 0,
    [priceText]
  );

  const selectedWallet = useMemo(
    () => wallets.find((w) => w.id === selectedWalletId) || wallets[0] || null,
    [wallets, selectedWalletId]
  );

  const selectedCard = useMemo(
    () =>
      creditCards.find((card) => card.id === selectedCardId) ||
      creditCards[0] ||
      null,
    [creditCards, selectedCardId]
  );

  const cardAvailableLimitKurus = selectedCard
    ? cardSummaryMap[selectedCard.id]?.availableLimitKurus ??
      selectedCard.credit_limit_kurus
    : 0;

  const simResult = useMemo(() => {
    if (totalKurus <= 0) return null;
    return simulatePurchase({
      totalKurus,
      paymentMode,
      installmentCount: installments,
      sourceWallet: selectedWallet,
      selectedCard,
      wallets,
      monthlyBudgetLimitKurus,
      savingsGoalKurus,
      currentMonthExpenseKurus: monthlyStats.expenseKurus,
      currentMonthIncomeKurus: monthlyStats.incomeKurus,
      monthlyObligationsKurus: totalMonthlyObligationsKurus,
      cardAvailableLimitKurus,
    });
  }, [
    totalKurus,
    paymentMode,
    installments,
    selectedWallet,
    selectedCard,
    wallets,
    monthlyBudgetLimitKurus,
    savingsGoalKurus,
    monthlyStats,
    totalMonthlyObligationsKurus,
    cardAvailableLimitKurus,
  ]);

  const verdictStyle = useMemo(() => {
    if (!simResult) {
      return { color: c.textSecondary, bg: c.surfaceElevated, icon: 'help-circle-outline' };
    }
    if (simResult.verdict === 'safe') {
      return { color: c.safe, bg: c.incomeSoft, icon: 'check-decagram-outline' };
    }
    if (simResult.verdict === 'caution') {
      return { color: c.savings, bg: c.savingsSoft, icon: 'alert-circle-outline' };
    }
    return { color: c.expense, bg: c.expenseSoft, icon: 'close-octagon-outline' };
  }, [simResult, c]);

  const handleRecordNow = async () => {
    if (totalKurus <= 0) return;
    setSaving(true);
    try {
      const cleanTitle = itemName.trim() || 'Simülasyon Harcaması';
      if (paymentMode === 'installment' && selectedCard) {
        await createCardPurchase({
          cardId: selectedCard.id,
          title: cleanTitle,
          categoryKey: 'diger',
          totalAmountKurus: totalKurus,
          installmentCount: installments,
          purchaseDate: new Date().toISOString(),
        });
      } else if (selectedWallet) {
        await createIncomeOrExpense({
          type: 'expense',
          walletId: selectedWallet.id,
          amountKurus: totalKurus,
          categoryKey: 'diger',
          title: cleanTitle,
        });
      } else {
        throw new Error('Ödeme kaynağı seçilemedi.');
      }
      onClose();
    } catch (err) {
      Alert.alert('Hata', err.message || 'İşlem kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={[styles.safe, { backgroundColor: c.bg }]}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.flex}
        >
          <View
            style={[styles.header, { borderBottomColor: c.borderSubtle }]}
          >
            <View>
              <Text style={[styles.headerTitle, { color: c.textPrimary }]}>
                Bunu Alabilir miyim?
              </Text>
              <Text style={[styles.headerSub, { color: c.textSecondary }]}>
                Bütçe, nakit akışı ve birikim etkisi simülatörü
              </Text>
            </View>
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
          </View>

          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Item & Price */}
            <Text style={[styles.label, { color: c.textSecondary }]}>
              Ne Almayı Planlıyorsun? (İsteğe bağlı)
            </Text>
            <TextInput
              value={itemName}
              onChangeText={setItemName}
              placeholder="Örn. Dizüstü bilgisayar / Tatil / Kahve makinesi"
              placeholderTextColor={c.textMuted}
              style={[
                styles.textInput,
                {
                  backgroundColor: c.surface,
                  borderColor: c.border,
                  color: c.textPrimary,
                },
              ]}
            />

            <View
              style={[
                styles.priceCard,
                { backgroundColor: c.surface, borderColor: c.border },
              ]}
            >
              <Text style={[styles.label, { color: c.textSecondary }]}>
                Toplam Fiyat
              </Text>
              <View style={styles.priceRow}>
                <Text style={[styles.currency, { color: c.savings }]}>₺</Text>
                <TextInput
                  value={priceText}
                  onChangeText={(t) => setPriceText(sanitizeMoneyInput(t))}
                  keyboardType="decimal-pad"
                  placeholder="0,00"
                  placeholderTextColor={c.textMuted}
                  style={[
                    styles.priceInput,
                    { color: c.textPrimary },
                    TABULAR_STYLE,
                  ]}
                />
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.quickRow}
              >
                {QUICK_PRICES.map((p) => (
                  <Pressable
                    key={p}
                    onPress={() => setPriceText(formatInputFromKurus(p * 100))}
                    style={[
                      styles.quickChip,
                      {
                        backgroundColor: c.surfaceElevated,
                        borderColor: c.borderSubtle,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.quickChipText,
                        { color: c.textPrimary },
                        TABULAR_STYLE,
                      ]}
                    >
                      {p.toLocaleString('tr-TR')} ₺
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>

            {/* Cash vs Installment Switch */}
            <View
              style={[
                styles.segmentWrap,
                { backgroundColor: c.surface, borderColor: c.border },
              ]}
            >
              <Pressable
                onPress={() => setPaymentMode('cash')}
                style={[
                  styles.segmentBtn,
                  paymentMode === 'cash' && { backgroundColor: c.income },
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    {
                      color:
                        paymentMode === 'cash'
                          ? c.textOnAccent
                          : c.textSecondary,
                    },
                  ]}
                >
                  Peşin Ödeme
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setPaymentMode('installment')}
                style={[
                  styles.segmentBtn,
                  paymentMode === 'installment' && { backgroundColor: c.bank },
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    {
                      color:
                        paymentMode === 'installment'
                          ? c.textOnAccent
                          : c.textSecondary,
                    },
                  ]}
                >
                  Taksitli (Kart)
                </Text>
              </Pressable>
            </View>

            {/* Source Picker */}
            {paymentMode === 'cash' ? (
              <View style={styles.section}>
                <Text style={[styles.label, { color: c.textSecondary }]}>
                  Ödenecek Cüzdan
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.quickRow}
                >
                  {wallets.map((w) => {
                    const active = selectedWallet?.id === w.id;
                    const pal = getWalletColors(theme, w.color_key);
                    return (
                      <Pressable
                        key={w.id}
                        onPress={() => setSelectedWalletId(w.id)}
                        style={[
                          styles.sourcePill,
                          {
                            backgroundColor: active ? pal.soft : c.surface,
                            borderColor: active ? pal.color : c.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.sourcePillName,
                            { color: c.textPrimary },
                          ]}
                        >
                          {w.name}
                        </Text>
                        <MoneyText
                          kurus={w.balance_kurus}
                          weight="semiBold"
                          style={[
                            styles.sourcePillBal,
                            { color: c.textSecondary },
                          ]}
                        />
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            ) : (
              <View style={styles.section}>
                <Text style={[styles.label, { color: c.textSecondary }]}>
                  Taksit Sayısı
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.quickRow}
                >
                  {INSTALLMENT_PRESETS.map((cnt) => {
                    const active = installments === cnt;
                    return (
                      <Pressable
                        key={cnt}
                        onPress={() => setInstallments(cnt)}
                        style={[
                          styles.instPill,
                          {
                            backgroundColor: active ? c.bankSoft : c.surface,
                            borderColor: active ? c.bank : c.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.instPillText,
                            { color: active ? c.bank : c.textSecondary },
                            TABULAR_STYLE,
                          ]}
                        >
                          {cnt} Taksit
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                {creditCards.length > 0 ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={[
                      styles.quickRow,
                      { marginTop: SPACING.sm },
                    ]}
                  >
                    {creditCards.map((card) => {
                      const active = selectedCard?.id === card.id;
                      const avail =
                        cardSummaryMap[card.id]?.availableLimitKurus ??
                        card.credit_limit_kurus;
                      return (
                        <Pressable
                          key={card.id}
                          onPress={() => setSelectedCardId(card.id)}
                          style={[
                            styles.sourcePill,
                            {
                              backgroundColor: active
                                ? c.bankSoft
                                : c.surface,
                              borderColor: active ? c.bank : c.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.sourcePillName,
                              { color: c.textPrimary },
                            ]}
                          >
                            {card.name}
                          </Text>
                          <MoneyText
                            kurus={avail}
                            weight="semiBold"
                            style={[styles.sourcePillBal, { color: c.safe }]}
                          />
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                ) : (
                  <Text
                    style={[
                      styles.noCardHint,
                      { color: c.expense, marginTop: SPACING.sm },
                    ]}
                  >
                    Kayıtlı kredi kartı bulunmuyor; Plan sekmesinden kart
                    ekleyebilirsiniz.
                  </Text>
                )}
              </View>
            )}

            {/* Simulation Result */}
            {simResult ? (
              <View
                style={[
                  styles.resultCard,
                  {
                    backgroundColor: c.surface,
                    borderColor: verdictStyle.color,
                  },
                ]}
              >
                <View
                  style={[
                    styles.verdictBanner,
                    { backgroundColor: verdictStyle.bg },
                  ]}
                >
                  <MaterialCommunityIcons
                    name={verdictStyle.icon}
                    size={24}
                    color={verdictStyle.color}
                  />
                  <View style={styles.flex}>
                    <Text
                      style={[
                        styles.verdictTitle,
                        { color: verdictStyle.color },
                      ]}
                    >
                      {simResult.headline}
                    </Text>
                    <Text
                      style={[
                        styles.verdictSub,
                        { color: c.textSecondary },
                        TABULAR_STYLE,
                      ]}
                    >
                      Aylık Bütçe Etkisi:
                    </Text>
                  </View>
                  <MoneyText
                    kurus={simResult.monthlyImpactKurus}
                    weight="extraBold"
                    style={[
                      styles.verdictImpact,
                      { color: verdictStyle.color },
                    ]}
                  />
                </View>

                <View style={styles.impactGrid}>
                  <View
                    style={[
                      styles.impactBox,
                      { backgroundColor: c.surfaceSoft },
                    ]}
                  >
                    <Text
                      style={[styles.impactLabel, { color: c.textMuted }]}
                    >
                      {paymentMode === 'cash'
                        ? 'Kalan Seçili Cüzdan'
                        : 'Kalan Kart Limiti'}
                    </Text>
                    <MoneyText
                      kurus={
                        paymentMode === 'cash'
                          ? simResult.selectedWalletAfterKurus || 0
                          : simResult.cardAvailableAfterKurus || 0
                      }
                      weight="bold"
                      style={[
                        styles.impactVal,
                        {
                          color:
                            (paymentMode === 'cash'
                              ? simResult.selectedWalletAfterKurus
                              : simResult.cardAvailableAfterKurus) < 0
                              ? c.expense
                              : c.textPrimary,
                        },
                      ]}
                    />
                  </View>

                  <View
                    style={[
                      styles.impactBox,
                      { backgroundColor: c.surfaceSoft },
                    ]}
                  >
                    <Text
                      style={[styles.impactLabel, { color: c.textMuted }]}
                    >
                      Aylık Limit Kullanımı
                    </Text>
                    <Text
                      style={[
                        styles.impactVal,
                        {
                          fontFamily: FONTS.bold,
                          color:
                            simResult.budgetUsagePct > 100
                              ? c.expense
                              : simResult.budgetUsagePct >= 80
                              ? c.savings
                              : c.safe,
                        },
                        TABULAR_STYLE,
                      ]}
                    >
                      %{simResult.budgetUsagePct}
                    </Text>
                  </View>
                </View>

                <View
                  style={[
                    styles.goalBox,
                    { backgroundColor: c.surfaceSoft },
                  ]}
                >
                  <MaterialCommunityIcons
                    name="piggy-bank-outline"
                    size={18}
                    color={c.savings}
                  />
                  <Text
                    style={[styles.goalText, { color: c.textSecondary }]}
                  >
                    {simResult.delayMonthsText}
                  </Text>
                </View>

                <View style={styles.reasonsList}>
                  {simResult.reasons.map((reason, idx) => (
                    <View key={idx} style={styles.reasonRow}>
                      <View
                        style={[
                          styles.reasonDot,
                          { backgroundColor: verdictStyle.color },
                        ]}
                      />
                      <Text
                        style={[
                          styles.reasonText,
                          { color: c.textSecondary },
                        ]}
                      >
                        {reason}
                      </Text>
                    </View>
                  ))}
                </View>

                <Pressable
                  disabled={
                    saving ||
                    (paymentMode === 'installment' && !selectedCard)
                  }
                  onPress={handleRecordNow}
                  style={[
                    styles.recordBtn,
                    {
                      backgroundColor:
                        paymentMode === 'installment' && !selectedCard
                          ? c.border
                          : c.primary,
                      opacity: saving ? 0.65 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[styles.recordBtnText, { color: c.textOnAccent }]}
                  >
                    {saving ? 'Kaydediliyor...' : 'Karar Verdim, İşlem Olarak Kaydet'}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View
                style={[
                  styles.hintCard,
                  { backgroundColor: c.surface, borderColor: c.border },
                ]}
              >
                <MaterialCommunityIcons
                  name="scale-balance"
                  size={28}
                  color={c.savings}
                />
                <Text style={[styles.hintText, { color: c.textSecondary }]}>
                  Yukarıya ürün fiyatını girin; nakit durumunuz, aylık güvenli
                  harcama limitiniz ve birikim hedefiniz üzerindeki etkisini
                  anında hesaplayalım.
                </Text>
              </View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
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
  headerSub: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    marginTop: 2,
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
  label: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    marginBottom: 6,
  },
  textInput: {
    height: 46,
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    fontFamily: FONTS.regular,
    fontSize: 14,
    marginBottom: SPACING.md,
  },
  priceCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  currency: {
    fontFamily: FONTS.extraBold,
    fontSize: 28,
    marginRight: 8,
  },
  priceInput: {
    flex: 1,
    fontFamily: FONTS.extraBold,
    fontSize: 30,
    paddingVertical: 0,
  },
  quickRow: {
    gap: SPACING.sm,
  },
  quickChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  quickChipText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
  },
  segmentWrap: {
    flexDirection: 'row',
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 4,
    marginBottom: SPACING.md,
  },
  segmentBtn: {
    flex: 1,
    height: 40,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
  },
  section: {
    marginBottom: SPACING.lg,
  },
  sourcePill: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADII.md,
    borderWidth: 1.5,
    minWidth: 120,
  },
  sourcePillName: {
    fontFamily: FONTS.bold,
    fontSize: 13,
  },
  sourcePillBal: {
    fontSize: 12,
    marginTop: 2,
  },
  instPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  instPillText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
  },
  noCardHint: {
    fontFamily: FONTS.medium,
    fontSize: 12,
  },
  resultCard: {
    borderRadius: RADII.xl,
    borderWidth: 1.5,
    padding: SPACING.lg,
  },
  verdictBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    borderRadius: RADII.md,
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  verdictTitle: {
    fontFamily: FONTS.bold,
    fontSize: 15,
  },
  verdictSub: {
    fontFamily: FONTS.medium,
    fontSize: 11,
  },
  verdictImpact: {
    fontSize: 16,
  },
  impactGrid: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  impactBox: {
    flex: 1,
    borderRadius: RADII.md,
    padding: SPACING.md,
  },
  impactLabel: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    marginBottom: 4,
  },
  impactVal: {
    fontSize: 15,
  },
  goalBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    borderRadius: RADII.md,
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  goalText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    flex: 1,
  },
  reasonsList: {
    gap: 8,
    marginBottom: SPACING.lg,
  },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  reasonDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 6,
  },
  reasonText: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    flex: 1,
    lineHeight: 18,
  },
  recordBtn: {
    height: 46,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
  },
  hintCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: SPACING.xl,
    alignItems: 'center',
    gap: 10,
  },
  hintText: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
});
