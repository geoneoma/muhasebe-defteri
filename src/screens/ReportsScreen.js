import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Animated,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { FONTS, RADII, SPACING, TABULAR_STYLE, getWalletColors } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { useFinance } from '../context/FinanceContext';
import { getPeriodReport } from '../db/stage2Repository';
import { BILL_TYPES, getCategoryMeta } from '../constants/categories';
import MoneyText from '../components/MoneyText';

const PERIODS = [
  { key: 'this_month', label: 'Bu Ay' },
  { key: 'last_month', label: 'Geçen Ay' },
  { key: 'last_3_months', label: 'Son 3 Ay' },
  { key: 'this_year', label: 'Bu Yıl' },
];

export default function ReportsScreen({ onOpenSim, onOpenSettings }) {
  const { theme, animatedColors } = useTheme();
  const c = theme.colors;
  const {
    transactions,
    cardInstallments,
    currentMonthCardDueKurus,
    monthlyLoansKurus,
    monthlySubsKurus,
    totalMonthlyObligationsKurus,
    refreshing,
    refreshData,
  } = useFinance();

  const [periodKey, setPeriodKey] = useState('this_month');
  const [report, setReport] = useState({
    incomeKurus: 0,
    expenseKurus: 0,
    netKurus: 0,
    savingsRatePct: 0,
    dailyAvgExpenseKurus: 0,
    categories: [],
    monthlyTrend: [],
    bills: {
      totalKurus: 0,
      otherBillsKurus: 0,
      paidTypesCount: 0,
      items: BILL_TYPES.map((bt) => ({ ...bt, totalKurus: 0, count: 0, sharePct: 0 })),
      monthlyTrend: [],
    },
  });

  const loadReport = useCallback(async () => {
    try {
      const data = await getPeriodReport(periodKey);
      setReport(data);
    } catch {
      // Rapor okunamazsa son durum korunur.
    }
  }, [periodKey]);

  useEffect(() => {
    loadReport();
  }, [loadReport, transactions, cardInstallments]);

  const maxTrendValue = useMemo(() => {
    let maxVal = 1;
    for (const m of report.monthlyTrend) {
      if (m.incomeKurus > maxVal) maxVal = m.incomeKurus;
      if (m.expenseKurus > maxVal) maxVal = m.expenseKurus;
    }
    return maxVal;
  }, [report.monthlyTrend]);

  const maxBillTrendValue = useMemo(() => {
    let maxVal = 1;
    for (const m of report.bills?.monthlyTrend || []) {
      if (m.totalKurus > maxVal) maxVal = m.totalKurus;
    }
    return maxVal;
  }, [report.bills]);

  return (
    <Animated.View style={[styles.screen, { backgroundColor: animatedColors.bg }]}>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            await refreshData();
            await loadReport();
          }}
          tintColor={c.primary}
          colors={[c.primary]}
        />
      }
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.title, { color: c.textPrimary }]}>
            Raporlar & Analiz
          </Text>
          <Text style={[styles.subtitle, { color: c.textSecondary }]}>
            Dönem özeti, kategori dağılımı ve sabit yükler
          </Text>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            onPress={onOpenSim}
            style={[
              styles.simBtn,
              { backgroundColor: c.savingsSoft, borderColor: c.savings },
            ]}
          >
            <MaterialCommunityIcons
              name="calculator-variant-outline"
              size={16}
              color={c.savings}
            />
            <Text style={[styles.simBtnText, { color: c.savings }]}>
              Simülatör
            </Text>
          </Pressable>
          <Pressable
            onPress={onOpenSettings}
            style={[
              styles.iconBtn,
              { backgroundColor: c.surface, borderColor: c.border },
            ]}
          >
            <MaterialCommunityIcons
              name="cog-outline"
              size={19}
              color={c.textSecondary}
            />
          </Pressable>
        </View>
      </View>

      {/* Period Filter Pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.periodRow}
      >
        {PERIODS.map((p) => {
          const active = periodKey === p.key;
          return (
            <Pressable
              key={p.key}
              onPress={() => setPeriodKey(p.key)}
              style={[
                styles.periodPill,
                {
                  backgroundColor: active ? c.surfaceElevated : c.surface,
                  borderColor: active ? c.primary : c.borderSubtle,
                },
              ]}
            >
              <Text
                style={[
                  styles.periodText,
                  { color: active ? c.textPrimary : c.textSecondary },
                ]}
              >
                {p.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Period Overview Card */}
      <View
        style={[
          styles.card,
          { backgroundColor: c.surface, borderColor: c.border },
        ]}
      >
        <View style={styles.overviewGrid}>
          <View style={styles.overviewItem}>
            <Text style={[styles.overviewLabel, { color: c.textSecondary }]}>
              Toplam Gelir
            </Text>
            <MoneyText
              kurus={report.incomeKurus}
              weight="extraBold"
              style={[styles.overviewVal, { color: c.income }]}
            />
          </View>
          <View style={styles.overviewItem}>
            <Text style={[styles.overviewLabel, { color: c.textSecondary }]}>
              Toplam Harcama
            </Text>
            <MoneyText
              kurus={report.expenseKurus}
              weight="extraBold"
              style={[styles.overviewVal, { color: c.expense }]}
            />
          </View>
        </View>

        <View
          style={[
            styles.overviewBottom,
            { borderTopColor: c.borderSubtle },
          ]}
        >
          <View style={styles.miniStat}>
            <Text style={[styles.miniLabel, { color: c.textMuted }]}>
              Dönem Neti
            </Text>
            <MoneyText
              kurus={report.netKurus}
              weight="bold"
              showSign={report.netKurus !== 0}
              style={[
                styles.miniVal,
                {
                  color:
                    report.netKurus > 0
                      ? c.safe
                      : report.netKurus < 0
                      ? c.expense
                      : c.textPrimary,
                },
              ]}
            />
          </View>

          <View style={styles.miniStat}>
            <Text style={[styles.miniLabel, { color: c.textMuted }]}>
              Tasarruf Oranı
            </Text>
            <Text
              style={[
                styles.miniVal,
                {
                  fontFamily: FONTS.bold,
                  color:
                    report.savingsRatePct >= 0 ? c.safe : c.expense,
                },
                TABULAR_STYLE,
              ]}
            >
              %{report.savingsRatePct}
            </Text>
          </View>

          <View style={styles.miniStat}>
            <Text style={[styles.miniLabel, { color: c.textMuted }]}>
              Günlük Ort.
            </Text>
            <MoneyText
              kurus={report.dailyAvgExpenseKurus}
              weight="bold"
              style={[styles.miniVal, { color: c.textPrimary }]}
            />
          </View>
        </View>
      </View>

      {/* 6-Month Cash Flow Chart */}
      <View
        style={[
          styles.card,
          { backgroundColor: c.surface, borderColor: c.border },
        ]}
      >
        <View style={styles.cardTitleRow}>
          <Text style={[styles.cardTitle, { color: c.textPrimary }]}>
            Son 6 Ay Nakit Akışı
          </Text>
          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: c.income }]} />
              <Text style={[styles.legendText, { color: c.textMuted }]}>
                Gelir
              </Text>
            </View>
            <View style={styles.legendItem}>
              <View
                style={[styles.legendDot, { backgroundColor: c.expense }]}
              />
              <Text style={[styles.legendText, { color: c.textMuted }]}>
                Gider
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.chartWrap}>
          {report.monthlyTrend.map((m) => {
            const incH = Math.max(
              4,
              Math.round((m.incomeKurus / maxTrendValue) * 86)
            );
            const expH = Math.max(
              4,
              Math.round((m.expenseKurus / maxTrendValue) * 86)
            );
            return (
              <View key={m.key} style={styles.chartCol}>
                <View style={styles.barsPair}>
                  <View
                    style={[
                      styles.bar,
                      {
                        height: m.incomeKurus > 0 ? incH : 4,
                        backgroundColor:
                          m.incomeKurus > 0 ? c.income : c.surfaceElevated,
                      },
                    ]}
                  />
                  <View
                    style={[
                      styles.bar,
                      {
                        height: m.expenseKurus > 0 ? expH : 4,
                        backgroundColor:
                          m.expenseKurus > 0 ? c.expense : c.surfaceElevated,
                      },
                    ]}
                  />
                </View>
                <Text
                  style={[
                    styles.chartMonth,
                    { color: c.textSecondary },
                    TABULAR_STYLE,
                  ]}
                >
                  {m.label}
                </Text>
              </View>
            );
          })}
        </View>
      </View>

      {/* Category Breakdown */}
      <View
        style={[
          styles.card,
          { backgroundColor: c.surface, borderColor: c.border },
        ]}
      >
        <Text
          style={[
            styles.cardTitle,
            { color: c.textPrimary, marginBottom: SPACING.md },
          ]}
        >
          Kategori Bazlı Harcama
        </Text>

        {report.categories.length === 0 ? (
          <Text style={[styles.emptyCat, { color: c.textMuted }]}>
            Seçili dönemde harcama kaydı bulunmuyor.
          </Text>
        ) : (
          report.categories.map((cat) => {
            const meta = getCategoryMeta(cat.categoryKey);
            return (
              <View key={cat.categoryKey} style={styles.catRow}>
                <View style={styles.catHeader}>
                  <View style={styles.catLeft}>
                    <View
                      style={[
                        styles.catIconBox,
                        { backgroundColor: c.expenseSoft },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name={meta.icon}
                        size={16}
                        color={c.expense}
                      />
                    </View>
                    <View>
                      <Text
                        style={[styles.catName, { color: c.textPrimary }]}
                      >
                        {meta.label}
                      </Text>
                      <Text
                        style={[
                          styles.catMeta,
                          { color: c.textMuted },
                          TABULAR_STYLE,
                        ]}
                      >
                        {cat.count} işlem · %{cat.sharePct}
                      </Text>
                    </View>
                  </View>

                  <MoneyText
                    kurus={cat.totalKurus}
                    weight="bold"
                    style={[styles.catAmount, { color: c.textPrimary }]}
                  />
                </View>

                <View
                  style={[
                    styles.catTrack,
                    { backgroundColor: c.surfaceElevated },
                  ]}
                >
                  <View
                    style={[
                      styles.catFill,
                      {
                        width: `${Math.min(100, Math.max(4, cat.sharePct))}%`,
                        backgroundColor: c.expense,
                      },
                    ]}
                  />
                </View>
              </View>
            );
          })
        )}
      </View>

      {/* Bills Breakdown & Monthly Bill Tracking */}
      <View
        style={[
          styles.card,
          { backgroundColor: c.surface, borderColor: c.border },
        ]}
      >
        <View style={styles.cardTitleRow}>
          <View>
            <Text style={[styles.cardTitle, { color: c.textPrimary }]}>
              Fatura Takibi
            </Text>
            <Text
              style={[
                styles.billSubCount,
                { color: c.textMuted },
                TABULAR_STYLE,
              ]}
            >
              {report.bills?.paidTypesCount || 0}/{BILL_TYPES.length} fatura
              kalemi ödendi
            </Text>
          </View>
          <MoneyText
            kurus={report.bills?.totalKurus || 0}
            weight="extraBold"
            style={[styles.billTotalAmount, { color: c.bank }]}
          />
        </View>

        {(report.bills?.items || []).map((bill) => {
          const pal = getWalletColors(theme, bill.colorKey);
          const hasPaid = bill.totalKurus > 0;
          return (
            <View key={bill.key} style={styles.catRow}>
              <View style={styles.catHeader}>
                <View style={styles.catLeft}>
                  <View
                    style={[
                      styles.catIconBox,
                      {
                        backgroundColor: hasPaid
                          ? pal.soft
                          : c.surfaceElevated,
                      },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={bill.icon}
                      size={16}
                      color={hasPaid ? pal.color : c.textMuted}
                    />
                  </View>
                  <View>
                    <Text style={[styles.catName, { color: c.textPrimary }]}>
                      {bill.label}
                    </Text>
                    <Text
                      style={[
                        styles.catMeta,
                        { color: c.textMuted },
                        TABULAR_STYLE,
                      ]}
                    >
                      {hasPaid
                        ? `${bill.count} fatura · %${bill.sharePct}`
                        : 'Bu dönemde ödeme yok'}
                    </Text>
                  </View>
                </View>

                <MoneyText
                  kurus={bill.totalKurus}
                  weight="bold"
                  style={[
                    styles.catAmount,
                    { color: hasPaid ? c.textPrimary : c.textMuted },
                  ]}
                />
              </View>

              <View
                style={[
                  styles.catTrack,
                  { backgroundColor: c.surfaceElevated },
                ]}
              >
                <View
                  style={[
                    styles.catFill,
                    {
                      width: hasPaid
                        ? `${Math.min(100, Math.max(5, bill.sharePct))}%`
                        : '0%',
                      backgroundColor: pal.color,
                    },
                  ]}
                />
              </View>
            </View>
          );
        })}

        {report.bills?.otherBillsKurus > 0 ? (
          <View
            style={[
              styles.otherBillRow,
              { borderTopColor: c.borderSubtle },
            ]}
          >
            <Text style={[styles.obLabel, { color: c.textSecondary }]}>
              Diğer Fatura Kayıtları
            </Text>
            <MoneyText
              kurus={report.bills.otherBillsKurus}
              weight="bold"
              style={[styles.obVal, { color: c.textPrimary }]}
            />
          </View>
        ) : null}

        {(report.bills?.monthlyTrend || []).length > 0 ? (
          <View
            style={[
              styles.billTrendWrap,
              { borderTopColor: c.borderSubtle },
            ]}
          >
            <Text style={[styles.billTrendTitle, { color: c.textSecondary }]}>
              Son 6 Ay Toplam Fatura
            </Text>
            <View style={styles.billTrendBars}>
              {report.bills.monthlyTrend.map((m) => {
                const h = Math.max(
                  4,
                  Math.round((m.totalKurus / maxBillTrendValue) * 48)
                );
                return (
                  <View key={`bill-m-${m.key}`} style={styles.billTrendCol}>
                    <View style={styles.billBarSlot}>
                      <View
                        style={[
                          styles.billBar,
                          {
                            height: m.totalKurus > 0 ? h : 4,
                            backgroundColor:
                              m.totalKurus > 0
                                ? c.bank
                                : c.surfaceElevated,
                          },
                        ]}
                      />
                    </View>
                    <Text
                      style={[
                        styles.chartMonth,
                        { color: c.textSecondary },
                        TABULAR_STYLE,
                      ]}
                    >
                      {m.label}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}
      </View>

      {/* Monthly Fixed Obligations */}
      <View
        style={[
          styles.card,
          { backgroundColor: c.surface, borderColor: c.border },
        ]}
      >
        <View style={styles.cardTitleRow}>
          <Text style={[styles.cardTitle, { color: c.textPrimary }]}>
            Aylık Sabit Yükümlülükler
          </Text>
          <MoneyText
            kurus={totalMonthlyObligationsKurus}
            weight="extraBold"
            style={[styles.obligationTotal, { color: c.mealCard }]}
          />
        </View>

        <View style={styles.obRow}>
          <Text style={[styles.obLabel, { color: c.textSecondary }]}>
            Güncel Kart Ekstreleri
          </Text>
          <MoneyText
            kurus={currentMonthCardDueKurus}
            weight="bold"
            style={[styles.obVal, { color: c.textPrimary }]}
          />
        </View>
        <View style={styles.obRow}>
          <Text style={[styles.obLabel, { color: c.textSecondary }]}>
            Banka Kredisi Taksitleri
          </Text>
          <MoneyText
            kurus={monthlyLoansKurus}
            weight="bold"
            style={[styles.obVal, { color: c.textPrimary }]}
          />
        </View>
        <View style={styles.obRow}>
          <Text style={[styles.obLabel, { color: c.textSecondary }]}>
            Aktif Abonelikler
          </Text>
          <MoneyText
            kurus={monthlySubsKurus}
            weight="bold"
            style={[styles.obVal, { color: c.textPrimary }]}
          />
        </View>
      </View>
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: 112,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  title: {
    fontFamily: FONTS.extraBold,
    fontSize: 20,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  simBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    height: 38,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: 5,
  },
  simBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodRow: {
    gap: SPACING.sm,
    paddingBottom: SPACING.md,
  },
  periodPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  periodText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
  },
  card: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
  },
  overviewGrid: {
    flexDirection: 'row',
    marginBottom: SPACING.md,
  },
  overviewItem: {
    flex: 1,
  },
  overviewLabel: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    marginBottom: 4,
  },
  overviewVal: {
    fontSize: 20,
  },
  overviewBottom: {
    flexDirection: 'row',
    paddingTop: SPACING.md,
    borderTopWidth: 1,
  },
  miniStat: {
    flex: 1,
  },
  miniLabel: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    marginBottom: 2,
  },
  miniVal: {
    fontSize: 13,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  cardTitle: {
    fontFamily: FONTS.bold,
    fontSize: 15,
  },
  legendRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontFamily: FONTS.medium,
    fontSize: 11,
  },
  chartWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 112,
    paddingTop: 8,
  },
  chartCol: {
    flex: 1,
    alignItems: 'center',
  },
  barsPair: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
    height: 90,
  },
  bar: {
    width: 10,
    borderRadius: 5,
  },
  chartMonth: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
    marginTop: 6,
  },
  emptyCat: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    textAlign: 'center',
    paddingVertical: SPACING.md,
  },
  catRow: {
    marginBottom: SPACING.md,
  },
  catHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  catLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  catIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catName: {
    fontFamily: FONTS.semiBold,
    fontSize: 13,
  },
  catMeta: {
    fontFamily: FONTS.regular,
    fontSize: 11,
  },
  catAmount: {
    fontSize: 14,
  },
  catTrack: {
    height: 6,
    borderRadius: RADII.pill,
    overflow: 'hidden',
  },
  catFill: {
    height: '100%',
    borderRadius: RADII.pill,
  },
  obligationTotal: {
    fontSize: 16,
  },
  obRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  obLabel: {
    fontFamily: FONTS.medium,
    fontSize: 13,
  },
  obVal: {
    fontSize: 14,
  },
  billSubCount: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    marginTop: 2,
  },
  billTotalAmount: {
    fontSize: 17,
  },
  otherBillRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: SPACING.sm,
    marginTop: SPACING.xs,
    borderTopWidth: 1,
  },
  billTrendWrap: {
    marginTop: SPACING.md,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
  },
  billTrendTitle: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    marginBottom: SPACING.sm,
  },
  billTrendBars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 70,
  },
  billTrendCol: {
    flex: 1,
    alignItems: 'center',
  },
  billBarSlot: {
    height: 50,
    justifyContent: 'flex-end',
  },
  billBar: {
    width: 14,
    borderRadius: 5,
  },
});
