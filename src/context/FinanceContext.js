import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  addIncomeOrExpense,
  addTransfer,
  adjustWalletBalance,
  deleteTransaction,
  getAllSettings,
  getMonthlyStats,
  getRecentTransactions,
  getWallets,
  setSetting,
  updateWalletScope,
} from '../db/financeRepository';
import {
  addCardPurchase,
  addCreditCard,
  addLoan,
  addSubscription,
  deleteCardTransaction,
  deleteCreditCard,
  deleteLoan,
  deleteQuickButton,
  deleteSubscription,
  getCardInstallments,
  getCreditCards,
  getLoans,
  getQuickButtons,
  getSubscriptions,
  payCardInstallment,
  payCardStatement,
  payLoanInstallment,
  paySubscriptionForCurrentMonth,
  resetAllAppData,
  saveQuickButton,
  toggleSubscriptionActive,
} from '../db/stage2Repository';
import { getCardPeriodSummary } from '../utils/billing';
import { playFeedbackSound } from '../utils/sound';
import {
  DEFAULT_NOTIFY_PREFS,
  cancelAllNotifications,
  ensureNotificationSetup,
  parseNotifyPrefs,
} from '../notify';
import {
  RPG_BRIDGE_LAST_SYNC_KEY,
  syncSavingsToRpgBridge,
} from '../services/rpgBridge';

export const FinanceContext = createContext(null);

export function FinanceProvider({ children }) {
  const [wallets, setWallets] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [monthlyStats, setMonthlyStats] = useState({
    incomeKurus: 0,
    expenseKurus: 0,
    transferCount: 0,
    totalCount: 0,
  });
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [hideBalances, setHideBalances] = useState(false);

  // Stage 2 state
  const [creditCards, setCreditCards] = useState([]);
  const [cardInstallments, setCardInstallments] = useState([]);
  const [loans, setLoans] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [quickButtons, setQuickButtons] = useState([]);
  const [monthlyBudgetLimitKurus, setMonthlyBudgetLimitKurus] = useState(2500000);
  const [savingsGoalKurus, setSavingsGoalKurus] = useState(5000000);

  // Stage 3 state
  const [notifyPrefs, setNotifyPrefs] = useState(DEFAULT_NOTIFY_PREFS);
  const [scheduledNotifyCount, setScheduledNotifyCount] = useState(0);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Silent RPG Bridge state
  const [rpgBridgeLastSyncAt, setRpgBridgeLastSyncAt] = useState('');
  const [rpgBridgeSyncing, setRpgBridgeSyncing] = useState(false);
  const hasStartupBridgeSyncedRef = useRef(false);
  const [lastFeedback, setLastFeedback] = useState(null);
  const walletsRef = useRef(wallets);
  walletsRef.current = wallets;
  const cardsRef = useRef(creditCards);
  cardsRef.current = creditCards;
  const mountedRef = useRef(true);

  const emitFeedback = useCallback((info) => {
    setLastFeedback({
      id: Date.now() + Math.random(),
      ...info,
    });
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const savingsWalletIds = useMemo(() => {
    const ids = new Set();
    for (const w of wallets) {
      if (
        String(w.type || '').toLowerCase() === 'savings' ||
        String(w.slug || '').toLowerCase() === 'savings'
      ) {
        ids.add(w.id);
      }
    }
    return ids;
  }, [wallets]);

  const fireSilentRpgSync = useCallback(() => {
    syncSavingsToRpgBridge()
      .then((res) => {
        if (mountedRef.current && res?.ok && res.updatedAt) {
          setRpgBridgeLastSyncAt(res.updatedAt);
        }
      })
      .catch(() => {});
  }, []);

  const syncRpgBridgeNow = useCallback(async () => {
    if (rpgBridgeSyncing) {
      return { ok: false, skipped: true };
    }
    setRpgBridgeSyncing(true);
    try {
      const res = await syncSavingsToRpgBridge();
      if (mountedRef.current && res?.ok && res.updatedAt) {
        setRpgBridgeLastSyncAt(res.updatedAt);
      }
      return res;
    } finally {
      if (mountedRef.current) {
        setRpgBridgeSyncing(false);
      }
    }
  }, [rpgBridgeSyncing]);

  const loadData = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setRefreshing(true);
    }
    try {
      const now = new Date();
      const [
        walletRows,
        txRows,
        stats,
        settingsMap,
        cardRows,
        installmentRows,
        loanRows,
        subRows,
        quickBtnRows,
      ] = await Promise.all([
        getWallets(),
        getRecentTransactions({ limit: 150 }),
        getMonthlyStats(now.getFullYear(), now.getMonth() + 1),
        getAllSettings(),
        getCreditCards(),
        getCardInstallments({ onlyUnpaid: true }),
        getLoans(),
        getSubscriptions(),
        getQuickButtons(),
      ]);

      setWallets(walletRows);
      setTransactions(txRows);
      setMonthlyStats(stats);
      setSoundEnabled(settingsMap.sound_enabled !== '0');
      setHideBalances(settingsMap.hide_balances === '1');
      setMonthlyBudgetLimitKurus(
        parseInt(settingsMap.monthly_budget_limit_kurus || '2500000', 10) || 2500000
      );
      setSavingsGoalKurus(
        parseInt(settingsMap.savings_goal_kurus || '5000000', 10) || 5000000
      );
      setNotifyPrefs(parseNotifyPrefs(settingsMap.notify_prefs));
      setRpgBridgeLastSyncAt(settingsMap[RPG_BRIDGE_LAST_SYNC_KEY] || '');

      setCreditCards(cardRows);
      setCardInstallments(installmentRows);
      setLoans(loanRows);
      setSubscriptions(subRows);
      setQuickButtons(quickBtnRows);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData({ silent: true });
  }, [loadData]);

  // Trigger silent RPG bridge sync once shortly after initial app load
  useEffect(() => {
    if (!loading && !hasStartupBridgeSyncedRef.current) {
      hasStartupBridgeSyncedRef.current = true;
      const timer = setTimeout(() => {
        fireSilentRpgSync();
      }, 1500);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [loading, fireSilentRpgSync]);

  const refreshData = useCallback(async () => {
    await loadData({ silent: false });
  }, [loadData]);

  // Stage 1 actions
  const createIncomeOrExpense = useCallback(
    async (payload) => {
      await addIncomeOrExpense(payload);
      await loadData({ silent: true });
      const walletName =
        walletsRef.current.find((w) => w.id === payload?.walletId)?.name || '';
      emitFeedback({
        type: payload?.type === 'income' ? 'income' : 'expense',
        amountKurus: payload?.amountKurus || 0,
        title: payload?.title || '',
        sourceName: walletName,
        targetName: '',
        walletIds: payload?.walletId ? [payload.walletId] : [],
      });
      if (savingsWalletIds.has(payload?.walletId)) {
        fireSilentRpgSync();
      }
      await playFeedbackSound('success', soundEnabled);
    },
    [loadData, soundEnabled, savingsWalletIds, fireSilentRpgSync, emitFeedback]
  );

  const createTransfer = useCallback(
    async (payload) => {
      await addTransfer(payload);
      await loadData({ silent: true });
      const sourceName =
        walletsRef.current.find((w) => w.id === payload?.sourceWalletId)
          ?.name || '';
      const targetName =
        walletsRef.current.find((w) => w.id === payload?.targetWalletId)
          ?.name || '';
      emitFeedback({
        type: 'transfer',
        amountKurus: payload?.amountKurus || 0,
        title: payload?.title || '',
        sourceName,
        targetName,
        walletIds: [payload?.sourceWalletId, payload?.targetWalletId].filter(
          Boolean
        ),
      });
      if (
        savingsWalletIds.has(payload?.sourceWalletId) ||
        savingsWalletIds.has(payload?.targetWalletId)
      ) {
        fireSilentRpgSync();
      }
      await playFeedbackSound('transfer', soundEnabled);
    },
    [loadData, soundEnabled, savingsWalletIds, fireSilentRpgSync, emitFeedback]
  );

  const reconcileWalletBalance = useCallback(
    async (payload) => {
      const result = await adjustWalletBalance(payload);
      await loadData({ silent: true });
      if (result.changed) {
        if (savingsWalletIds.has(payload?.walletId)) {
          fireSilentRpgSync();
        }
        await playFeedbackSound('success', soundEnabled);
      }
      return result;
    },
    [loadData, soundEnabled, savingsWalletIds, fireSilentRpgSync]
  );

  const removeTransaction = useCallback(
    async (transactionId) => {
      const deleted = await deleteTransaction(transactionId);
      await loadData({ silent: true });
      if (
        savingsWalletIds.has(deleted?.walletId) ||
        savingsWalletIds.has(deleted?.targetWalletId)
      ) {
        fireSilentRpgSync();
      }
      await playFeedbackSound('delete', soundEnabled);
    },
    [loadData, soundEnabled, savingsWalletIds, fireSilentRpgSync]
  );

  const toggleWalletScope = useCallback(
    async (wallet) => {
      const nextScope = wallet.scope === 'shared' ? 'personal' : 'shared';
      await updateWalletScope(wallet.id, nextScope);
      await loadData({ silent: true });
    },
    [loadData]
  );

  const toggleSoundEnabled = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      setSetting('sound_enabled', next ? '1' : '0').catch(() => {});
      if (next) {
        playFeedbackSound('success', true);
      }
      return next;
    });
  }, []);

  const toggleHideBalances = useCallback(() => {
    setHideBalances((prev) => {
      const next = !prev;
      setSetting('hide_balances', next ? '1' : '0').catch(() => {});
      return next;
    });
  }, []);

  // Stage 2 actions: Cards
  const createCreditCard = useCallback(
    async (payload) => {
      await addCreditCard(payload);
      await loadData({ silent: true });
      await playFeedbackSound('success', soundEnabled);
    },
    [loadData, soundEnabled]
  );

  const removeCreditCard = useCallback(
    async (cardId) => {
      await deleteCreditCard(cardId);
      await loadData({ silent: true });
      await playFeedbackSound('delete', soundEnabled);
    },
    [loadData, soundEnabled]
  );

  const createCardPurchase = useCallback(
    async (payload) => {
      await addCardPurchase(payload);
      await loadData({ silent: true });
      const cardName =
        cardsRef.current.find((c) => c.id === payload?.cardId)?.name || '';
      emitFeedback({
        type: 'expense',
        amountKurus: payload?.totalAmountKurus || 0,
        title: payload?.title || '',
        sourceName: cardName,
        targetName: '',
        walletIds: [],
      });
      await playFeedbackSound('success', soundEnabled);
    },
    [loadData, soundEnabled, emitFeedback]
  );

  const payInstallment = useCallback(
    async (payload) => {
      await payCardInstallment(payload);
      await loadData({ silent: true });
      if (savingsWalletIds.has(payload?.walletId)) {
        fireSilentRpgSync();
      }
      await playFeedbackSound('transfer', soundEnabled);
    },
    [loadData, soundEnabled, savingsWalletIds, fireSilentRpgSync]
  );

  const payStatement = useCallback(
    async (payload) => {
      await payCardStatement(payload);
      await loadData({ silent: true });
      if (savingsWalletIds.has(payload?.walletId)) {
        fireSilentRpgSync();
      }
      await playFeedbackSound('transfer', soundEnabled);
    },
    [loadData, soundEnabled, savingsWalletIds, fireSilentRpgSync]
  );

  const removeCardPurchase = useCallback(
    async (cardTxId) => {
      await deleteCardTransaction(cardTxId);
      await loadData({ silent: true });
      await playFeedbackSound('delete', soundEnabled);
    },
    [loadData, soundEnabled]
  );

  // Stage 2 actions: Loans
  const createLoan = useCallback(
    async (payload) => {
      await addLoan(payload);
      await loadData({ silent: true });
      await playFeedbackSound('success', soundEnabled);
    },
    [loadData, soundEnabled]
  );

  const payLoan = useCallback(
    async (payload) => {
      await payLoanInstallment(payload);
      await loadData({ silent: true });
      const resolvedWalletId =
        payload?.walletId ||
        loans.find((l) => l.id === payload?.loanId)?.wallet_id;
      if (savingsWalletIds.has(resolvedWalletId)) {
        fireSilentRpgSync();
      }
      await playFeedbackSound('transfer', soundEnabled);
    },
    [loadData, soundEnabled, loans, savingsWalletIds, fireSilentRpgSync]
  );

  const removeLoan = useCallback(
    async (loanId) => {
      await deleteLoan(loanId);
      await loadData({ silent: true });
      await playFeedbackSound('delete', soundEnabled);
    },
    [loadData, soundEnabled]
  );

  // Stage 2 actions: Subscriptions
  const createSubscription = useCallback(
    async (payload) => {
      await addSubscription(payload);
      await loadData({ silent: true });
      await playFeedbackSound('success', soundEnabled);
    },
    [loadData, soundEnabled]
  );

  const setSubscriptionActive = useCallback(
    async (subId, isActive) => {
      await toggleSubscriptionActive(subId, isActive);
      await loadData({ silent: true });
    },
    [loadData]
  );

  const paySubscription = useCallback(
    async (payload) => {
      await paySubscriptionForCurrentMonth(payload);
      await loadData({ silent: true });
      const sub = subscriptions.find((s) => s.id === payload?.subId);
      const paidByCard =
        (sub?.payment_method_type === 'card' &&
          (payload?.cardId || sub?.card_id)) ||
        Boolean(payload?.cardId);
      if (!paidByCard) {
        const resolvedWalletId = payload?.walletId || sub?.wallet_id;
        if (savingsWalletIds.has(resolvedWalletId)) {
          fireSilentRpgSync();
        }
      }
      await playFeedbackSound('success', soundEnabled);
    },
    [loadData, soundEnabled, subscriptions, savingsWalletIds, fireSilentRpgSync]
  );

  const removeSubscription = useCallback(
    async (subId) => {
      await deleteSubscription(subId);
      await loadData({ silent: true });
      await playFeedbackSound('delete', soundEnabled);
    },
    [loadData, soundEnabled]
  );

  // Stage 2 actions: Quick Buttons & Budget Goals
  const upsertQuickButton = useCallback(
    async (payload) => {
      await saveQuickButton(payload);
      await loadData({ silent: true });
      await playFeedbackSound('success', soundEnabled);
    },
    [loadData, soundEnabled]
  );

  const removeQuickButton = useCallback(
    async (id) => {
      await deleteQuickButton(id);
      await loadData({ silent: true });
      await playFeedbackSound('delete', soundEnabled);
    },
    [loadData, soundEnabled]
  );

  const updateBudgetGoals = useCallback(
    async ({ budgetLimitKurus, goalKurus }) => {
      if (Number.isInteger(budgetLimitKurus) && budgetLimitKurus >= 0) {
        await setSetting('monthly_budget_limit_kurus', budgetLimitKurus);
      }
      if (Number.isInteger(goalKurus) && goalKurus >= 0) {
        await setSetting('savings_goal_kurus', goalKurus);
      }
      await loadData({ silent: true });
      await playFeedbackSound('success', soundEnabled);
    },
    [loadData, soundEnabled]
  );

  // Stage 3 actions: Notifications & Full Reset
  const updateNotifyPrefs = useCallback(
    async (partial, { requestPermission = false } = {}) => {
      const nextPrefs = { ...notifyPrefs, ...partial };
      if (requestPermission && nextPrefs.enabled) {
        const granted = await ensureNotificationSetup({ requestPermission: true });
        if (!granted) {
          return { granted: false };
        }
      }
      setNotifyPrefs(nextPrefs);
      await setSetting('notify_prefs', JSON.stringify(nextPrefs));
      return { granted: true };
    },
    [notifyPrefs]
  );

  const resetAllData = useCallback(async () => {
    await resetAllAppData();
    await cancelAllNotifications();
    setScheduledNotifyCount(0);
    await loadData({ silent: true });
    fireSilentRpgSync();
    await playFeedbackSound('delete', soundEnabled);
  }, [loadData, soundEnabled, fireSilentRpgSync]);

  const derived = useMemo(() => {
    let totalNetWorthKurus = 0;
    let sharedNetWorthKurus = 0;
    let personalNetWorthKurus = 0;
    let positiveAssetsKurus = 0;

    for (const w of wallets) {
      const isAssetWallet =
        Boolean(w.include_in_net_worth) &&
        w.slug !== 'meal_card' &&
        w.type !== 'meal_card';
      if (isAssetWallet) {
        totalNetWorthKurus += w.balance_kurus;
        if (w.scope === 'shared') {
          sharedNetWorthKurus += w.balance_kurus;
        } else {
          personalNetWorthKurus += w.balance_kurus;
        }
        if (w.balance_kurus > 0) {
          positiveAssetsKurus += w.balance_kurus;
        }
      }
    }

    const monthlyNetKurus = monthlyStats.incomeKurus - monthlyStats.expenseKurus;

    let totalCardDebtKurus = 0;
    let currentMonthCardDueKurus = 0;
    const cardSummaryMap = {};
    const now = new Date();

    for (const card of creditCards) {
      const summary = getCardPeriodSummary(card, cardInstallments, now);
      cardSummaryMap[card.id] = summary;
      totalCardDebtKurus += summary.totalDebtKurus;
      currentMonthCardDueKurus += summary.currentStatementKurus;
    }

    let monthlyLoansKurus = 0;
    let totalLoansRemainingKurus = 0;
    for (const loan of loans) {
      const remainingCount = Math.max(
        0,
        loan.total_installments - loan.paid_installments
      );
      if (remainingCount > 0) {
        monthlyLoansKurus += loan.monthly_payment_kurus;
        totalLoansRemainingKurus += remainingCount * loan.monthly_payment_kurus;
      }
    }

    let monthlySubsKurus = 0;
    for (const sub of subscriptions) {
      if (!sub.is_active) continue;
      monthlySubsKurus +=
        sub.billing_cycle === 'yearly'
          ? Math.round(sub.amount_kurus / 12)
          : sub.amount_kurus;
    }

    const totalMonthlyObligationsKurus =
      currentMonthCardDueKurus + monthlyLoansKurus + monthlySubsKurus;

    return {
      totalNetWorthKurus,
      sharedNetWorthKurus,
      personalNetWorthKurus,
      positiveAssetsKurus,
      monthlyNetKurus,
      cardSummaryMap,
      totalCardDebtKurus,
      currentMonthCardDueKurus,
      monthlyLoansKurus,
      totalLoansRemainingKurus,
      monthlySubsKurus,
      totalMonthlyObligationsKurus,
    };
  }, [wallets, monthlyStats, creditCards, cardInstallments, loans, subscriptions]);

  const value = useMemo(
    () => ({
      wallets,
      transactions,
      monthlyStats,
      soundEnabled,
      hideBalances,
      loading,
      refreshing,
      creditCards,
      cardInstallments,
      loans,
      subscriptions,
      quickButtons,
      monthlyBudgetLimitKurus,
      savingsGoalKurus,
      notifyPrefs,
      scheduledNotifyCount,
      setScheduledNotifyCount,
      rpgBridgeLastSyncAt,
      rpgBridgeSyncing,
      syncRpgBridgeNow,
      lastFeedback,
      ...derived,
      refreshData,
      createIncomeOrExpense,
      createTransfer,
      reconcileWalletBalance,
      removeTransaction,
      toggleWalletScope,
      toggleSoundEnabled,
      toggleHideBalances,
      createCreditCard,
      removeCreditCard,
      createCardPurchase,
      payInstallment,
      payStatement,
      removeCardPurchase,
      createLoan,
      payLoan,
      removeLoan,
      createSubscription,
      setSubscriptionActive,
      paySubscription,
      removeSubscription,
      upsertQuickButton,
      removeQuickButton,
      updateBudgetGoals,
      updateNotifyPrefs,
      resetAllData,
    }),
    [
      wallets,
      transactions,
      monthlyStats,
      soundEnabled,
      hideBalances,
      loading,
      refreshing,
      creditCards,
      cardInstallments,
      loans,
      subscriptions,
      quickButtons,
      monthlyBudgetLimitKurus,
      savingsGoalKurus,
      notifyPrefs,
      scheduledNotifyCount,
      rpgBridgeLastSyncAt,
      rpgBridgeSyncing,
      syncRpgBridgeNow,
      lastFeedback,
      derived,
      refreshData,
      createIncomeOrExpense,
      createTransfer,
      reconcileWalletBalance,
      removeTransaction,
      toggleWalletScope,
      toggleSoundEnabled,
      toggleHideBalances,
      createCreditCard,
      removeCreditCard,
      createCardPurchase,
      payInstallment,
      payStatement,
      removeCardPurchase,
      createLoan,
      payLoan,
      removeLoan,
      createSubscription,
      setSubscriptionActive,
      paySubscription,
      removeSubscription,
      upsertQuickButton,
      removeQuickButton,
      updateBudgetGoals,
      updateNotifyPrefs,
      resetAllData,
    ]
  );

  return (
    <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>
  );
}

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error('useFinance must be used inside FinanceProvider');
  }
  return ctx;
}
