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
import {
  BILL_TYPES,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  getBillTypeMeta,
} from '../constants/categories';
import {
  formatInputFromKurus,
  parseAmountToKurus,
  sanitizeMoneyInput,
} from '../utils/format';
import MoneyText from '../components/MoneyText';

const MODE_OPTIONS = [
  { key: 'expense', label: 'Gider', icon: 'arrow-up-circle-outline' },
  { key: 'income', label: 'Gelir', icon: 'arrow-down-circle-outline' },
  { key: 'transfer', label: 'Virman', icon: 'swap-horizontal' },
];

const QUICK_ADD_TL = [50, 100, 250, 500, 1000];

const DATE_OFFSETS = [
  { offset: 0, label: 'Bugün' },
  { offset: 1, label: 'Dün' },
  { offset: 2, label: '2 Gün Önce' },
];

export default function AddModal({
  visible,
  initialType = 'expense',
  initialWalletId = null,
  initialDraft = null,
  onClose,
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const {
    wallets,
    creditCards,
    cardSummaryMap,
    createIncomeOrExpense,
    createTransfer,
    createCardPurchase,
  } = useFinance();

  const [mode, setMode] = useState('expense');
  const [amountText, setAmountText] = useState('');
  const [selectedWalletId, setSelectedWalletId] = useState(null);
  const [targetWalletId, setTargetWalletId] = useState(null);
  const [categoryKey, setCategoryKey] = useState('market');
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [dateOffset, setDateOffset] = useState(0);
  const [customDateIso, setCustomDateIso] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Two-step guided flow when expense category === 'faturalar'
  const [billPaymentChosen, setBillPaymentChosen] = useState(false);
  const [selectedBillCardId, setSelectedBillCardId] = useState(null);
  const [selectedBillType, setSelectedBillType] = useState(null);

  useEffect(() => {
    if (!visible) return;
    if (initialDraft) {
      const draftMode =
        initialDraft.type === 'income' || initialDraft.type === 'transfer'
          ? initialDraft.type
          : 'expense';
      setMode(draftMode);
      setAmountText(
        initialDraft.amountKurus > 0
          ? formatInputFromKurus(initialDraft.amountKurus)
          : ''
      );
      setTitle(initialDraft.title || '');
      setNote('');
      setDateOffset(0);
      setCustomDateIso(initialDraft.dateIso || null);
      setSubmitting(false);

      const nextCat =
        initialDraft.categoryKey ||
        (draftMode === 'income'
          ? INCOME_CATEGORIES[0].key
          : EXPENSE_CATEGORIES[0].key);
      if (draftMode !== 'transfer') {
        setCategoryKey(nextCat);
      }

      if (draftMode === 'expense' && nextCat === 'faturalar') {
        setBillPaymentChosen(Boolean(initialDraft.walletId || initialDraft.cardId));
        setSelectedBillCardId(initialDraft.cardId || null);
        setSelectedBillType(initialDraft.billType || null);
      } else {
        setBillPaymentChosen(false);
        setSelectedBillCardId(null);
        setSelectedBillType(null);
      }

      if (wallets.length > 0) {
        const preferred =
          wallets.find((w) => w.id === initialDraft.walletId) || wallets[0];
        setSelectedWalletId(preferred.id);

        const targetPreferred =
          wallets.find(
            (w) =>
              w.id === initialDraft.targetWalletId && w.id !== preferred.id
          ) ||
          wallets.find((w) => w.id !== preferred.id) ||
          wallets[0];
        setTargetWalletId(targetPreferred.id);
      }
      return;
    }

    const nextMode =
      initialType === 'income' || initialType === 'transfer'
        ? initialType
        : 'expense';
    setMode(nextMode);
    setAmountText('');
    setTitle('');
    setNote('');
    setDateOffset(0);
    setCustomDateIso(null);
    setSubmitting(false);
    setBillPaymentChosen(false);
    setSelectedBillCardId(null);
    setSelectedBillType(null);

    if (nextMode === 'income') {
      setCategoryKey(INCOME_CATEGORIES[0].key);
    } else {
      setCategoryKey(EXPENSE_CATEGORIES[0].key);
    }

    if (wallets.length > 0) {
      const preferred =
        wallets.find((w) => w.id === initialWalletId) || wallets[0];
      setSelectedWalletId(preferred.id);

      const fallbackTarget =
        wallets.find((w) => w.id !== preferred.id) || wallets[0];
      setTargetWalletId(fallbackTarget.id);
    }
  }, [visible, initialType, initialWalletId, initialDraft, wallets]);

  const handleModeChange = (nextMode) => {
    setMode(nextMode);
    setBillPaymentChosen(false);
    setSelectedBillCardId(null);
    setSelectedBillType(null);
    if (nextMode === 'income') {
      setCategoryKey(INCOME_CATEGORIES[0].key);
    } else if (nextMode === 'expense') {
      setCategoryKey(EXPENSE_CATEGORIES[0].key);
    }
  };

  const handleSelectCategory = (nextCatKey) => {
    setCategoryKey(nextCatKey);
    if (mode === 'expense' && nextCatKey === 'faturalar') {
      setBillPaymentChosen(false);
      setSelectedBillCardId(null);
      setSelectedBillType(null);
    } else {
      setBillPaymentChosen(false);
      setSelectedBillCardId(null);
      setSelectedBillType(null);
    }
  };

  const handleSelectBillWallet = (walletId) => {
    setSelectedWalletId(walletId);
    setSelectedBillCardId(null);
    setBillPaymentChosen(true);
  };

  const handleSelectBillCard = (cardId) => {
    setSelectedBillCardId(cardId);
    setBillPaymentChosen(true);
  };

  const handleSelectBillType = (billItem) => {
    setSelectedBillType(billItem.key);
    if (!title.trim() || BILL_TYPES.some((b) => title === `${b.label} Faturası`)) {
      setTitle(`${billItem.label} Faturası`);
    }
  };

  const isBillFlow = mode === 'expense' && categoryKey === 'faturalar';

  const amountKurus = useMemo(
    () => parseAmountToKurus(amountText, { allowNegative: false }),
    [amountText]
  );

  const activeAccent =
    mode === 'income'
      ? c.income
      : mode === 'transfer'
      ? c.transfer
      : c.expense;

  const categories =
    mode === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const sourceWallet = useMemo(
    () => wallets.find((w) => w.id === selectedWalletId) || wallets[0],
    [wallets, selectedWalletId]
  );

  const targetWallet = useMemo(
    () => wallets.find((w) => w.id === targetWalletId) || wallets[1] || wallets[0],
    [wallets, targetWalletId]
  );

  const handleSelectSourceWallet = (walletId) => {
    if (mode === 'transfer' && walletId === targetWalletId) {
      setTargetWalletId(selectedWalletId);
    }
    setSelectedWalletId(walletId);
  };

  const handleSelectTargetWallet = (walletId) => {
    if (walletId === selectedWalletId) {
      setSelectedWalletId(targetWalletId);
    }
    setTargetWalletId(walletId);
  };

  const handleSwapWallets = () => {
    if (!sourceWallet || !targetWallet) return;
    setSelectedWalletId(targetWallet.id);
    setTargetWalletId(sourceWallet.id);
  };

  const handleQuickAddAmount = (deltaTL) => {
    const current = amountKurus || 0;
    const updated = current + deltaTL * 100;
    setAmountText(formatInputFromKurus(updated));
  };

  const buildTransactionIso = () => {
    if (customDateIso && dateOffset === 0) {
      return customDateIso;
    }
    const d = new Date();
    if (dateOffset > 0) {
      d.setDate(d.getDate() - dateOffset);
    }
    return d.toISOString();
  };

  const billReady =
    !isBillFlow || (billPaymentChosen && Boolean(selectedBillType));

  const handleSubmit = async () => {
    if (!amountKurus || amountKurus <= 0) {
      Alert.alert('Tutar Gerekli', 'Lütfen sıfırdan büyük bir tutar giriniz.');
      return;
    }

    if (isBillFlow) {
      if (!billPaymentChosen) {
        Alert.alert(
          'Ödeme Yöntemi Seçin',
          'Faturayı hangi cüzdan veya kart ile ödediğinizi seçiniz.'
        );
        return;
      }
      if (!selectedBillType) {
        Alert.alert(
          'Fatura Türü Seçin',
          'Lütfen Su, Elektrik, Doğalgaz, Telefon veya İnternet seçeneklerinden birini seçiniz.'
        );
        return;
      }
    }

    if (!selectedBillCardId && !sourceWallet) {
      Alert.alert('Cüzdan Seçin', 'Lütfen bir cüzdan seçiniz.');
      return;
    }

    setSubmitting(true);
    try {
      const txDate = buildTransactionIso();

      if (mode === 'transfer') {
        if (!targetWallet || sourceWallet.id === targetWallet.id) {
          Alert.alert(
            'Geçersiz Virman',
            'Kaynak ve hedef cüzdan farklı olmalıdır.'
          );
          setSubmitting(false);
          return;
        }
        await createTransfer({
          sourceWalletId: sourceWallet.id,
          targetWalletId: targetWallet.id,
          amountKurus,
          title,
          note,
          transactionDate: txDate,
        });
      } else if (isBillFlow && selectedBillCardId) {
        const billMeta = getBillTypeMeta(selectedBillType);
        await createCardPurchase({
          cardId: selectedBillCardId,
          title:
            title.trim() ||
            (billMeta ? `${billMeta.label} Faturası` : 'Fatura'),
          categoryKey: 'faturalar',
          billType: selectedBillType,
          totalAmountKurus: amountKurus,
          installmentCount: 1,
          purchaseDate: txDate,
          note,
        });
      } else {
        const selectedCat = categories.find((cat) => cat.key === categoryKey);
        const billMeta = isBillFlow ? getBillTypeMeta(selectedBillType) : null;
        await createIncomeOrExpense({
          type: mode,
          walletId: sourceWallet.id,
          amountKurus,
          categoryKey,
          billType: isBillFlow ? selectedBillType : '',
          title:
            title.trim() ||
            (billMeta ? `${billMeta.label} Faturası` : selectedCat?.label || ''),
          note,
          transactionDate: txDate,
        });
      }
      onClose();
    } catch (error) {
      Alert.alert('Kaydedilemedi', error.message || 'Bir hata oluştu.');
    } finally {
      setSubmitting(false);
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
          {/* Modal Header */}
          <View
            style={[
              styles.header,
              { borderBottomColor: c.borderSubtle },
            ]}
          >
            <Text style={[styles.headerTitle, { color: c.textPrimary }]}>
              Yeni Kayıt
            </Text>
            <Pressable
              onPress={onClose}
              hitSlop={10}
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
            {/* Mode Switcher */}
            <View
              style={[
                styles.segmentWrap,
                {
                  backgroundColor: c.surface,
                  borderColor: c.border,
                },
              ]}
            >
              {MODE_OPTIONS.map((opt) => {
                const active = mode === opt.key;
                const optColor =
                  opt.key === 'income'
                    ? c.income
                    : opt.key === 'transfer'
                    ? c.transfer
                    : c.expense;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => handleModeChange(opt.key)}
                    style={[
                      styles.segmentBtn,
                      active && { backgroundColor: optColor },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={opt.icon}
                      size={16}
                      color={active ? c.textOnAccent : c.textSecondary}
                    />
                    <Text
                      style={[
                        styles.segmentText,
                        { color: active ? c.textOnAccent : c.textSecondary },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Amount Hero Box */}
            <View
              style={[
                styles.amountCard,
                {
                  backgroundColor: c.surface,
                  borderColor: amountKurus > 0 ? activeAccent : c.border,
                },
              ]}
            >
              <Text style={[styles.amountPrompt, { color: c.textSecondary }]}>
                Tutar
              </Text>
              <View style={styles.amountInputRow}>
                <Text style={[styles.currencyPrefix, { color: activeAccent }]}>
                  ₺
                </Text>
                <TextInput
                  value={amountText}
                  onChangeText={(txt) =>
                    setAmountText(sanitizeMoneyInput(txt, { allowNegative: false }))
                  }
                  keyboardType="decimal-pad"
                  placeholder="0,00"
                  placeholderTextColor={c.textMuted}
                  autoFocus
                  style={[
                    styles.amountInput,
                    { color: c.textPrimary },
                    TABULAR_STYLE,
                  ]}
                />
                {amountText ? (
                  <Pressable
                    onPress={() => setAmountText('')}
                    hitSlop={8}
                    style={[
                      styles.clearAmountBtn,
                      { backgroundColor: c.surfaceElevated },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="backspace-outline"
                      size={16}
                      color={c.textSecondary}
                    />
                  </Pressable>
                ) : null}
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.quickAddRow}
              >
                {QUICK_ADD_TL.map((val) => (
                  <Pressable
                    key={val}
                    onPress={() => handleQuickAddAmount(val)}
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
                      +{val} ₺
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>

            {/* Category Grid (Income/Expense) */}
            {mode !== 'transfer' ? (
              <View style={styles.section}>
                <Text style={[styles.label, { color: c.textSecondary }]}>
                  Kategori
                </Text>
                <View style={styles.catGrid}>
                  {categories.map((cat) => {
                    const selected = categoryKey === cat.key;
                    return (
                      <Pressable
                        key={cat.key}
                        onPress={() => handleSelectCategory(cat.key)}
                        style={[
                          styles.catChip,
                          {
                            backgroundColor: selected
                              ? mode === 'income'
                                ? c.incomeSoft
                                : c.expenseSoft
                              : c.surface,
                            borderColor: selected ? activeAccent : c.border,
                          },
                        ]}
                      >
                        <MaterialCommunityIcons
                          name={cat.icon}
                          size={18}
                          color={selected ? activeAccent : c.textSecondary}
                        />
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.catText,
                            {
                              color: selected ? c.textPrimary : c.textSecondary,
                            },
                          ]}
                        >
                          {cat.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {/* Guided Two-Step Flow for Faturalar: Step 1 Ödeme Yöntemi -> Step 2 Ne Faturası? */}
            {isBillFlow ? (
              <View
                style={[
                  styles.billFlowCard,
                  { backgroundColor: c.surface, borderColor: c.expense },
                ]}
              >
                <View style={styles.billStepHeader}>
                  <View
                    style={[
                      styles.stepBadge,
                      { backgroundColor: c.expenseSoft },
                    ]}
                  >
                    <Text style={[styles.stepBadgeText, { color: c.expense }]}>
                      1
                    </Text>
                  </View>
                  <Text style={[styles.billStepTitle, { color: c.textPrimary }]}>
                    Ödeme Yöntemi Seçin
                  </Text>
                </View>

                <View style={styles.walletGrid}>
                  {wallets.map((w) => {
                    const selected =
                      billPaymentChosen &&
                      !selectedBillCardId &&
                      sourceWallet?.id === w.id;
                    const palette = getWalletColors(theme, w.color_key);
                    return (
                      <Pressable
                        key={`bill-w-${w.id}`}
                        onPress={() => handleSelectBillWallet(w.id)}
                        style={[
                          styles.walletChoice,
                          {
                            backgroundColor: selected
                              ? palette.soft
                              : c.surfaceElevated,
                            borderColor: selected
                              ? palette.color
                              : c.borderSubtle,
                          },
                        ]}
                      >
                        <View style={styles.walletChoiceTop}>
                          <MaterialCommunityIcons
                            name={w.icon}
                            size={16}
                            color={palette.color}
                          />
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.walletChoiceName,
                              { color: c.textPrimary },
                            ]}
                          >
                            {w.name}
                          </Text>
                        </View>
                        <MoneyText
                          kurus={w.balance_kurus}
                          weight="semiBold"
                          style={[
                            styles.walletChoiceBalance,
                            { color: c.textSecondary },
                          ]}
                        />
                      </Pressable>
                    );
                  })}

                  {creditCards.map((card) => {
                    const selected =
                      billPaymentChosen && selectedBillCardId === card.id;
                    const palette = getWalletColors(theme, card.color_key);
                    const avail =
                      cardSummaryMap[card.id]?.availableLimitKurus ??
                      card.credit_limit_kurus;
                    return (
                      <Pressable
                        key={`bill-c-${card.id}`}
                        onPress={() => handleSelectBillCard(card.id)}
                        style={[
                          styles.walletChoice,
                          {
                            backgroundColor: selected
                              ? palette.soft
                              : c.surfaceElevated,
                            borderColor: selected
                              ? palette.color
                              : c.borderSubtle,
                          },
                        ]}
                      >
                        <View style={styles.walletChoiceTop}>
                          <MaterialCommunityIcons
                            name="credit-card-outline"
                            size={16}
                            color={palette.color}
                          />
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.walletChoiceName,
                              { color: c.textPrimary },
                            ]}
                          >
                            {card.name}
                          </Text>
                        </View>
                        <MoneyText
                          kurus={avail}
                          weight="semiBold"
                          style={[
                            styles.walletChoiceBalance,
                            { color: c.safe },
                          ]}
                        />
                      </Pressable>
                    );
                  })}
                </View>

                {billPaymentChosen ? (
                  <View
                    style={[
                      styles.billStep2Wrap,
                      { borderTopColor: c.borderSubtle },
                    ]}
                  >
                    <View style={styles.billStepHeader}>
                      <View
                        style={[
                          styles.stepBadge,
                          { backgroundColor: c.incomeSoft },
                        ]}
                      >
                        <Text
                          style={[styles.stepBadgeText, { color: c.income }]}
                        >
                          2
                        </Text>
                      </View>
                      <Text
                        style={[styles.billStepTitle, { color: c.textPrimary }]}
                      >
                        Ne Faturası?
                      </Text>
                    </View>

                    <View style={styles.billTypesGrid}>
                      {BILL_TYPES.map((bt) => {
                        const selected = selectedBillType === bt.key;
                        const palette = getWalletColors(theme, bt.colorKey);
                        return (
                          <Pressable
                            key={bt.key}
                            onPress={() => handleSelectBillType(bt)}
                            style={[
                              styles.billTypeChip,
                              {
                                backgroundColor: selected
                                  ? palette.soft
                                  : c.surfaceElevated,
                                borderColor: selected
                                  ? palette.color
                                  : c.borderSubtle,
                              },
                            ]}
                          >
                            <MaterialCommunityIcons
                              name={bt.icon}
                              size={18}
                              color={palette.color}
                            />
                            <Text
                              style={[
                                styles.billTypeLabel,
                                {
                                  color: selected
                                    ? c.textPrimary
                                    : c.textSecondary,
                                },
                              ]}
                            >
                              {bt.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ) : (
                  <Text style={[styles.billHint, { color: c.textMuted }]}>
                    Önce ödeme yöntemini seçin, ardından fatura türü sorulacaktır.
                  </Text>
                )}
              </View>
            ) : null}

            {/* Standard Wallet Selection (Transfers or non-bill Income/Expense) */}
            {mode === 'transfer' ? (
              <View style={styles.section}>
                <View style={styles.transferHeader}>
                  <Text style={[styles.label, { color: c.textSecondary }]}>
                    Kaynak Cüzdan (Çıkış)
                  </Text>
                  <Pressable
                    onPress={handleSwapWallets}
                    style={[
                      styles.swapPill,
                      {
                        backgroundColor: c.transferSoft,
                        borderColor: c.transfer,
                      },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="swap-vertical"
                      size={14}
                      color={c.transfer}
                    />
                    <Text style={[styles.swapText, { color: c.transfer }]}>
                      Yönü Değiştir
                    </Text>
                  </Pressable>
                </View>

                <View style={styles.walletGrid}>
                  {wallets.map((w) => {
                    const selected = sourceWallet?.id === w.id;
                    const palette = getWalletColors(theme, w.color_key);
                    return (
                      <Pressable
                        key={`src-${w.id}`}
                        onPress={() => handleSelectSourceWallet(w.id)}
                        style={[
                          styles.walletChoice,
                          {
                            backgroundColor: selected
                              ? palette.soft
                              : c.surface,
                            borderColor: selected ? palette.color : c.border,
                          },
                        ]}
                      >
                        <View style={styles.walletChoiceTop}>
                          <MaterialCommunityIcons
                            name={w.icon}
                            size={16}
                            color={palette.color}
                          />
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.walletChoiceName,
                              { color: c.textPrimary },
                            ]}
                          >
                            {w.name}
                          </Text>
                        </View>
                        <MoneyText
                          kurus={w.balance_kurus}
                          weight="semiBold"
                          style={[
                            styles.walletChoiceBalance,
                            { color: c.textSecondary },
                          ]}
                        />
                      </Pressable>
                    );
                  })}
                </View>

                <Text
                  style={[
                    styles.label,
                    { color: c.textSecondary, marginTop: SPACING.md },
                  ]}
                >
                  Hedef Cüzdan (Giriş)
                </Text>

                <View style={styles.walletGrid}>
                  {wallets.map((w) => {
                    const selected = targetWallet?.id === w.id;
                    const palette = getWalletColors(theme, w.color_key);
                    return (
                      <Pressable
                        key={`dst-${w.id}`}
                        onPress={() => handleSelectTargetWallet(w.id)}
                        style={[
                          styles.walletChoice,
                          {
                            backgroundColor: selected
                              ? palette.soft
                              : c.surface,
                            borderColor: selected ? palette.color : c.border,
                          },
                        ]}
                      >
                        <View style={styles.walletChoiceTop}>
                          <MaterialCommunityIcons
                            name={w.icon}
                            size={16}
                            color={palette.color}
                          />
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.walletChoiceName,
                              { color: c.textPrimary },
                            ]}
                          >
                            {w.name}
                          </Text>
                        </View>
                        <MoneyText
                          kurus={w.balance_kurus}
                          weight="semiBold"
                          style={[
                            styles.walletChoiceBalance,
                            { color: c.textSecondary },
                          ]}
                        />
                      </Pressable>
                    );
                  })}
                </View>

                {sourceWallet && targetWallet && amountKurus > 0 ? (
                  <View
                    style={[
                      styles.transferPreview,
                      {
                        backgroundColor: c.surfaceElevated,
                        borderColor: c.border,
                      },
                    ]}
                  >
                    <View style={styles.previewRow}>
                      <Text
                        style={[
                          styles.previewLabel,
                          { color: c.textSecondary },
                        ]}
                      >
                        {sourceWallet.name} (Sonrası)
                      </Text>
                      <MoneyText
                        kurus={sourceWallet.balance_kurus - amountKurus}
                        weight="bold"
                        forceShow
                        style={[styles.previewVal, { color: c.expense }]}
                      />
                    </View>
                    <View style={styles.previewRow}>
                      <Text
                        style={[
                          styles.previewLabel,
                          { color: c.textSecondary },
                        ]}
                      >
                        {targetWallet.name} (Sonrası)
                      </Text>
                      <MoneyText
                        kurus={targetWallet.balance_kurus + amountKurus}
                        weight="bold"
                        forceShow
                        style={[styles.previewVal, { color: c.income }]}
                      />
                    </View>
                  </View>
                ) : null}
              </View>
            ) : !isBillFlow ? (
              <View style={styles.section}>
                <Text style={[styles.label, { color: c.textSecondary }]}>
                  Cüzdan
                </Text>
                <View style={styles.walletGrid}>
                  {wallets.map((w) => {
                    const selected = sourceWallet?.id === w.id;
                    const palette = getWalletColors(theme, w.color_key);
                    return (
                      <Pressable
                        key={w.id}
                        onPress={() => setSelectedWalletId(w.id)}
                        style={[
                          styles.walletChoice,
                          {
                            backgroundColor: selected
                              ? palette.soft
                              : c.surface,
                            borderColor: selected ? palette.color : c.border,
                          },
                        ]}
                      >
                        <View style={styles.walletChoiceTop}>
                          <MaterialCommunityIcons
                            name={w.icon}
                            size={16}
                            color={palette.color}
                          />
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.walletChoiceName,
                              { color: c.textPrimary },
                            ]}
                          >
                            {w.name}
                          </Text>
                        </View>
                        <MoneyText
                          kurus={w.balance_kurus}
                          weight="semiBold"
                          style={[
                            styles.walletChoiceBalance,
                            { color: c.textSecondary },
                          ]}
                        />
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {/* Date Quick Selector */}
            <View style={styles.section}>
              <Text style={[styles.label, { color: c.textSecondary }]}>
                Tarih
              </Text>
              <View style={styles.dateRow}>
                {DATE_OFFSETS.map((item) => {
                  const selected = dateOffset === item.offset;
                  return (
                    <Pressable
                      key={item.offset}
                      onPress={() => setDateOffset(item.offset)}
                      style={[
                        styles.datePill,
                        {
                          backgroundColor: selected
                            ? c.surfaceElevated
                            : c.surface,
                          borderColor: selected ? activeAccent : c.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.dateText,
                          {
                            color: selected ? c.textPrimary : c.textSecondary,
                          },
                        ]}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Title & Note */}
            <View style={styles.section}>
              <Text style={[styles.label, { color: c.textSecondary }]}>
                Başlık & Not (İsteğe bağlı)
              </Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder={
                  mode === 'transfer'
                    ? 'Örn. ATM nakit çekim'
                    : mode === 'income'
                    ? 'Örn. Kasım maaşı'
                    : isBillFlow
                    ? 'Örn. Kasım ayı faturası'
                    : 'Örn. Haftalık market alışverişi'
                }
                placeholderTextColor={c.textMuted}
                style={[
                  styles.inputField,
                  {
                    backgroundColor: c.surface,
                    borderColor: c.border,
                    color: c.textPrimary,
                    marginBottom: SPACING.sm,
                  },
                ]}
              />
              <TextInput
                value={note}
                onChangeText={setNote}
                placeholder="Ek not..."
                placeholderTextColor={c.textMuted}
                style={[
                  styles.inputField,
                  {
                    backgroundColor: c.surface,
                    borderColor: c.border,
                    color: c.textPrimary,
                  },
                ]}
              />
            </View>
          </ScrollView>

          {/* Footer Submit */}
          <View
            style={[
              styles.footer,
              {
                backgroundColor: c.bg,
                borderTopColor: c.borderSubtle,
              },
            ]}
          >
            <Pressable
              onPress={handleSubmit}
              disabled={submitting || !amountKurus || amountKurus <= 0 || !billReady}
              style={[
                styles.submitBtn,
                {
                  backgroundColor:
                    !amountKurus || amountKurus <= 0 || !billReady
                      ? c.border
                      : activeAccent,
                  opacity: submitting ? 0.65 : 1,
                },
              ]}
            >
              <MaterialCommunityIcons
                name="check-bold"
                size={18}
                color={c.textOnAccent}
              />
              <Text style={[styles.submitText, { color: c.textOnAccent }]}>
                {submitting
                  ? 'Kaydediliyor...'
                  : mode === 'transfer'
                  ? 'Virmanı Kaydet'
                  : mode === 'income'
                  ? 'Geliri Kaydet'
                  : isBillFlow
                  ? 'Faturayı Kaydet'
                  : 'Gideri Kaydet'}
              </Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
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
  segmentWrap: {
    flexDirection: 'row',
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 4,
    marginBottom: SPACING.lg,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 40,
    borderRadius: RADII.md,
    gap: 6,
  },
  segmentText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
  },
  amountCard: {
    borderRadius: RADII.xl,
    borderWidth: 1.5,
    padding: SPACING.lg,
    marginBottom: SPACING.lg,
  },
  amountPrompt: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    marginBottom: 4,
  },
  amountInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  currencyPrefix: {
    fontFamily: FONTS.extraBold,
    fontSize: 30,
    marginRight: 8,
  },
  amountInput: {
    flex: 1,
    fontFamily: FONTS.extraBold,
    fontSize: 34,
    paddingVertical: 2,
  },
  clearAmountBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickAddRow: {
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
  section: {
    marginBottom: SPACING.lg,
  },
  label: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    marginBottom: SPACING.sm,
  },
  transferHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  swapPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    borderWidth: 1,
    gap: 4,
  },
  swapText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
  },
  walletGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  walletChoice: {
    width: '48.6%',
    borderRadius: RADII.md,
    borderWidth: 1.5,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  walletChoiceTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  walletChoiceName: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    flex: 1,
  },
  walletChoiceBalance: {
    fontSize: 12,
  },
  transferPreview: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: SPACING.md,
    marginTop: SPACING.md,
    gap: 6,
  },
  previewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  previewLabel: {
    fontFamily: FONTS.medium,
    fontSize: 12,
  },
  previewVal: {
    fontSize: 13,
  },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  catChip: {
    width: '31.5%',
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 5,
  },
  catText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
    textAlign: 'center',
  },
  billFlowCard: {
    borderRadius: RADII.xl,
    borderWidth: 1.5,
    padding: SPACING.lg,
    marginBottom: SPACING.lg,
  },
  billStepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: SPACING.sm,
  },
  stepBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadgeText: {
    fontFamily: FONTS.extraBold,
    fontSize: 12,
  },
  billStepTitle: {
    fontFamily: FONTS.bold,
    fontSize: 14,
  },
  billHint: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    marginTop: SPACING.md,
  },
  billStep2Wrap: {
    marginTop: SPACING.md,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
  },
  billTypesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  billTypeChip: {
    width: '31.3%',
    borderRadius: RADII.md,
    borderWidth: 1.5,
    paddingVertical: 11,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 5,
  },
  billTypeLabel: {
    fontFamily: FONTS.bold,
    fontSize: 12,
  },
  dateRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  datePill: {
    flex: 1,
    height: 38,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
  },
  inputField: {
    height: 46,
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    fontFamily: FONTS.regular,
    fontSize: 14,
  },
  footer: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderTopWidth: 1,
  },
  submitBtn: {
    height: 50,
    borderRadius: RADII.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitText: {
    fontFamily: FONTS.bold,
    fontSize: 15,
  },
});
