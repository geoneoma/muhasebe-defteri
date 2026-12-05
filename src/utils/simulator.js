import { formatTRY } from './format';

export function simulatePurchase({
  totalKurus = 0,
  paymentMode = 'cash',
  installmentCount = 1,
  sourceWallet = null,
  selectedCard = null,
  wallets = [],
  monthlyBudgetLimitKurus = 2500000,
  savingsGoalKurus = 5000000,
  currentMonthExpenseKurus = 0,
  currentMonthIncomeKurus = 0,
  monthlyObligationsKurus = 0,
  cardAvailableLimitKurus = 0,
}) {
  const safeTotal = Math.max(0, Math.round(totalKurus));
  const count =
    paymentMode === 'installment' ? Math.max(2, Math.round(installmentCount)) : 1;
  const monthlyImpactKurus =
    paymentMode === 'installment' ? Math.ceil(safeTotal / count) : safeTotal;

  let liquidBeforeKurus = 0;
  let savingsBalanceKurus = 0;

  for (const w of wallets) {
    if (w.slug === 'bank' || w.slug === 'cash') {
      liquidBeforeKurus += w.balance_kurus;
    }
    if (w.slug === 'savings') {
      savingsBalanceKurus += w.balance_kurus;
    }
  }

  const liquidAfterKurus =
    paymentMode === 'cash'
      ? liquidBeforeKurus -
        (sourceWallet && (sourceWallet.slug === 'bank' || sourceWallet.slug === 'cash')
          ? safeTotal
          : 0)
      : liquidBeforeKurus;

  const selectedWalletAfterKurus =
    paymentMode === 'cash' && sourceWallet
      ? sourceWallet.balance_kurus - safeTotal
      : null;

  const cardAvailableAfterKurus =
    paymentMode === 'installment' && selectedCard
      ? cardAvailableLimitKurus - safeTotal
      : null;

  const obligationsAfterKurus =
    monthlyObligationsKurus +
    (paymentMode === 'installment' ? monthlyImpactKurus : 0);

  const budgetAfterKurus = currentMonthExpenseKurus + monthlyImpactKurus;
  const budgetUsagePct =
    monthlyBudgetLimitKurus > 0
      ? Math.round((budgetAfterKurus / monthlyBudgetLimitKurus) * 100)
      : 0;

  const savingsGapKurus = Math.max(0, savingsGoalKurus - savingsBalanceKurus);
  const monthlyCapacityBefore = Math.max(
    0,
    (currentMonthIncomeKurus || monthlyBudgetLimitKurus) -
      currentMonthExpenseKurus -
      monthlyObligationsKurus
  );
  const monthlyCapacityAfter = Math.max(
    0,
    monthlyCapacityBefore - monthlyImpactKurus
  );

  let delayMonthsText = 'Hedef etkilenmiyor';
  if (savingsGapKurus > 0) {
    if (monthlyCapacityAfter <= 0) {
      delayMonthsText = 'Bu ay birikime pay kalmıyor';
    } else if (monthlyCapacityBefore > 0) {
      const beforeMonths = Math.ceil(savingsGapKurus / monthlyCapacityBefore);
      const afterMonths = Math.ceil(savingsGapKurus / monthlyCapacityAfter);
      const diff = Math.max(0, afterMonths - beforeMonths);
      delayMonthsText =
        diff === 0
          ? `Hedef süresi değişmiyor (~${afterMonths} ay)`
          : `Birikim hedefini +${diff} ay öteleyebilir`;
    }
  }

  const reasons = [];
  let riskScore = 0;

  if (paymentMode === 'cash') {
    if (sourceWallet && selectedWalletAfterKurus < 0) {
      riskScore += 3;
      reasons.push(
        `${sourceWallet.name} bakiyesi yetersiz kalıyor (${formatTRY(selectedWalletAfterKurus)}).`
      );
    } else if (sourceWallet) {
      reasons.push(
        `${sourceWallet.name} bakiyesi işlem sonrası ${formatTRY(selectedWalletAfterKurus)} olacak.`
      );
    }

    if (liquidAfterKurus < 0) {
      riskScore += 2;
    } else if (liquidBeforeKurus > 0 && safeTotal > liquidBeforeKurus * 0.6) {
      riskScore += 1;
      reasons.push('Toplam likit nakit/banka varlığının %60’ından fazlasını tek seferde kullanıyor.');
    }
  } else {
    if (!selectedCard) {
      riskScore += 2;
      reasons.push('Taksit için kayıtlı kredi kartı seçilmedi.');
    } else if (cardAvailableAfterKurus < 0) {
      riskScore += 3;
      reasons.push(
        `${selectedCard.name} kullanılabilir limiti aşılıyor (${formatTRY(cardAvailableAfterKurus)}).`
      );
    } else {
      reasons.push(
        `${selectedCard.name} kalan limiti ${formatTRY(cardAvailableAfterKurus)} olacak.`
      );
    }
    reasons.push(
      `${count} ay boyunca aylık ${formatTRY(monthlyImpactKurus)} ek taksit yükü ekler.`
    );
  }

  if (monthlyBudgetLimitKurus > 0) {
    if (budgetAfterKurus > monthlyBudgetLimitKurus) {
      riskScore += 2;
      reasons.push(
        `Aylık güvenli harcama limiti (${formatTRY(monthlyBudgetLimitKurus)}) aşılıyor (%${budgetUsagePct}).`
      );
    } else if (budgetUsagePct >= 80) {
      riskScore += 1;
      reasons.push(
        `Aylık güvenli limitin %${budgetUsagePct}’ine ulaşılıyor.`
      );
    } else {
      reasons.push(
        `Aylık güvenli harcama limiti içinde kalıyor (%${budgetUsagePct}).`
      );
    }
  }

  if (savingsGapKurus > 0 && monthlyCapacityAfter <= 0) {
    riskScore += 1;
    reasons.push('Bu ayki harcama sonrası birikim hedefine düzenli aktarım zorlaşıyor.');
  }

  let verdict = 'safe';
  let headline = 'Rahatlıkla Alabilirsin';

  if (riskScore >= 3) {
    verdict = 'risky';
    headline = 'Şu An Riskli Görünüyor';
  } else if (riskScore >= 1) {
    verdict = 'caution';
    headline = 'Dikkatli Alabilirsin';
  }

  return {
    verdict,
    headline,
    monthlyImpactKurus,
    liquidBeforeKurus,
    liquidAfterKurus,
    selectedWalletAfterKurus,
    cardAvailableAfterKurus,
    obligationsAfterKurus,
    budgetAfterKurus,
    budgetUsagePct,
    savingsBalanceKurus,
    savingsGapKurus,
    delayMonthsText,
    reasons,
  };
}
