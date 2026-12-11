import React, { useMemo, useState } from 'react';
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
import { formatPercent } from '../utils/format';
import MoneyText from '../components/MoneyText';
import TransactionRow from '../components/TransactionRow';
import BalanceAdjustModal from '../components/BalanceAdjustModal';

const isAssetWallet = (w) =>
  Boolean(w?.include_in_net_worth) &&
  w.slug !== 'meal_card' &&
  w.type !== 'meal_card';

export default function WalletsScreen({ onOpenAddModal }) {
  const { theme, animatedColors } = useTheme();
  const c = theme.colors;
  const {
    wallets,
    transactions,
    totalNetWorthKurus,
    sharedNetWorthKurus,
    personalNetWorthKurus,
    positiveAssetsKurus,
    refreshing,
    refreshData,
    removeTransaction,
    toggleWalletScope,
  } = useFinance();

  const [adjustWallet, setAdjustWallet] = useState(null);
  const [expandedWalletId, setExpandedWalletId] = useState(null);

  const walletTransactionsMap = useMemo(() => {
    const map = {};
    for (const w of wallets) {
      map[w.id] = [];
    }
    for (const tx of transactions) {
      if (map[tx.wallet_id]) {
        map[tx.wallet_id].push(tx);
      }
      if (
        tx.type === 'transfer' &&
        tx.target_wallet_id &&
        tx.target_wallet_id !== tx.wallet_id &&
        map[tx.target_wallet_id]
      ) {
        map[tx.target_wallet_id].push(tx);
      }
    }
    return map;
  }, [wallets, transactions]);

  const hasPersonalWallet = wallets.some(
    (w) => isAssetWallet(w) && w.scope === 'personal'
  );
  const assetWalletCount = wallets.filter(isAssetWallet).length;

  return (
    <Animated.View style={[styles.screen, { backgroundColor: animatedColors.bg }]}>
      <ScrollView
        contentContainerStyle={styles.content}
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
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={[styles.title, { color: c.textPrimary }]}>
              Cüzdanlar & Varlıklar
            </Text>
            <Text style={[styles.subtitle, { color: c.textSecondary }]}>
              Bakiye düzeltme, virman ve kapsam yönetimi
            </Text>
          </View>
        </View>

        {/* Summary Card */}
        <Animated.View
          style={[
            styles.summaryCard,
            {
              backgroundColor: animatedColors.surface,
              borderColor: animatedColors.border,
            },
          ]}
        >
          <View style={styles.summaryTopRow}>
            <Text style={[styles.summaryLabel, { color: c.textSecondary }]}>
              Toplam Net Varlık
            </Text>
            <View
              style={[
                styles.totalBadge,
                { backgroundColor: c.incomeSoft },
              ]}
            >
              <Text
                style={[
                  styles.totalBadgeText,
                  { color: c.income },
                  TABULAR_STYLE,
                ]}
              >
                {assetWalletCount} Varlık Hesabı
              </Text>
            </View>
          </View>

          <MoneyText
            kurus={totalNetWorthKurus}
            weight="extraBold"
            style={[
              styles.summaryAmount,
              { color: totalNetWorthKurus < 0 ? c.expense : c.textPrimary },
            ]}
          />

          {hasPersonalWallet ? (
            <View
              style={[
                styles.scopeSplitRow,
                { borderTopColor: c.borderSubtle },
              ]}
            >
              <View style={styles.scopeSplitItem}>
                <Text style={[styles.scopeSplitLabel, { color: c.textMuted }]}>
                  Ortak Varlıklar
                </Text>
                <MoneyText
                  kurus={sharedNetWorthKurus}
                  weight="bold"
                  style={[styles.scopeSplitVal, { color: c.textPrimary }]}
                />
              </View>
              <View style={styles.scopeSplitItem}>
                <Text style={[styles.scopeSplitLabel, { color: c.textMuted }]}>
                  Kişisel Varlıklar
                </Text>
                <MoneyText
                  kurus={personalNetWorthKurus}
                  weight="bold"
                  style={[styles.scopeSplitVal, { color: c.textPrimary }]}
                />
              </View>
            </View>
          ) : null}
        </Animated.View>

        {/* Wallet Cards */}
        {wallets.map((wallet) => {
          const palette = getWalletColors(theme, wallet.color_key);
          const includedInAssets = isAssetWallet(wallet);
          const shareRatio =
            includedInAssets &&
            positiveAssetsKurus > 0 &&
            wallet.balance_kurus > 0
              ? wallet.balance_kurus / positiveAssetsKurus
              : 0;
          const shareText = formatPercent(
            wallet.balance_kurus,
            positiveAssetsKurus
          );
          const walletTxs = walletTransactionsMap[wallet.id] || [];
          const isExpanded = expandedWalletId === wallet.id;

          return (
            <View
              key={wallet.id}
              style={[
                styles.walletCard,
                {
                  backgroundColor: c.surface,
                  borderColor: c.border,
                },
              ]}
            >
              <View
                style={[
                  styles.accentStrip,
                  { backgroundColor: palette.color },
                ]}
              />

              <View style={styles.walletCardBody}>
                <View style={styles.walletHeader}>
                  <View style={styles.walletIdentity}>
                    <View
                      style={[
                        styles.walletIconBox,
                        { backgroundColor: palette.soft },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name={wallet.icon}
                        size={22}
                        color={palette.color}
                      />
                    </View>
                    <View>
                      <Text
                        style={[styles.walletName, { color: c.textPrimary }]}
                      >
                        {wallet.name}
                      </Text>
                      {includedInAssets ? (
                        <Pressable
                          onPress={() => toggleWalletScope(wallet)}
                          hitSlop={6}
                          style={styles.scopeTap}
                        >
                          <View
                            style={[
                              styles.scopeBadge,
                              { backgroundColor: c.surfaceElevated },
                            ]}
                          >
                            <Text
                              style={[
                                styles.scopeBadgeText,
                                { color: c.textSecondary },
                              ]}
                            >
                              {wallet.scope === 'shared' ? 'Ortak' : 'Kişisel'}
                            </Text>
                          </View>
                          <Text
                            style={[
                              styles.shareLabel,
                              { color: c.textMuted },
                              TABULAR_STYLE,
                            ]}
                          >
                            Pay: {shareText}
                          </Text>
                        </Pressable>
                      ) : (
                        <View style={styles.scopeTap}>
                          <View
                            style={[
                              styles.scopeBadge,
                              { backgroundColor: c.surfaceElevated },
                            ]}
                          >
                            <Text
                              style={[
                                styles.scopeBadgeText,
                                { color: c.textSecondary },
                              ]}
                            >
                              Varlık dışı
                            </Text>
                          </View>
                          <Text
                            style={[
                              styles.shareLabel,
                              { color: c.textMuted },
                            ]}
                          >
                            Toplam varlığa dahil değil
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>

                  <View style={styles.walletBalanceCol}>
                    <MoneyText
                      kurus={wallet.balance_kurus}
                      weight="extraBold"
                      style={[
                        styles.walletBalance,
                        {
                          color:
                            wallet.balance_kurus < 0
                              ? c.expense
                              : c.textPrimary,
                        },
                      ]}
                    />
                  </View>
                </View>

                {/* Share Progress Bar */}
                {includedInAssets ? (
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
                          width: `${Math.min(100, Math.round(shareRatio * 100))}%`,
                          backgroundColor: palette.color,
                        },
                      ]}
                    />
                  </View>
                ) : null}

                {/* Action Row */}
                <View style={styles.actionRow}>
                  <Pressable
                    onPress={() => setAdjustWallet(wallet)}
                    style={({ pressed }) => [
                      styles.actionChip,
                      {
                        backgroundColor: c.surfaceElevated,
                        opacity: pressed ? 0.8 : 1,
                      },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="tune-variant"
                      size={15}
                      color={palette.color}
                    />
                    <Text
                      style={[styles.actionChipText, { color: c.textPrimary }]}
                    >
                      Bakiye Düzelt
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => onOpenAddModal('transfer', wallet.id)}
                    style={({ pressed }) => [
                      styles.actionChip,
                      {
                        backgroundColor: c.surfaceElevated,
                        opacity: pressed ? 0.8 : 1,
                      },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="swap-horizontal"
                      size={15}
                      color={c.transfer}
                    />
                    <Text
                      style={[styles.actionChipText, { color: c.textPrimary }]}
                    >
                      Virman Yap
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() =>
                      setExpandedWalletId(isExpanded ? null : wallet.id)
                    }
                    style={({ pressed }) => [
                      styles.actionChip,
                      {
                        backgroundColor: isExpanded
                          ? palette.soft
                          : c.surfaceElevated,
                        opacity: pressed ? 0.8 : 1,
                      },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={isExpanded ? 'chevron-up' : 'history'}
                      size={15}
                      color={isExpanded ? palette.color : c.textSecondary}
                    />
                    <Text
                      style={[
                        styles.actionChipText,
                        { color: isExpanded ? palette.color : c.textPrimary },
                        TABULAR_STYLE,
                      ]}
                    >
                      {walletTxs.length}
                    </Text>
                  </Pressable>
                </View>

                {/* Expanded Recent Transactions for Wallet */}
                {isExpanded ? (
                  <View
                    style={[
                      styles.expandedList,
                      { borderTopColor: c.borderSubtle },
                    ]}
                  >
                    {walletTxs.length === 0 ? (
                      <Text
                        style={[styles.noTxText, { color: c.textMuted }]}
                      >
                        Bu cüzdanda henüz hareket bulunmuyor.
                      </Text>
                    ) : (
                      walletTxs.slice(0, 12).map((tx) => (
                        <TransactionRow
                          key={`${wallet.id}-${tx.id}`}
                          transaction={tx}
                          focusWalletId={wallet.id}
                          onDelete={removeTransaction}
                        />
                      ))
                    )}
                  </View>
                ) : null}
              </View>
            </View>
          );
        })}
      </ScrollView>

      <BalanceAdjustModal
        visible={Boolean(adjustWallet)}
        wallet={adjustWallet}
        onClose={() => setAdjustWallet(null)}
      />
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
    marginBottom: SPACING.lg,
  },
  title: {
    fontFamily: FONTS.extraBold,
    fontSize: 21,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    marginTop: 2,
  },
  summaryCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: SPACING.lg,
    marginBottom: SPACING.lg,
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  summaryLabel: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
  },
  totalBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  totalBadgeText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
  },
  summaryAmount: {
    fontSize: 28,
    letterSpacing: -0.6,
  },
  scopeSplitRow: {
    flexDirection: 'row',
    marginTop: SPACING.md,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    gap: SPACING.lg,
  },
  scopeSplitItem: {
    flex: 1,
  },
  scopeSplitLabel: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    marginBottom: 2,
  },
  scopeSplitVal: {
    fontSize: 15,
  },
  walletCard: {
    flexDirection: 'row',
    borderRadius: RADII.lg,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: SPACING.md,
  },
  accentStrip: {
    width: 5,
  },
  walletCardBody: {
    flex: 1,
    padding: SPACING.lg,
  },
  walletHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  walletIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    flex: 1,
  },
  walletIconBox: {
    width: 44,
    height: 44,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  walletName: {
    fontFamily: FONTS.bold,
    fontSize: 16,
  },
  scopeTap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  scopeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADII.sm,
  },
  scopeBadgeText: {
    fontFamily: FONTS.semiBold,
    fontSize: 10,
  },
  shareLabel: {
    fontFamily: FONTS.medium,
    fontSize: 11,
  },
  walletBalanceCol: {
    alignItems: 'flex-end',
    marginLeft: SPACING.sm,
  },
  walletBalance: {
    fontSize: 18,
  },
  progressTrack: {
    height: 5,
    borderRadius: RADII.pill,
    overflow: 'hidden',
    marginBottom: SPACING.md,
  },
  progressFill: {
    height: '100%',
    borderRadius: RADII.pill,
  },
  actionRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 11,
    height: 36,
    borderRadius: RADII.md,
    gap: 5,
  },
  actionChipText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
  },
  expandedList: {
    marginTop: SPACING.md,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
  },
  noTxText: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    textAlign: 'center',
    paddingVertical: SPACING.sm,
  },
});
