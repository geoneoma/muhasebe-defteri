import React from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { FONTS, RADII, SPACING, TABULAR_STYLE, getWalletColors } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { getCategoryMeta } from '../constants/categories';
import { formatShortTime } from '../utils/format';
import MoneyText from './MoneyText';

export default function TransactionRow({
  transaction,
  onDelete,
  focusWalletId = null,
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const catMeta = getCategoryMeta(transaction.category_key);

  const isTransfer = transaction.type === 'transfer';
  const isAdjustment = transaction.type === 'adjustment';
  const isIncome = transaction.type === 'income';

  let amountKurus = transaction.delta_kurus;
  let amountColor = c.textPrimary;
  let iconBg = c.surfaceElevated;
  let iconColor = c.textSecondary;
  let iconName = catMeta.icon;
  let showSign = true;

  if (isIncome) {
    amountColor = c.income;
    iconBg = c.incomeSoft;
    iconColor = c.income;
  } else if (transaction.type === 'expense') {
    amountColor = c.expense;
    iconBg = c.expenseSoft;
    iconColor = c.expense;
  } else if (isTransfer) {
    iconName = 'swap-horizontal';
    if (focusWalletId && transaction.target_wallet_id === focusWalletId) {
      amountKurus = transaction.amount_kurus;
      amountColor = c.income;
      iconBg = c.incomeSoft;
      iconColor = c.income;
    } else if (focusWalletId && transaction.wallet_id === focusWalletId) {
      amountKurus = -transaction.amount_kurus;
      amountColor = c.expense;
      iconBg = c.expenseSoft;
      iconColor = c.expense;
    } else {
      amountKurus = transaction.amount_kurus;
      amountColor = c.transfer;
      iconBg = c.transferSoft;
      iconColor = c.transfer;
      showSign = false;
    }
  } else if (isAdjustment) {
    iconName = 'tune-variant';
    iconBg = c.adjustmentSoft;
    iconColor = c.adjustment;
    amountColor =
      transaction.delta_kurus > 0
        ? c.income
        : transaction.delta_kurus < 0
        ? c.expense
        : c.textSecondary;
  }

  const walletColors = getWalletColors(theme, transaction.wallet_color_key);

  const subtitleParts = [];
  if (isTransfer && transaction.target_wallet_name) {
    subtitleParts.push(`${transaction.wallet_name} → ${transaction.target_wallet_name}`);
  } else {
    subtitleParts.push(transaction.wallet_name);
  }
  if (transaction.note) {
    subtitleParts.push(transaction.note);
  }
  const timeText = formatShortTime(transaction.transaction_date);

  const confirmDelete = () => {
    const reversalNote = isTransfer
      ? `${transaction.wallet_name} ve ${transaction.target_wallet_name} bakiyeleri işlem öncesine döndürülecek.`
      : `${transaction.wallet_name} bakiyesi işlem öncesine döndürülecek.`;

    Alert.alert(
      'İşlemi Sil',
      `"${transaction.title}" kaydını silmek istiyor musunuz?\n\n${reversalNote}`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: () => onDelete(transaction.id),
        },
      ]
    );
  };

  return (
    <Pressable
      onLongPress={confirmDelete}
      delayLongPress={380}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: c.surface,
          borderColor: c.borderSubtle,
          opacity: pressed ? 0.88 : 1,
        },
      ]}
    >
      <View style={[styles.iconBox, { backgroundColor: iconBg }]}>
        <MaterialCommunityIcons name={iconName} size={20} color={iconColor} />
      </View>

      <View style={styles.body}>
        <View style={styles.titleLine}>
          <Text
            numberOfLines={1}
            style={[styles.title, { color: c.textPrimary }]}
          >
            {transaction.title}
          </Text>
          {timeText ? (
            <Text style={[styles.time, { color: c.textMuted }, TABULAR_STYLE]}>
              {timeText}
            </Text>
          ) : null}
        </View>

        <View style={styles.metaLine}>
          <View
            style={[
              styles.walletDot,
              { backgroundColor: walletColors.color },
            ]}
          />
          <Text
            numberOfLines={1}
            style={[styles.subtitle, { color: c.textSecondary }]}
          >
            {subtitleParts.join(' · ')}
          </Text>
        </View>
      </View>

      <View style={styles.right}>
        <MoneyText
          kurus={amountKurus}
          weight="bold"
          showSign={showSign}
          style={[styles.amount, { color: amountColor }]}
        />
        <Pressable
          onPress={confirmDelete}
          hitSlop={8}
          accessibilityLabel="İşlemi sil"
          style={({ pressed }) => [
            styles.deleteBtn,
            {
              backgroundColor: pressed ? c.expenseSoft : c.surfaceSoft,
            },
          ]}
        >
          <MaterialCommunityIcons
            name="trash-can-outline"
            size={15}
            color={c.textMuted}
          />
        </Pressable>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.md,
    borderWidth: 1,
    marginBottom: SPACING.sm,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  body: {
    flex: 1,
    marginRight: SPACING.sm,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontFamily: FONTS.semiBold,
    fontSize: 14,
    flexShrink: 1,
  },
  time: {
    fontFamily: FONTS.regular,
    fontSize: 11,
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },
  walletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  subtitle: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    flex: 1,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  amount: {
    fontSize: 14,
  },
  deleteBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
