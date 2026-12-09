import { getDatabase, seedDefaultQuickButtons } from './database';
import { buildInstallmentSchedule } from '../utils/billing';
import { DEFAULT_NOTIFY_PREFS } from '../notify/planner';
import { BILL_TYPES, inferBillType } from '../constants/categories';

/* ---------------- Credit Cards & Installments ---------------- */

export async function getCreditCards() {
  const db = await getDatabase();
  return db.getAllAsync(
    `SELECT id, name, credit_limit_kurus, cutoff_day, due_day, color_key, created_at
     FROM credit_cards
     WHERE is_archived = 0
     ORDER BY id ASC`
  );
}

export async function addCreditCard({
  name,
  creditLimitKurus,
  cutoffDay = 15,
  dueDay = 25,
  colorKey = 'bank',
}) {
  const cleanName = (name || '').trim();
  if (!cleanName) {
    throw new Error('Kart adı gereklidir.');
  }
  if (!Number.isInteger(creditLimitKurus) || creditLimitKurus < 0) {
    throw new Error('Geçerli bir kart limiti giriniz.');
  }

  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO credit_cards (name, credit_limit_kurus, cutoff_day, due_day, color_key)
     VALUES (?, ?, ?, ?, ?)`,
    [
      cleanName,
      creditLimitKurus,
      Math.min(28, Math.max(1, Number(cutoffDay) || 15)),
      Math.min(28, Math.max(1, Number(dueDay) || 25)),
      colorKey,
    ]
  );
}

export async function deleteCreditCard(cardId) {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM credit_cards WHERE id = ?', [cardId]);
}

export async function getCardInstallments({ onlyUnpaid = false } = {}) {
  const db = await getDatabase();
  const whereClause = onlyUnpaid ? 'WHERE ci.is_paid = 0' : '';
  return db.getAllAsync(
    `SELECT
       ci.id,
       ci.card_transaction_id,
       ci.card_id,
       ci.installment_no,
       ci.total_installments,
       ci.amount_kurus,
       ci.statement_year,
       ci.statement_month,
       ci.due_date,
       ci.is_paid,
       ci.paid_at,
       ct.title,
       ct.category_key,
       ct.total_amount_kurus,
       ct.purchase_date,
       cc.name AS card_name,
       cc.color_key AS card_color_key
     FROM card_installments ci
     INNER JOIN card_transactions ct ON ct.id = ci.card_transaction_id
     INNER JOIN credit_cards cc ON cc.id = ci.card_id
     ${whereClause}
     ORDER BY ci.is_paid ASC, ci.due_date ASC, ci.id ASC`
  );
}

export async function addCardPurchase({
  cardId,
  title,
  categoryKey = 'diger',
  billType = '',
  totalAmountKurus,
  installmentCount = 1,
  purchaseDate,
  note = '',
}) {
  if (!Number.isInteger(totalAmountKurus) || totalAmountKurus <= 0) {
    throw new Error('Tutar sıfırdan büyük olmalıdır.');
  }
  const db = await getDatabase();
  const txDate = purchaseDate || new Date().toISOString();
  const cleanTitle = (title || '').trim() || 'Kart Harcaması';
  const cleanNote = (note || '').trim();
  const cleanBillType = (billType || '').trim();
  const count = Math.min(36, Math.max(1, Math.round(installmentCount)));

  await db.withExclusiveTransactionAsync(async (txn) => {
    const card = await txn.getFirstAsync(
      'SELECT id, cutoff_day, due_day FROM credit_cards WHERE id = ? AND is_archived = 0',
      [cardId]
    );
    if (!card) {
      throw new Error('Seçili kredi kartı bulunamadı.');
    }

    const insertRes = await txn.runAsync(
      `INSERT INTO card_transactions
        (card_id, title, category_key, bill_type, total_amount_kurus, installment_count, purchase_date, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        cardId,
        cleanTitle,
        categoryKey,
        cleanBillType,
        totalAmountKurus,
        count,
        txDate,
        cleanNote,
      ]
    );

    const cardTxId = insertRes.lastInsertRowId;
    const schedule = buildInstallmentSchedule({
      totalKurus: totalAmountKurus,
      installmentCount: count,
      purchaseDate: new Date(txDate),
      cutoffDay: card.cutoff_day,
      dueDay: card.due_day,
    });

    for (const item of schedule) {
      await txn.runAsync(
        `INSERT INTO card_installments
          (card_transaction_id, card_id, installment_no, total_installments, amount_kurus, statement_year, statement_month, due_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          cardTxId,
          cardId,
          item.installmentNo,
          item.totalInstallments,
          item.amountKurus,
          item.statementYear,
          item.statementMonth,
          item.dueDateIso,
        ]
      );
    }
  });
}

export async function payCardInstallment({ installmentId, walletId }) {
  const db = await getDatabase();
  await db.withExclusiveTransactionAsync(async (txn) => {
    const inst = await txn.getFirstAsync(
      `SELECT
         ci.id,
         ci.amount_kurus,
         ci.installment_no,
         ci.total_installments,
         ci.is_paid,
         ct.title,
         cc.name AS card_name
       FROM card_installments ci
       INNER JOIN card_transactions ct ON ct.id = ci.card_transaction_id
       INNER JOIN credit_cards cc ON cc.id = ci.card_id
       WHERE ci.id = ?`,
      [installmentId]
    );

    if (!inst || inst.is_paid) {
      throw new Error('Taksit bulunamadı veya zaten ödendi.');
    }

    const wallet = await txn.getFirstAsync(
      'SELECT id FROM wallets WHERE id = ? AND is_archived = 0',
      [walletId]
    );
    if (!wallet) {
      throw new Error('Ödeme cüzdanı bulunamadı.');
    }

    const txTitle =
      inst.total_installments > 1
        ? `${inst.card_name}: ${inst.title} (${inst.installment_no}/${inst.total_installments})`
        : `${inst.card_name}: ${inst.title}`;

    const ledgerRes = await txn.runAsync(
      `INSERT INTO transactions
        (type, amount_kurus, delta_kurus, wallet_id, target_wallet_id, category_key, title, note, transaction_date)
       VALUES ('expense', ?, ?, ?, NULL, 'kart_odeme', ?, '', ?)`,
      [
        inst.amount_kurus,
        -inst.amount_kurus,
        walletId,
        txTitle,
        new Date().toISOString(),
      ]
    );

    await txn.runAsync(
      `UPDATE wallets
       SET balance_kurus = balance_kurus - ?, updated_at = datetime('now')
       WHERE id = ?`,
      [inst.amount_kurus, walletId]
    );

    await txn.runAsync(
      `UPDATE card_installments
       SET is_paid = 1, paid_at = datetime('now'), paid_wallet_id = ?, linked_transaction_id = ?
       WHERE id = ?`,
      [walletId, ledgerRes.lastInsertRowId, installmentId]
    );
  });
}

export async function payCardStatement({
  cardId,
  statementYear,
  statementMonth,
  walletId,
}) {
  const db = await getDatabase();
  const targetPeriodKey = statementYear * 100 + statementMonth;

  await db.withExclusiveTransactionAsync(async (txn) => {
    const card = await txn.getFirstAsync(
      'SELECT id, name FROM credit_cards WHERE id = ?',
      [cardId]
    );
    if (!card) {
      throw new Error('Kart bulunamadı.');
    }

    const wallet = await txn.getFirstAsync(
      'SELECT id FROM wallets WHERE id = ? AND is_archived = 0',
      [walletId]
    );
    if (!wallet) {
      throw new Error('Ödeme cüzdanı bulunamadı.');
    }

    const dueRows = await txn.getAllAsync(
      `SELECT id, amount_kurus, statement_year, statement_month
       FROM card_installments
       WHERE card_id = ? AND is_paid = 0`,
      [cardId]
    );

    const matching = dueRows.filter(
      (r) => r.statement_year * 100 + r.statement_month <= targetPeriodKey
    );

    if (matching.length === 0) {
      throw new Error('Bu dönemde ödenecek açık ekstre tutarı bulunmuyor.');
    }

    const totalPayKurus = matching.reduce((sum, r) => sum + r.amount_kurus, 0);
    const ledgerRes = await txn.runAsync(
      `INSERT INTO transactions
        (type, amount_kurus, delta_kurus, wallet_id, target_wallet_id, category_key, title, note, transaction_date)
       VALUES ('expense', ?, ?, ?, NULL, 'kart_odeme', ?, ?, ?)`,
      [
        totalPayKurus,
        -totalPayKurus,
        walletId,
        `${card.name} Ekstre Ödemesi`,
        `${matching.length} taksit kalemi`,
        new Date().toISOString(),
      ]
    );

    await txn.runAsync(
      `UPDATE wallets
       SET balance_kurus = balance_kurus - ?, updated_at = datetime('now')
       WHERE id = ?`,
      [totalPayKurus, walletId]
    );

    for (const row of matching) {
      await txn.runAsync(
        `UPDATE card_installments
         SET is_paid = 1, paid_at = datetime('now'), paid_wallet_id = ?, linked_transaction_id = ?
         WHERE id = ?`,
        [walletId, ledgerRes.lastInsertRowId, row.id]
      );
    }
  });
}

export async function deleteCardTransaction(cardTransactionId) {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM card_transactions WHERE id = ?', [
    cardTransactionId,
  ]);
}

/* ---------------- Bank Loans ---------------- */

export async function getLoans() {
  const db = await getDatabase();
  return db.getAllAsync(
    `SELECT
       l.id,
       l.name,
       l.bank_name,
       l.monthly_payment_kurus,
       l.total_installments,
       l.paid_installments,
       l.payment_day,
       l.start_date,
       l.wallet_id,
       l.note,
       l.is_active,
       w.name AS wallet_name
     FROM loans l
     LEFT JOIN wallets w ON w.id = l.wallet_id
     WHERE l.is_active = 1
     ORDER BY l.payment_day ASC, l.id ASC`
  );
}

export async function addLoan({
  name,
  bankName = '',
  monthlyPaymentKurus,
  totalInstallments,
  paidInstallments = 0,
  paymentDay = 15,
  walletId = null,
  note = '',
}) {
  const cleanName = (name || '').trim();
  if (!cleanName) {
    throw new Error('Kredi adı gereklidir.');
  }
  if (!Number.isInteger(monthlyPaymentKurus) || monthlyPaymentKurus <= 0) {
    throw new Error('Aylık taksit tutarı sıfırdan büyük olmalıdır.');
  }
  const totalCount = Math.max(1, Math.round(Number(totalInstallments) || 1));
  const paidCount = Math.min(
    totalCount,
    Math.max(0, Math.round(Number(paidInstallments) || 0))
  );

  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO loans
      (name, bank_name, monthly_payment_kurus, total_installments, paid_installments, payment_day, start_date, wallet_id, note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      cleanName,
      (bankName || '').trim(),
      monthlyPaymentKurus,
      totalCount,
      paidCount,
      Math.min(28, Math.max(1, Number(paymentDay) || 15)),
      new Date().toISOString(),
      walletId,
      (note || '').trim(),
    ]
  );
}

export async function payLoanInstallment({ loanId, walletId }) {
  const db = await getDatabase();
  await db.withExclusiveTransactionAsync(async (txn) => {
    const loan = await txn.getFirstAsync(
      'SELECT * FROM loans WHERE id = ? AND is_active = 1',
      [loanId]
    );
    if (!loan) {
      throw new Error('Kredi kaydı bulunamadı.');
    }
    if (loan.paid_installments >= loan.total_installments) {
      throw new Error('Bu kredinin tüm taksitleri ödenmiş.');
    }

    const payWalletId = walletId || loan.wallet_id;
    const wallet = await txn.getFirstAsync(
      'SELECT id FROM wallets WHERE id = ? AND is_archived = 0',
      [payWalletId]
    );
    if (!wallet) {
      throw new Error('Ödeme yapılacak cüzdan bulunamadı.');
    }

    const nextInstallmentNo = loan.paid_installments + 1;
    await txn.runAsync(
      `INSERT INTO transactions
        (type, amount_kurus, delta_kurus, wallet_id, target_wallet_id, category_key, title, note, transaction_date)
       VALUES ('expense', ?, ?, ?, NULL, 'kredi_taksit', ?, ?, ?)`,
      [
        loan.monthly_payment_kurus,
        -loan.monthly_payment_kurus,
        payWalletId,
        `${loan.name} (${nextInstallmentNo}/${loan.total_installments})`,
        loan.bank_name || '',
        new Date().toISOString(),
      ]
    );

    await txn.runAsync(
      `UPDATE wallets
       SET balance_kurus = balance_kurus - ?, updated_at = datetime('now')
       WHERE id = ?`,
      [loan.monthly_payment_kurus, payWalletId]
    );

    await txn.runAsync(
      'UPDATE loans SET paid_installments = ? WHERE id = ?',
      [nextInstallmentNo, loanId]
    );
  });
}

export async function deleteLoan(loanId) {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM loans WHERE id = ?', [loanId]);
}

/* ---------------- Subscriptions ---------------- */

export async function getSubscriptions() {
  const db = await getDatabase();
  return db.getAllAsync(
    `SELECT
       s.id,
       s.name,
       s.amount_kurus,
       s.billing_cycle,
       s.billing_day,
       s.category_key,
       s.payment_method_type,
       s.wallet_id,
       s.card_id,
       s.is_active,
       s.last_paid_month,
       s.note,
       w.name AS wallet_name,
       cc.name AS card_name
     FROM subscriptions s
     LEFT JOIN wallets w ON w.id = s.wallet_id
     LEFT JOIN credit_cards cc ON cc.id = s.card_id
     ORDER BY s.is_active DESC, s.billing_day ASC, s.id ASC`
  );
}

export async function addSubscription({
  name,
  amountKurus,
  billingCycle = 'monthly',
  billingDay = 1,
  categoryKey = 'abonelik',
  paymentMethodType = 'wallet',
  walletId = null,
  cardId = null,
  note = '',
}) {
  const cleanName = (name || '').trim();
  if (!cleanName) {
    throw new Error('Abonelik adı gereklidir.');
  }
  if (!Number.isInteger(amountKurus) || amountKurus <= 0) {
    throw new Error('Abonelik tutarı sıfırdan büyük olmalıdır.');
  }

  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO subscriptions
      (name, amount_kurus, billing_cycle, billing_day, category_key, payment_method_type, wallet_id, card_id, note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      cleanName,
      amountKurus,
      billingCycle === 'yearly' ? 'yearly' : 'monthly',
      Math.min(28, Math.max(1, Number(billingDay) || 1)),
      categoryKey || 'abonelik',
      paymentMethodType === 'card' ? 'card' : 'wallet',
      paymentMethodType === 'wallet' ? walletId : null,
      paymentMethodType === 'card' ? cardId : null,
      (note || '').trim(),
    ]
  );
}

export async function toggleSubscriptionActive(subId, isActive) {
  const db = await getDatabase();
  await db.runAsync('UPDATE subscriptions SET is_active = ? WHERE id = ?', [
    isActive ? 1 : 0,
    subId,
  ]);
}

export async function paySubscriptionForCurrentMonth({
  subId,
  walletId = null,
  cardId = null,
}) {
  const db = await getDatabase();
  const now = new Date();
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}`;

  const sub = await db.getFirstAsync('SELECT * FROM subscriptions WHERE id = ?', [
    subId,
  ]);
  if (!sub) {
    throw new Error('Abonelik bulunamadı.');
  }

  const useCard =
    (sub.payment_method_type === 'card' && (cardId || sub.card_id)) ||
    Boolean(cardId);

  if (useCard) {
    const targetCardId = cardId || sub.card_id;
    await addCardPurchase({
      cardId: targetCardId,
      title: sub.name,
      categoryKey: sub.category_key || 'abonelik',
      totalAmountKurus: sub.amount_kurus,
      installmentCount: 1,
      purchaseDate: now.toISOString(),
      note: 'Abonelik yenileme',
    });
    await db.runAsync(
      'UPDATE subscriptions SET last_paid_month = ? WHERE id = ?',
      [monthKey, subId]
    );
    return;
  }

  await db.withExclusiveTransactionAsync(async (txn) => {
    let targetWalletId = walletId || sub.wallet_id;
    if (!targetWalletId) {
      const bank = await txn.getFirstAsync(
        "SELECT id FROM wallets WHERE slug = 'bank' AND is_archived = 0"
      );
      targetWalletId = bank?.id;
    }
    const wallet = await txn.getFirstAsync(
      'SELECT id FROM wallets WHERE id = ? AND is_archived = 0',
      [targetWalletId]
    );
    if (!wallet) {
      throw new Error('Ödeme için cüzdan bulunamadı.');
    }

    await txn.runAsync(
      `INSERT INTO transactions
        (type, amount_kurus, delta_kurus, wallet_id, target_wallet_id, category_key, title, note, transaction_date)
       VALUES ('expense', ?, ?, ?, NULL, ?, ?, 'Düzenli abonelik', ?)`,
      [
        sub.amount_kurus,
        -sub.amount_kurus,
        targetWalletId,
        sub.category_key || 'abonelik',
        sub.name,
        now.toISOString(),
      ]
    );

    await txn.runAsync(
      `UPDATE wallets
       SET balance_kurus = balance_kurus - ?, updated_at = datetime('now')
       WHERE id = ?`,
      [sub.amount_kurus, targetWalletId]
    );

    await txn.runAsync(
      'UPDATE subscriptions SET last_paid_month = ? WHERE id = ?',
      [monthKey, subId]
    );
  });
}

export async function deleteSubscription(subId) {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM subscriptions WHERE id = ?', [subId]);
}

/* ---------------- Quick Buttons ---------------- */

export async function getQuickButtons() {
  const db = await getDatabase();
  return db.getAllAsync(
    `SELECT
       qb.id,
       qb.slug,
       qb.label,
       qb.icon,
       qb.type,
       qb.amount_kurus,
       qb.category_key,
       qb.default_wallet_id,
       qb.default_target_wallet_id,
       qb.ask_payment_method,
       qb.sort_order,
       w.name AS default_wallet_name,
       tw.name AS default_target_wallet_name
     FROM quick_buttons qb
     LEFT JOIN wallets w ON w.id = qb.default_wallet_id
     LEFT JOIN wallets tw ON tw.id = qb.default_target_wallet_id
     ORDER BY qb.sort_order ASC, qb.id ASC`
  );
}

export async function saveQuickButton({
  id = null,
  label,
  icon = 'flash-outline',
  type = 'expense',
  amountKurus = 0,
  categoryKey = 'diger',
  defaultWalletId = null,
  defaultTargetWalletId = null,
  askPaymentMethod = true,
}) {
  const cleanLabel = (label || '').trim();
  if (!cleanLabel) {
    throw new Error('Buton adı gereklidir.');
  }

  const db = await getDatabase();
  const safeAmount = Math.max(0, Math.round(Number(amountKurus) || 0));
  const askFlag = askPaymentMethod ? 1 : 0;

  if (id) {
    await db.runAsync(
      `UPDATE quick_buttons
       SET label = ?, icon = ?, type = ?, amount_kurus = ?, category_key = ?,
           default_wallet_id = ?, default_target_wallet_id = ?, ask_payment_method = ?
       WHERE id = ?`,
      [
        cleanLabel,
        icon,
        type,
        safeAmount,
        categoryKey,
        defaultWalletId,
        defaultTargetWalletId,
        askFlag,
        id,
      ]
    );
    return;
  }

  const maxRow = await db.getFirstAsync(
    'SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM quick_buttons'
  );
  const slug = `custom_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  await db.runAsync(
    `INSERT INTO quick_buttons
      (slug, label, icon, type, amount_kurus, category_key, default_wallet_id, default_target_wallet_id, ask_payment_method, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      slug,
      cleanLabel,
      icon,
      type,
      safeAmount,
      categoryKey,
      defaultWalletId,
      defaultTargetWalletId,
      askFlag,
      (maxRow?.max_order || 0) + 1,
    ]
  );
}

export async function deleteQuickButton(id) {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM quick_buttons WHERE id = ?', [id]);
}

/* ---------------- Period Reports ---------------- */

function getPeriodRange(periodKey, now = new Date()) {
  const y = now.getFullYear();
  const m = now.getMonth(); // 0-based

  if (periodKey === 'last_month') {
    const start = new Date(y, m - 1, 1, 0, 0, 0, 0);
    const end = new Date(y, m, 1, 0, 0, 0, 0);
    const days = Math.round((end - start) / (1000 * 60 * 60 * 24));
    return { startIso: start.toISOString(), endIso: end.toISOString(), days };
  }

  if (periodKey === 'last_3_months') {
    const start = new Date(y, m - 2, 1, 0, 0, 0, 0);
    const end = new Date(y, m + 1, 1, 0, 0, 0, 0);
    const days = Math.max(1, Math.round((now - start) / (1000 * 60 * 60 * 24)) + 1);
    return { startIso: start.toISOString(), endIso: end.toISOString(), days };
  }

  if (periodKey === 'this_year') {
    const start = new Date(y, 0, 1, 0, 0, 0, 0);
    const end = new Date(y + 1, 0, 1, 0, 0, 0, 0);
    const days = Math.max(1, Math.round((now - start) / (1000 * 60 * 60 * 24)) + 1);
    return { startIso: start.toISOString(), endIso: end.toISOString(), days };
  }

  // default: this_month
  const start = new Date(y, m, 1, 0, 0, 0, 0);
  const end = new Date(y, m + 1, 1, 0, 0, 0, 0);
  const days = Math.max(1, now.getDate());
  return { startIso: start.toISOString(), endIso: end.toISOString(), days };
}

export async function getPeriodReport(periodKey = 'this_month') {
  const db = await getDatabase();
  const now = new Date();
  const { startIso, endIso, days } = getPeriodRange(periodKey, now);

  const ledgerSummary = await db.getFirstAsync(
    `SELECT
       COALESCE(SUM(CASE WHEN type = 'income' THEN amount_kurus ELSE 0 END), 0) AS income_kurus,
       COALESCE(SUM(CASE WHEN type = 'expense' AND category_key != 'kart_odeme' THEN amount_kurus ELSE 0 END), 0) AS wallet_expense_kurus
     FROM transactions
     WHERE transaction_date >= ? AND transaction_date < ?`,
    [startIso, endIso]
  );

  const cardSummary = await db.getFirstAsync(
    `SELECT COALESCE(SUM(total_amount_kurus), 0) AS card_expense_kurus
     FROM card_transactions
     WHERE purchase_date >= ? AND purchase_date < ?`,
    [startIso, endIso]
  );

  const walletCats = await db.getAllAsync(
    `SELECT category_key, SUM(amount_kurus) AS total_kurus, COUNT(*) AS cnt
     FROM transactions
     WHERE type = 'expense'
       AND category_key != 'kart_odeme'
       AND transaction_date >= ? AND transaction_date < ?
     GROUP BY category_key`,
    [startIso, endIso]
  );

  const cardCats = await db.getAllAsync(
    `SELECT category_key, SUM(total_amount_kurus) AS total_kurus, COUNT(*) AS cnt
     FROM card_transactions
     WHERE purchase_date >= ? AND purchase_date < ?
     GROUP BY category_key`,
    [startIso, endIso]
  );

  const catMap = {};
  for (const row of [...walletCats, ...cardCats]) {
    if (!catMap[row.category_key]) {
      catMap[row.category_key] = {
        categoryKey: row.category_key,
        totalKurus: 0,
        count: 0,
      };
    }
    catMap[row.category_key].totalKurus += row.total_kurus || 0;
    catMap[row.category_key].count += row.cnt || 0;
  }

  const incomeKurus = ledgerSummary?.income_kurus || 0;
  const expenseKurus =
    (ledgerSummary?.wallet_expense_kurus || 0) +
    (cardSummary?.card_expense_kurus || 0);
  const netKurus = incomeKurus - expenseKurus;
  const savingsRatePct =
    incomeKurus > 0 ? Math.round((netKurus / incomeKurus) * 100) : 0;
  const dailyAvgExpenseKurus = Math.round(expenseKurus / Math.max(1, days));

  const categories = Object.values(catMap)
    .sort((a, b) => b.totalKurus - a.totalKurus)
    .map((item) => ({
      ...item,
      sharePct:
        expenseKurus > 0
          ? Math.round((item.totalKurus / expenseKurus) * 100)
          : 0,
    }));

  // Son 6 ay trendi
  const monthNamesShort = [
    'Oca',
    'Şub',
    'Mar',
    'Nis',
    'May',
    'Haz',
    'Tem',
    'Ağu',
    'Eyl',
    'Eki',
    'Kas',
    'Ara',
  ];
  const monthlyTrend = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const mStart = new Date(now.getFullYear(), now.getMonth() - offset, 1, 0, 0, 0, 0);
    const mEnd = new Date(now.getFullYear(), now.getMonth() - offset + 1, 1, 0, 0, 0, 0);

    const mLedger = await db.getFirstAsync(
      `SELECT
         COALESCE(SUM(CASE WHEN type = 'income' THEN amount_kurus ELSE 0 END), 0) AS inc,
         COALESCE(SUM(CASE WHEN type = 'expense' AND category_key != 'kart_odeme' THEN amount_kurus ELSE 0 END), 0) AS exp
       FROM transactions
       WHERE transaction_date >= ? AND transaction_date < ?`,
      [mStart.toISOString(), mEnd.toISOString()]
    );

    const mCard = await db.getFirstAsync(
      `SELECT COALESCE(SUM(total_amount_kurus), 0) AS card_exp
       FROM card_transactions
       WHERE purchase_date >= ? AND purchase_date < ?`,
      [mStart.toISOString(), mEnd.toISOString()]
    );

    const mBillWallet = await db.getFirstAsync(
      `SELECT COALESCE(SUM(amount_kurus), 0) AS bill_exp
       FROM transactions
       WHERE type = 'expense' AND category_key = 'faturalar'
         AND transaction_date >= ? AND transaction_date < ?`,
      [mStart.toISOString(), mEnd.toISOString()]
    );

    const mBillCard = await db.getFirstAsync(
      `SELECT COALESCE(SUM(total_amount_kurus), 0) AS bill_card_exp
       FROM card_transactions
       WHERE category_key = 'faturalar'
         AND purchase_date >= ? AND purchase_date < ?`,
      [mStart.toISOString(), mEnd.toISOString()]
    );

    monthlyTrend.push({
      key: `${mStart.getFullYear()}-${mStart.getMonth() + 1}`,
      label: monthNamesShort[mStart.getMonth()],
      incomeKurus: mLedger?.inc || 0,
      expenseKurus: (mLedger?.exp || 0) + (mCard?.card_exp || 0),
      billKurus: (mBillWallet?.bill_exp || 0) + (mBillCard?.bill_card_exp || 0),
    });
  }

  // Seçili dönem fatura kırılımı (Su, Elektrik, Doğalgaz, Telefon, İnternet)
  const walletBillRows = await db.getAllAsync(
    `SELECT amount_kurus, bill_type, title, note
     FROM transactions
     WHERE type = 'expense'
       AND category_key = 'faturalar'
       AND transaction_date >= ? AND transaction_date < ?`,
    [startIso, endIso]
  );

  const cardBillRows = await db.getAllAsync(
    `SELECT total_amount_kurus AS amount_kurus, bill_type, title, note
     FROM card_transactions
     WHERE category_key = 'faturalar'
       AND purchase_date >= ? AND purchase_date < ?`,
    [startIso, endIso]
  );

  const billMap = {};
  for (const bt of BILL_TYPES) {
    billMap[bt.key] = {
      ...bt,
      totalKurus: 0,
      count: 0,
    };
  }

  let totalBillsKurus = 0;
  let otherBillsKurus = 0;

  for (const row of [...walletBillRows, ...cardBillRows]) {
    const amt = row.amount_kurus || 0;
    totalBillsKurus += amt;
    const inferred = inferBillType(row.bill_type, row.title, row.note);
    if (inferred && billMap[inferred]) {
      billMap[inferred].totalKurus += amt;
      billMap[inferred].count += 1;
    } else {
      otherBillsKurus += amt;
    }
  }

  const billItems = BILL_TYPES.map((bt) => {
    const entry = billMap[bt.key];
    return {
      ...entry,
      sharePct:
        totalBillsKurus > 0
          ? Math.round((entry.totalKurus / totalBillsKurus) * 100)
          : 0,
    };
  });

  const paidTypesCount = billItems.filter((item) => item.totalKurus > 0).length;

  return {
    incomeKurus,
    expenseKurus,
    netKurus,
    savingsRatePct,
    dailyAvgExpenseKurus,
    categories,
    monthlyTrend,
    bills: {
      totalKurus: totalBillsKurus,
      otherBillsKurus,
      paidTypesCount,
      items: billItems,
      monthlyTrend: monthlyTrend.map((m) => ({
        key: m.key,
        label: m.label,
        totalKurus: m.billKurus,
      })),
    },
  };
}

export async function resetAllAppData() {
  const db = await getDatabase();
  await db.withExclusiveTransactionAsync(async (txn) => {
    await txn.runAsync('DELETE FROM transactions');
    await txn.runAsync('DELETE FROM card_installments');
    await txn.runAsync('DELETE FROM card_transactions');
    await txn.runAsync('DELETE FROM credit_cards');
    await txn.runAsync('DELETE FROM loans');
    await txn.runAsync('DELETE FROM subscriptions');
    await txn.runAsync('DELETE FROM quick_buttons');

    await txn.runAsync(
      "UPDATE wallets SET balance_kurus = 0, scope = 'shared', include_in_net_worth = CASE WHEN slug = 'meal_card' OR type = 'meal_card' THEN 0 ELSE 1 END, updated_at = datetime('now')"
    );

    const resetSettings = [
      ['monthly_budget_limit_kurus', '2500000'],
      ['savings_goal_kurus', '5000000'],
      ['hide_balances', '0'],
      ['notify_prefs', JSON.stringify(DEFAULT_NOTIFY_PREFS)],
      ['quick_buttons_seeded', '1'],
    ];

    for (const [key, value] of resetSettings) {
      await txn.runAsync(
        `INSERT INTO app_settings (key, value) VALUES (?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
        [key, value]
      );
    }

    await seedDefaultQuickButtons(txn);
  });
}
