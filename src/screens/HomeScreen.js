import React, { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  RefreshControl,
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
import { parseTurkishEntry } from '../parse';
import { getCategoryMeta } from '../constants/categories';
import {
  formatDayHeader,
  formatMonthYearTitle,
  formatTRY,
  toLocalDateKey,
} from '../utils/format';
import MoneyText from '../components/MoneyText';
import TransactionRow from '../components/TransactionRow';

const FILTER_OPTIONS = [
  { key: 'all', label: 'Tümü' },
  { key: 'expense', label: 'Gider' },
  { key: 'income', label: 'Gelir' },
  { key: 'transfer', label: 'Virman' },
];

export default function HomeScreen({
  onOpenAddModal,
  onNavigateWallets,
  onOpenQuickPay,
  onOpenSim,
  onOpenSettings,
}) {
  const { theme, isDark, toggleTheme } = useTheme();
  const c = theme.colors;
  const {
    wallets,
    creditCards,
    transactions,
    quickButtons,
    monthlyStats,
    totalNetWorthKurus,
    positiveAssetsKurus,
    monthlyNetKurus,
    soundEnabled,
    hideBalances,
    refreshing,
    refreshData,
    createIncomeOrExpense,
    createTransfer,
    createCardPurchase,
    removeTransaction,
    toggleSoundEnabled,
    toggleHideBalances,
  } = useFinance();

  const [activeFilter, setActiveFilter] = useState('all');
  const [quickInput, setQuickInput] = useState('');
  const [quickSaving, setQuickSaving] = useState(false);

  const monthTitle = useMemo(() => formatMonthYearTitle(new Date()), []);

  const parsedDraft = useMemo(() => {
    if (!quickInput.trim()) return null;
    return parseTurkishEntry(quickInput, {
      wallets,
      creditCards,
      now: new Date(),
    });
  }, [quickInput, wallets, creditCards]);

  const filterCounts = useMemo(() => {
    const counts = { all: transactions.length, expense: 0, income: 0, transfer: 0 };
    for (const tx of transactions) {
      if (tx.type === 'expense') counts.expense += 1;
      else if (tx.type === 'income') counts.income += 1;
      else if (tx.type === 'transfer') counts.transfer += 1;
    }
    return counts;
  }, [transactions]);

  const groupedTransactions = useMemo(() => {
    const filtered =
      activeFilter === 'all'
        ? transactions
        : transactions.filter((tx) => tx.type === activeFilter);

    const groups = [];
    const groupMap = {};

    for (const tx of filtered) {
      const dayKey = toLocalDateKey(tx.transaction_date);
      if (!groupMap[dayKey]) {
        const group = {
          dayKey,
          label: formatDayHeader(tx.transaction_date),
          netKurus: 0,
          items: [],
        };
        groupMap[dayKey] = group;
        groups.push(group);
      }

      if (tx.type === 'income') {
        groupMap[dayKey].netKurus += tx.amount_kurus;
      } else if (tx.type === 'expense') {
        groupMap[dayKey].netKurus -= tx.amount_kurus;
      }
      groupMap[dayKey].items.push(tx);
    }

    return groups;
  }, [transactions, activeFilter]);

  const allocationSegments = useMemo(() => {
    if (positiveAssetsKurus <= 0) return [];
    return wallets
      .filter(
        (w) =>
          Boolean(w.include_in_net_worth) &&
          w.slug !== 'meal_card' &&
          w.type !== 'meal_card' &&
          w.balance_kurus > 0
      )
      .map((w) => ({
        id: w.id,
        flex: w.balance_kurus / positiveAssetsKurus,
        color: getWalletColors(theme, w.color_key).color,
      }));
  }, [wallets, positiveAssetsKurus, theme]);

  const handleSaveParsed = async () => {
    if (!parsedDraft || !parsedDraft.valid || quickSaving) return;
    setQuickSaving(true);
    try {
      if (parsedDraft.cardId) {
        await createCardPurchase({
          cardId: parsedDraft.cardId,
          title: parsedDraft.title,
          categoryKey: parsedDraft.categoryKey,
          billType: parsedDraft.billType || '',
          totalAmountKurus: parsedDraft.amountKurus,
          installmentCount: parsedDraft.installmentCount || 1,
          purchaseDate: parsedDraft.dateIso,
        });
      } else if (parsedDraft.type === 'transfer') {
        await createTransfer({
          sourceWalletId: parsedDraft.walletId,
          targetWalletId: parsedDraft.targetWalletId,
          amountKurus: parsedDraft.amountKurus,
          title: parsedDraft.title,
          transactionDate: parsedDraft.dateIso,
        });
      } else {
        await createIncomeOrExpense({
          type: parsedDraft.type,
          walletId: parsedDraft.walletId,
          amountKurus: parsedDraft.amountKurus,
          categoryKey: parsedDraft.categoryKey,
          billType: parsedDraft.billType || '',
          title: parsedDraft.title,
          transactionDate: parsedDraft.dateIso,
        });
      }
      setQuickInput('');
    } catch (err) {
      Alert.alert('Kaydedilemedi', err.message || 'İşlem kaydedilemedi.');
    } finally {
      setQuickSaving(false);
    }
  };

  const handleEditParsed = () => {
    if (!parsedDraft) return;
    onOpenAddModal(parsedDraft.type || 'expense', parsedDraft.walletId, parsedDraft);
    setQuickInput('');
  };

  const handlePressQuickButton = async (btn) => {
    if (btn.ask_payment_method || btn.amount_kurus <= 0) {
      onOpenQuickPay(btn);
      return;
    }

    try {
      if (btn.type === 'transfer') {
        const srcId = btn.default_wallet_id || wallets[0]?.id;
        const dstId =
          btn.default_target_wallet_id ||
          wallets.find((w) => w.id !== srcId)?.id;
        await createTransfer({
          sourceWalletId: srcId,
          targetWalletId: dstId,
          amountKurus: btn.amount_kurus,
          title: btn.label,
        });
      } else {
        const wId = btn.default_wallet_id || wallets[0]?.id;
        await createIncomeOrExpense({
          type: btn.type,
          walletId: wId,
          amountKurus: btn.amount_kurus,
          categoryKey: btn.category_key,
          title: btn.label,
        });
      }
    } catch (err) {
      Alert.alert('Hata', err.message || 'Hızlı işlem kaydedilemedi.');
    }
  };

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: c.bg }]}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={refreshData}
          tintColor={c.primary}
          colors={[c.primary]}
        />
      }
    >
      {/* Top Bar */}
      <View style={styles.topBar}>
        <View>
          <Text style={[styles.appTitle, { color: c.textPrimary }]}>
            Muhasebe Defteri
          </Text>
          <Text style={[styles.monthSubtitle, { color: c.textSecondary }]}>
            {monthTitle} · Ortak Bütçe
          </Text>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            onPress={toggleSoundEnabled}
            accessibilityLabel="Ses efektlerini aç veya kapat"
            style={[
              styles.iconBtn,
              { backgroundColor: c.surface, borderColor: c.border },
            ]}
          >
            <MaterialCommunityIcons
              name={soundEnabled ? 'volume-high' : 'volume-off'}
              size={18}
              color={soundEnabled ? c.primary : c.textMuted}
            />
          </Pressable>

          <Pressable
            onPress={toggleTheme}
            accessibilityLabel="Temayı değiştir"
            style={[
              styles.iconBtn,
              { backgroundColor: c.surface, borderColor: c.border },
            ]}
          >
            <MaterialCommunityIcons
              name={isDark ? 'weather-sunny' : 'moon-waning-crescent'}
              size={18}
              color={isDark ? c.savings : c.textPrimary}
            />
          </Pressable>

          <Pressable
            onPress={onOpenSettings}
            accessibilityLabel="Ayarlar"
            style={[
              styles.iconBtn,
              { backgroundColor: c.surface, borderColor: c.border },
            ]}
          >
            <MaterialCommunityIcons
              name="cog-outline"
              size={18}
              color={c.textSecondary}
            />
          </Pressable>
        </View>
      </View>

      {/* Hero Net Worth Card */}
      <View
        style={[
          styles.heroCard,
          { backgroundColor: c.surface, borderColor: c.border },
        ]}
      >
        <View style={styles.heroHeaderRow}>
          <View style={styles.heroLabelWrap}>
            <MaterialCommunityIcons
              name="shield-check-outline"
              size={16}
              color={c.safe}
            />
            <Text style={[styles.heroLabel, { color: c.textSecondary }]}>
              Toplam Ortak Net Varlık
            </Text>
          </View>

          <View style={styles.heroRightActions}>
            <Pressable
              onPress={toggleHideBalances}
              hitSlop={8}
              accessibilityLabel="Bakiyeleri gizle veya göster"
              style={[
                styles.eyeBtn,
                { backgroundColor: c.surfaceElevated },
              ]}
            >
              <MaterialCommunityIcons
                name={hideBalances ? 'eye-off-outline' : 'eye-outline'}
                size={15}
                color={hideBalances ? c.savings : c.textSecondary}
              />
            </Pressable>

            <Pressable
              onPress={onNavigateWallets}
              style={[
                styles.walletCountPill,
                { backgroundColor: c.surfaceElevated },
              ]}
            >
              <Text
                style={[
                  styles.walletCountText,
                  { color: c.textSecondary },
                  TABULAR_STYLE,
                ]}
              >
                {wallets.length} Cüzdan
              </Text>
              <MaterialCommunityIcons
                name="chevron-right"
                size={14}
                color={c.textMuted}
              />
            </Pressable>
          </View>
        </View>

        <MoneyText
          kurus={totalNetWorthKurus}
          weight="extraBold"
          style={[
            styles.heroAmount,
            { color: totalNetWorthKurus < 0 ? c.expense : c.textPrimary },
          ]}
        />

        <View
          style={[
            styles.distributionTrack,
            { backgroundColor: c.surfaceElevated },
          ]}
        >
          {allocationSegments.length > 0 ? (
            allocationSegments.map((seg) => (
              <View
                key={seg.id}
                style={[
                  styles.distributionSegment,
                  {
                    flex: Math.max(seg.flex, 0.03),
                    backgroundColor: seg.color,
                  },
                ]}
              />
            ))
          ) : (
            <View
              style={[
                styles.distributionSegment,
                { flex: 1, backgroundColor: c.border },
              ]}
            />
          )}
        </View>

        <View style={styles.walletGrid}>
          {wallets.map((wallet) => {
            const palette = getWalletColors(theme, wallet.color_key);
            return (
              <Pressable
                key={wallet.id}
                onPress={onNavigateWallets}
                style={({ pressed }) => [
                  styles.walletMiniCard,
                  {
                    backgroundColor: c.surfaceSoft,
                    borderColor: c.borderSubtle,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <View style={styles.walletMiniTop}>
                  <View
                    style={[
                      styles.walletMiniIcon,
                      { backgroundColor: palette.soft },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={wallet.icon}
                      size={15}
                      color={palette.color}
                    />
                  </View>
                  <Text
                    numberOfLines={1}
                    style={[styles.walletMiniName, { color: c.textSecondary }]}
                  >
                    {wallet.name}
                  </Text>
                </View>

                <MoneyText
                  kurus={wallet.balance_kurus}
                  weight="bold"
                  style={[
                    styles.walletMiniAmount,
                    {
                      color:
                        wallet.balance_kurus < 0 ? c.expense : c.textPrimary,
                    },
                  ]}
                />
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Monthly Cash Flow Summary */}
      <View
        style={[
          styles.monthlyCard,
          { backgroundColor: c.surface, borderColor: c.border },
        ]}
      >
        <View style={styles.monthlyCol}>
          <Text style={[styles.monthlyLabel, { color: c.textSecondary }]}>
            Bu Ay Gelir
          </Text>
          <MoneyText
            kurus={monthlyStats.incomeKurus}
            weight="bold"
            style={[styles.monthlyValue, { color: c.income }]}
          />
        </View>

        <View
          style={[styles.monthlyDivider, { backgroundColor: c.borderSubtle }]}
        />

        <View style={styles.monthlyCol}>
          <Text style={[styles.monthlyLabel, { color: c.textSecondary }]}>
            Bu Ay Gider
          </Text>
          <MoneyText
            kurus={monthlyStats.expenseKurus}
            weight="bold"
            style={[styles.monthlyValue, { color: c.expense }]}
          />
        </View>

        <View
          style={[styles.monthlyDivider, { backgroundColor: c.borderSubtle }]}
        />

        <View style={styles.monthlyCol}>
          <Text style={[styles.monthlyLabel, { color: c.textSecondary }]}>
            Aylık Net
          </Text>
          <MoneyText
            kurus={monthlyNetKurus}
            weight="bold"
            showSign={monthlyNetKurus !== 0}
            style={[
              styles.monthlyValue,
              {
                color:
                  monthlyNetKurus > 0
                    ? c.safe
                    : monthlyNetKurus < 0
                    ? c.expense
                    : c.textPrimary,
              },
            ]}
          />
        </View>
      </View>

      {/* Natural-Language Turkish Quick Entry */}
      <View
        style={[
          styles.nlpCard,
          { backgroundColor: c.surface, borderColor: c.border },
        ]}
      >
        <View style={styles.nlpHeader}>
          <View style={styles.nlpTitleRow}>
            <MaterialCommunityIcons
              name="text-recognition"
              size={16}
              color={c.primary}
            />
            <Text style={[styles.nlpTitle, { color: c.textPrimary }]}>
              Türkçe Hızlı Ekle
            </Text>
          </View>
          <Pressable
            onPress={onOpenSim}
            style={[
              styles.simMiniBtn,
              { backgroundColor: c.savingsSoft },
            ]}
          >
            <MaterialCommunityIcons
              name="calculator-variant-outline"
              size={13}
              color={c.savings}
            />
            <Text style={[styles.simMiniText, { color: c.savings }]}>
              Alabilir miyim?
            </Text>
          </Pressable>
        </View>

        <View
          style={[
            styles.nlpInputWrap,
            {
              backgroundColor: c.surfaceElevated,
              borderColor: parsedDraft?.valid ? c.primary : c.borderSubtle,
            },
          ]}
        >
          <TextInput
            value={quickInput}
            onChangeText={setQuickInput}
            placeholder="Örn: Yemek kartından 240 öğle yemeği dün"
            placeholderTextColor={c.textMuted}
            returnKeyType="done"
            onSubmitEditing={handleSaveParsed}
            style={[styles.nlpInput, { color: c.textPrimary }]}
          />
          {quickInput ? (
            <Pressable onPress={() => setQuickInput('')} hitSlop={8}>
              <MaterialCommunityIcons
                name="close-circle"
                size={18}
                color={c.textMuted}
              />
            </Pressable>
          ) : null}
        </View>

        {parsedDraft ? (
          <View style={styles.nlpPreview}>
            {parsedDraft.valid ? (
              <>
                <View style={styles.nlpChipRow}>
                  <View
                    style={[
                      styles.nlpBadge,
                      {
                        backgroundColor:
                          parsedDraft.type === 'income'
                            ? c.incomeSoft
                            : parsedDraft.type === 'transfer'
                            ? c.transferSoft
                            : c.expenseSoft,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.nlpBadgeText,
                        {
                          color:
                            parsedDraft.type === 'income'
                              ? c.income
                              : parsedDraft.type === 'transfer'
                              ? c.transfer
                              : c.expense,
                        },
                      ]}
                    >
                      {parsedDraft.type === 'income'
                        ? 'Gelir'
                        : parsedDraft.type === 'transfer'
                        ? 'Virman'
                        : 'Gider'}
                    </Text>
                  </View>

                  <MoneyText
                    kurus={parsedDraft.amountKurus}
                    weight="extraBold"
                    style={[styles.nlpAmount, { color: c.textPrimary }]}
                  />

                  <Text
                    numberOfLines={1}
                    style={[styles.nlpMeta, { color: c.textSecondary }]}
                  >
                    {parsedDraft.cardName
                      ? `${parsedDraft.cardName}${
                          parsedDraft.installmentCount > 1
                            ? ` (${parsedDraft.installmentCount} taksit)`
                            : ''
                        }`
                      : parsedDraft.type === 'transfer'
                      ? `${parsedDraft.walletName} → ${parsedDraft.targetWalletName}`
                      : parsedDraft.walletName}{' '}
                    · {parsedDraft.dateLabel} ·{' '}
                    {getCategoryMeta(parsedDraft.categoryKey).label}
                  </Text>
                </View>

                <View style={styles.nlpActionRow}>
                  <Text
                    numberOfLines={1}
                    style={[styles.nlpTitlePreview, { color: c.textMuted }]}
                  >
                    Başlık: {parsedDraft.title}
                  </Text>
                  <View style={styles.nlpBtns}>
                    {!parsedDraft.cardId ? (
                      <Pressable
                        onPress={handleEditParsed}
                        style={[
                          styles.nlpEditBtn,
                          { backgroundColor: c.surfaceElevated },
                        ]}
                      >
                        <Text
                          style={[
                            styles.nlpBtnText,
                            { color: c.textSecondary },
                          ]}
                        >
                          Düzenle
                        </Text>
                      </Pressable>
                    ) : null}
                    <Pressable
                      onPress={handleSaveParsed}
                      disabled={quickSaving}
                      style={[
                        styles.nlpSaveBtn,
                        { backgroundColor: c.primary },
                      ]}
                    >
                      <Text
                        style={[styles.nlpBtnText, { color: c.textOnAccent }]}
                      >
                        {quickSaving ? '...' : 'Kaydet'}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </>
            ) : (
              <Text style={[styles.nlpHint, { color: c.textMuted }]}>
                Tutar ve işlem açıklaması algılanınca tek dokunuşla
                kaydedebilirsiniz (ör. &ldquo;Bankadan nakite 1000 virman&rdquo;).
              </Text>
            )}
          </View>
        ) : null}
      </View>

      {/* Quick Preset Buttons */}
      <View style={styles.quickButtonsHeader}>
        <Text style={[styles.quickButtonsTitle, { color: c.textSecondary }]}>
          Hızlı Butonlar
        </Text>
        <Pressable onPress={onOpenSettings} hitSlop={6}>
          <Text style={[styles.quickButtonsEdit, { color: c.primary }]}>
            Düzenle
          </Text>
        </Pressable>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.quickButtonsRow}
      >
        {quickButtons.map((btn) => (
          <Pressable
            key={btn.id}
            onPress={() => handlePressQuickButton(btn)}
            style={({ pressed }) => [
              styles.qbPill,
              {
                backgroundColor: c.surface,
                borderColor: c.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <MaterialCommunityIcons
              name={btn.icon || 'flash-outline'}
              size={16}
              color={
                btn.type === 'transfer'
                  ? c.transfer
                  : btn.type === 'income'
                  ? c.income
                  : c.mealCard
              }
            />
            <Text style={[styles.qbPillLabel, { color: c.textPrimary }]}>
              {btn.label}
            </Text>
            {btn.amount_kurus > 0 ? (
              <Text
                style={[
                  styles.qbPillAmount,
                  { color: c.textMuted },
                  TABULAR_STYLE,
                ]}
              >
                {formatTRY(btn.amount_kurus, { showDecimals: false })}
              </Text>
            ) : null}
          </Pressable>
        ))}
      </ScrollView>

      {/* Quick Action Pills */}
      <View style={styles.quickRow}>
        <Pressable
          onPress={() => onOpenAddModal('expense')}
          style={({ pressed }) => [
            styles.quickBtn,
            {
              backgroundColor: c.expenseSoft,
              borderColor: c.expense,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <MaterialCommunityIcons
            name="arrow-up-circle-outline"
            size={18}
            color={c.expense}
          />
          <Text style={[styles.quickBtnText, { color: c.expense }]}>
            Gider Ekle
          </Text>
        </Pressable>

        <Pressable
          onPress={() => onOpenAddModal('income')}
          style={({ pressed }) => [
            styles.quickBtn,
            {
              backgroundColor: c.incomeSoft,
              borderColor: c.income,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <MaterialCommunityIcons
            name="arrow-down-circle-outline"
            size={18}
            color={c.income}
          />
          <Text style={[styles.quickBtnText, { color: c.income }]}>
            Gelir Ekle
          </Text>
        </Pressable>

        <Pressable
          onPress={() => onOpenAddModal('transfer')}
          style={({ pressed }) => [
            styles.quickBtn,
            {
              backgroundColor: c.transferSoft,
              borderColor: c.transfer,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <MaterialCommunityIcons
            name="swap-horizontal"
            size={18}
            color={c.transfer}
          />
          <Text style={[styles.quickBtnText, { color: c.transfer }]}>
            Virman
          </Text>
        </Pressable>
      </View>

      {/* Ledger Section Header & Filters */}
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: c.textPrimary }]}>
          Son Hareketler
        </Text>
        <Text
          style={[styles.sectionCount, { color: c.textMuted }, TABULAR_STYLE]}
        >
          {filterCounts[activeFilter]} kayıt
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {FILTER_OPTIONS.map((opt) => {
          const selected = activeFilter === opt.key;
          return (
            <Pressable
              key={opt.key}
              onPress={() => setActiveFilter(opt.key)}
              style={[
                styles.filterPill,
                {
                  backgroundColor: selected ? c.surfaceElevated : c.surface,
                  borderColor: selected ? c.primary : c.borderSubtle,
                },
              ]}
            >
              <Text
                style={[
                  styles.filterText,
                  { color: selected ? c.textPrimary : c.textSecondary },
                ]}
              >
                {opt.label}
              </Text>
              <Text
                style={[
                  styles.filterCount,
                  { color: selected ? c.primary : c.textMuted },
                  TABULAR_STYLE,
                ]}
              >
                {filterCounts[opt.key]}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Grouped Transactions */}
      {groupedTransactions.length === 0 ? (
        <View
          style={[
            styles.emptyCard,
            { backgroundColor: c.surface, borderColor: c.border },
          ]}
        >
          <View
            style={[
              styles.emptyIconWrap,
              { backgroundColor: c.surfaceElevated },
            ]}
          >
            <MaterialCommunityIcons
              name="book-open-page-variant-outline"
              size={28}
              color={c.primary}
            />
          </View>
          <Text style={[styles.emptyTitle, { color: c.textPrimary }]}>
            Defteriniz hazır
          </Text>
          <Text style={[styles.emptyDesc, { color: c.textSecondary }]}>
            Başlangıç bakiyelerinizi Cüzdanlar ekranından girebilir veya yukarıdaki
            Türkçe hızlı ekleme alanından ilk kaydınızı yazabilirsiniz.
          </Text>
          <View style={styles.emptyActions}>
            <Pressable
              onPress={onNavigateWallets}
              style={[
                styles.emptySecondaryBtn,
                { backgroundColor: c.surfaceElevated, borderColor: c.border },
              ]}
            >
              <Text style={[styles.emptyBtnText, { color: c.textPrimary }]}>
                Bakiyeleri Gir
              </Text>
            </Pressable>
            <Pressable
              onPress={() => onOpenAddModal('expense')}
              style={[styles.emptyPrimaryBtn, { backgroundColor: c.primary }]}
            >
              <Text style={[styles.emptyBtnText, { color: c.textOnAccent }]}>
                İşlem Ekle
              </Text>
            </Pressable>
          </View>
        </View>
      ) : (
        groupedTransactions.map((group) => (
          <View key={group.dayKey} style={styles.dayGroup}>
            <View style={styles.dayHeader}>
              <Text style={[styles.dayLabel, { color: c.textSecondary }]}>
                {group.label}
              </Text>
              {group.netKurus !== 0 ? (
                <MoneyText
                  kurus={group.netKurus}
                  weight="semiBold"
                  showSign
                  style={[
                    styles.dayNet,
                    { color: group.netKurus > 0 ? c.income : c.expense },
                  ]}
                />
              ) : null}
            </View>

            {group.items.map((item) => (
              <TransactionRow
                key={item.id}
                transaction={item}
                onDelete={removeTransaction}
              />
            ))}
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: 112,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.lg,
  },
  appTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 21,
    letterSpacing: -0.4,
  },
  monthSubtitle: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
  },
  heroHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  heroLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroLabel: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
  },
  heroRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  eyeBtn: {
    width: 28,
    height: 26,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  walletCountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    gap: 2,
  },
  walletCountText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
  },
  heroAmount: {
    fontSize: 32,
    letterSpacing: -0.8,
    marginBottom: SPACING.md,
  },
  distributionTrack: {
    flexDirection: 'row',
    height: 7,
    borderRadius: RADII.pill,
    overflow: 'hidden',
    gap: 2,
    marginBottom: SPACING.lg,
  },
  distributionSegment: {
    height: '100%',
    borderRadius: RADII.pill,
  },
  walletGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  walletMiniCard: {
    width: '48.6%',
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  walletMiniTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  walletMiniIcon: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  walletMiniName: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    flex: 1,
  },
  walletMiniAmount: {
    fontSize: 15,
  },
  monthlyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADII.lg,
    borderWidth: 1,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.sm,
    marginBottom: SPACING.md,
  },
  monthlyCol: {
    flex: 1,
    alignItems: 'center',
  },
  monthlyDivider: {
    width: 1,
    height: 28,
  },
  monthlyLabel: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    marginBottom: 4,
  },
  monthlyValue: {
    fontSize: 14,
  },
  nlpCard: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  nlpHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  nlpTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  nlpTitle: {
    fontFamily: FONTS.bold,
    fontSize: 13,
  },
  simMiniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    gap: 4,
  },
  simMiniText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
  },
  nlpInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    height: 42,
    gap: 8,
  },
  nlpInput: {
    flex: 1,
    fontFamily: FONTS.regular,
    fontSize: 13,
    paddingVertical: 0,
  },
  nlpPreview: {
    marginTop: SPACING.sm,
    gap: 8,
  },
  nlpChipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  nlpBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.sm,
  },
  nlpBadgeText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
  },
  nlpAmount: {
    fontSize: 14,
  },
  nlpMeta: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    flexShrink: 1,
  },
  nlpActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  nlpTitlePreview: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    flex: 1,
  },
  nlpBtns: {
    flexDirection: 'row',
    gap: 6,
  },
  nlpEditBtn: {
    paddingHorizontal: 11,
    height: 30,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nlpSaveBtn: {
    paddingHorizontal: 13,
    height: 30,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nlpBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
  },
  nlpHint: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    lineHeight: 16,
  },
  quickButtonsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  quickButtonsTitle: {
    fontFamily: FONTS.bold,
    fontSize: 12,
  },
  quickButtonsEdit: {
    fontFamily: FONTS.bold,
    fontSize: 12,
  },
  quickButtonsRow: {
    gap: SPACING.sm,
    paddingBottom: SPACING.md,
  },
  qbPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
    gap: 6,
  },
  qbPillLabel: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
  },
  qbPillAmount: {
    fontFamily: FONTS.medium,
    fontSize: 11,
  },
  quickRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginBottom: SPACING.xl,
  },
  quickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 44,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: 6,
  },
  quickBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  sectionTitle: {
    fontFamily: FONTS.bold,
    fontSize: 16,
  },
  sectionCount: {
    fontFamily: FONTS.medium,
    fontSize: 12,
  },
  filterRow: {
    gap: SPACING.sm,
    paddingBottom: SPACING.md,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    borderWidth: 1,
    gap: 6,
  },
  filterText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
  },
  filterCount: {
    fontFamily: FONTS.bold,
    fontSize: 11,
  },
  emptyCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: SPACING.xl,
    alignItems: 'center',
    marginTop: SPACING.xs,
  },
  emptyIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  emptyTitle: {
    fontFamily: FONTS.bold,
    fontSize: 16,
    marginBottom: 6,
  },
  emptyDesc: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: SPACING.lg,
  },
  emptyActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  emptySecondaryBtn: {
    paddingHorizontal: 16,
    height: 42,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyPrimaryBtn: {
    paddingHorizontal: 18,
    height: 42,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
  },
  dayGroup: {
    marginBottom: SPACING.md,
  },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    paddingHorizontal: 2,
  },
  dayLabel: {
    fontFamily: FONTS.bold,
    fontSize: 12,
  },
  dayNet: {
    fontSize: 12,
  },
});
