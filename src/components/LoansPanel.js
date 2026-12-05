import React, { useState } from 'react';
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
import { FONTS, RADII, SPACING, TABULAR_STYLE, getWalletColors } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { useFinance } from '../context/FinanceContext';
import { daysBetween, getNextMonthlyDayIso } from '../utils/billing';
import {
  formatDayHeader,
  parseAmountToKurus,
  sanitizeMoneyInput,
} from '../utils/format';
import MoneyText from './MoneyText';

export default function LoansPanel() {
  const { theme } = useTheme();
  const c = theme.colors;
  const {
    wallets,
    loans,
    monthlyLoansKurus,
    totalLoansRemainingKurus,
    createLoan,
    payLoan,
    removeLoan,
  } = useFinance();

  const [addVisible, setAddVisible] = useState(false);
  const [payingLoan, setPayingLoan] = useState(null);

  const [name, setName] = useState('');
  const [bankName, setBankName] = useState('');
  const [monthlyText, setMonthlyText] = useState('');
  const [totalInst, setTotalInst] = useState('12');
  const [paidInst, setPaidInst] = useState('0');
  const [payDay, setPayDay] = useState('15');
  const [selectedWalletId, setSelectedWalletId] = useState(null);

  const openAdd = () => {
    setName('');
    setBankName('');
    setMonthlyText('');
    setTotalInst('12');
    setPaidInst('0');
    setPayDay('15');
    setSelectedWalletId(wallets[0]?.id || null);
    setAddVisible(true);
  };

  const handleSaveLoan = async () => {
    const monthlyKurus = parseAmountToKurus(monthlyText);
    if (!name.trim() || !monthlyKurus || monthlyKurus <= 0) {
      Alert.alert('Eksik Bilgi', 'Kredi adı ve aylık taksit tutarını giriniz.');
      return;
    }
    try {
      await createLoan({
        name,
        bankName,
        monthlyPaymentKurus: monthlyKurus,
        totalInstallments: parseInt(totalInst, 10) || 12,
        paidInstallments: parseInt(paidInst, 10) || 0,
        paymentDay: parseInt(payDay, 10) || 15,
        walletId: selectedWalletId || wallets[0]?.id || null,
      });
      setAddVisible(false);
    } catch (err) {
      Alert.alert('Hata', err.message || 'Kredi eklenemedi.');
    }
  };

  const confirmDelete = (loan) => {
    Alert.alert(
      'Krediyi Sil',
      `"${loan.name}" kredisini listeden kaldırmak istiyor musunuz?`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Sil', style: 'destructive', onPress: () => removeLoan(loan.id) },
      ]
    );
  };

  const handlePayWithWallet = async (walletId) => {
    if (!payingLoan) return;
    try {
      await payLoan({ loanId: payingLoan.id, walletId });
      setPayingLoan(null);
    } catch (err) {
      Alert.alert('Hata', err.message || 'Taksit ödenemedi.');
    }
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
            Kalan Toplam Borç
          </Text>
          <MoneyText
            kurus={totalLoansRemainingKurus}
            weight="extraBold"
            style={[
              styles.summaryValue,
              { color: totalLoansRemainingKurus > 0 ? c.expense : c.textPrimary },
            ]}
          />
        </View>
        <View style={[styles.summaryDivider, { backgroundColor: c.borderSubtle }]} />
        <View style={styles.summaryCol}>
          <Text style={[styles.summaryLabel, { color: c.textSecondary }]}>
            Aylık Kredi Yükü
          </Text>
          <MoneyText
            kurus={monthlyLoansKurus}
            weight="extraBold"
            style={[styles.summaryValue, { color: c.savings }]}
          />
        </View>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>
          Banka Kredileri
        </Text>
        <Pressable
          onPress={openAdd}
          style={[styles.addBtn, { backgroundColor: c.incomeSoft }]}
        >
          <MaterialCommunityIcons name="plus" size={16} color={c.income} />
          <Text style={[styles.addBtnText, { color: c.income }]}>
            Kredi Ekle
          </Text>
        </Pressable>
      </View>

      {loans.length === 0 ? (
        <View
          style={[
            styles.emptyCard,
            { backgroundColor: c.surface, borderColor: c.border },
          ]}
        >
          <MaterialCommunityIcons
            name="bank-outline"
            size={30}
            color={c.savings}
          />
          <Text style={[styles.emptyTitle, { color: c.textPrimary }]}>
            Aktif banka kredisi yok
          </Text>
          <Text style={[styles.emptyDesc, { color: c.textSecondary }]}>
            İhtiyaç, konut veya taşıt kredilerinizi ekleyip kalan taksitleri
            ve son ödeme günlerini takip edebilirsiniz.
          </Text>
          <Pressable
            onPress={openAdd}
            style={[styles.primaryCta, { backgroundColor: c.primary }]}
          >
            <Text style={[styles.primaryCtaText, { color: c.textOnAccent }]}>
              Kredi Tanımla
            </Text>
          </Pressable>
        </View>
      ) : (
        loans.map((loan) => {
          const remainingCount = Math.max(
            0,
            loan.total_installments - loan.paid_installments
          );
          const remainingKurus = remainingCount * loan.monthly_payment_kurus;
          const progress =
            loan.total_installments > 0
              ? loan.paid_installments / loan.total_installments
              : 0;
          const nextIso = getNextMonthlyDayIso(loan.payment_day);
          const daysLeft = daysBetween(new Date(), nextIso);
          const finished = remainingCount === 0;

          return (
            <View
              key={loan.id}
              style={[
                styles.loanCard,
                { backgroundColor: c.surface, borderColor: c.border },
              ]}
            >
              <View style={styles.loanTopRow}>
                <View style={styles.loanIdentity}>
                  <View
                    style={[
                      styles.loanIcon,
                      { backgroundColor: c.savingsSoft },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="bank-transfer-out"
                      size={20}
                      color={c.savings}
                    />
                  </View>
                  <View style={styles.flex}>
                    <Text style={[styles.loanName, { color: c.textPrimary }]}>
                      {loan.name}
                    </Text>
                    <Text style={[styles.loanBank, { color: c.textSecondary }]}>
                      {loan.bank_name || 'Banka Kredisi'} · Her ayın{' '}
                      {loan.payment_day}’i
                    </Text>
                  </View>
                </View>

                <Pressable
                  onPress={() => confirmDelete(loan)}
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

              <View style={styles.metricsRow}>
                <View style={styles.metricCol}>
                  <Text style={[styles.metricLabel, { color: c.textSecondary }]}>
                    Aylık Taksit
                  </Text>
                  <MoneyText
                    kurus={loan.monthly_payment_kurus}
                    weight="bold"
                    style={[styles.metricVal, { color: c.textPrimary }]}
                  />
                </View>
                <View style={styles.metricCol}>
                  <Text style={[styles.metricLabel, { color: c.textSecondary }]}>
                    Kalan Borç
                  </Text>
                  <MoneyText
                    kurus={remainingKurus}
                    weight="bold"
                    style={[styles.metricVal, { color: c.expense }]}
                  />
                </View>
                <View style={styles.metricCol}>
                  <Text style={[styles.metricLabel, { color: c.textSecondary }]}>
                    İlerleme
                  </Text>
                  <Text
                    style={[
                      styles.metricVal,
                      { fontFamily: FONTS.bold, color: c.safe },
                      TABULAR_STYLE,
                    ]}
                  >
                    {loan.paid_installments}/{loan.total_installments}
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.progressTrack,
                  { backgroundColor: c.surfaceElevated },
                ]}
              >
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${Math.round(progress * 100)}%`,
                      backgroundColor: finished ? c.safe : c.savings,
                    },
                  ]}
                />
              </View>

              <View style={styles.loanFooter}>
                <Text
                  style={[
                    styles.nextDateText,
                    { color: c.textMuted },
                    TABULAR_STYLE,
                  ]}
                >
                  {finished
                    ? 'Tüm taksitler ödendi'
                    : `Sonraki: ${formatDayHeader(nextIso)} (${daysLeft} gün)`}
                </Text>
                {!finished ? (
                  <Pressable
                    onPress={() => setPayingLoan(loan)}
                    style={[
                      styles.payBtn,
                      { backgroundColor: c.incomeSoft },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="check"
                      size={14}
                      color={c.income}
                    />
                    <Text style={[styles.payBtnText, { color: c.income }]}>
                      Taksit Öde
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          );
        })
      )}

      {/* Add Loan Modal */}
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
                Yeni Banka Kredisi
              </Text>

              <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>
                Kredi Adı
              </Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Örn. İhtiyaç Kredisi / Konut"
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
                Banka (İsteğe bağlı)
              </Text>
              <TextInput
                value={bankName}
                onChangeText={setBankName}
                placeholder="Örn. Garanti / İş Bankası"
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
                Aylık Taksit Tutarı (₺)
              </Text>
              <TextInput
                value={monthlyText}
                onChangeText={(t) => setMonthlyText(sanitizeMoneyInput(t))}
                keyboardType="decimal-pad"
                placeholder="6500"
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

              <View style={styles.threeCols}>
                <View style={styles.flex}>
                  <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>
                    Toplam Ay
                  </Text>
                  <TextInput
                    value={totalInst}
                    onChangeText={(t) => setTotalInst(t.replace(/[^0-9]/g, ''))}
                    keyboardType="number-pad"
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
                    Ödenen
                  </Text>
                  <TextInput
                    value={paidInst}
                    onChangeText={(t) => setPaidInst(t.replace(/[^0-9]/g, ''))}
                    keyboardType="number-pad"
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
                    Ödeme Günü
                  </Text>
                  <TextInput
                    value={payDay}
                    onChangeText={(t) => setPayDay(t.replace(/[^0-9]/g, ''))}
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
                  onPress={handleSaveLoan}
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

      {/* Pay Loan Wallet Picker */}
      <Modal
        visible={Boolean(payingLoan)}
        transparent
        animationType="fade"
        onRequestClose={() => setPayingLoan(null)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: c.overlay }]}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: c.surface, borderColor: c.border },
            ]}
          >
            <Text style={[styles.modalTitle, { color: c.textPrimary }]}>
              Taksit Ödemesi — {payingLoan?.name}
            </Text>
            {wallets.map((w) => {
              const pal = getWalletColors(theme, w.color_key);
              return (
                <Pressable
                  key={w.id}
                  onPress={() => handlePayWithWallet(w.id)}
                  style={[
                    styles.walletOption,
                    {
                      backgroundColor: c.surfaceElevated,
                      borderColor: c.borderSubtle,
                    },
                  ]}
                >
                  <View style={styles.walletOptLeft}>
                    <MaterialCommunityIcons
                      name={w.icon}
                      size={18}
                      color={pal.color}
                    />
                    <Text
                      style={[styles.walletOptName, { color: c.textPrimary }]}
                    >
                      {w.name}
                    </Text>
                  </View>
                  <MoneyText
                    kurus={w.balance_kurus}
                    weight="bold"
                    style={[styles.walletOptBal, { color: c.textSecondary }]}
                  />
                </Pressable>
              );
            })}
            <Pressable
              onPress={() => setPayingLoan(null)}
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
  loanCard: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
  },
  loanTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  loanIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    flex: 1,
  },
  loanIcon: {
    width: 40,
    height: 40,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
  },
  loanName: {
    fontFamily: FONTS.bold,
    fontSize: 16,
  },
  loanBank: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    marginTop: 2,
  },
  trashBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  metricCol: {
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
  progressTrack: {
    height: 6,
    borderRadius: RADII.pill,
    overflow: 'hidden',
    marginBottom: SPACING.md,
  },
  progressFill: {
    height: '100%',
    borderRadius: RADII.pill,
  },
  loanFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  nextDateText: {
    fontFamily: FONTS.medium,
    fontSize: 12,
  },
  payBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.md,
    gap: 5,
  },
  payBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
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
  threeCols: {
    flexDirection: 'row',
    gap: SPACING.sm,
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
  walletOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING.md,
    borderRadius: RADII.md,
    borderWidth: 1,
    marginBottom: SPACING.sm,
  },
  walletOptLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  walletOptName: {
    fontFamily: FONTS.semiBold,
    fontSize: 14,
  },
  walletOptBal: {
    fontSize: 13,
  },
});
