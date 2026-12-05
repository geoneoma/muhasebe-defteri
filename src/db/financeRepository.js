import { getDatabase } from './database';

export async function getSetting(key, fallback = null) {
  const db = await getDatabase();
  const row = await db.getFirstAsync(
    'SELECT value FROM app_settings WHERE key = ?',
    [key]
  );
  return row ? row.value : fallback;
}

export async function setSetting(key, value) {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO app_settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [key, String(value)]
  );
}

export async function getAllSettings() {
  const db = await getDatabase();
  const rows = await db.getAllAsync('SELECT key, value FROM app_settings');
  const map = {};
  for (const row of rows) {
    map[row.key] = row.value;
  }
  return map;
}

export async function getWallets() {
  const db = await getDatabase();
  return db.getAllAsync(
    `SELECT
       id,
       slug,
       name,
       type,
       scope,
       balance_kurus,
       currency,
       icon,
       color_key,
       include_in_net_worth,
       sort_order,
       created_at,
       updated_at
     FROM wallets
     WHERE is_archived = 0
     ORDER BY sort_order ASC, id ASC`
  );
}

export async function getRecentTransactions({
  limit = 120,
  walletId = null,
  type = null,
} = {}) {
  const db = await getDatabase();
  const conditions = [];
  const params = [];

  if (walletId !== null && walletId !== undefined) {
    conditions.push('(t.wallet_id = ? OR t.target_wallet_id = ?)');
    params.push(walletId, walletId);
  }

  if (type) {
    conditions.push('t.type = ?');
    params.push(type);
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  params.push(limit);

  return db.getAllAsync(
    `SELECT
       t.id,
       t.type,
       t.amount_kurus,
       t.delta_kurus,
       t.wallet_id,
       t.target_wallet_id,
       t.category_key,
       t.bill_type,
       t.title,
       t.note,
       t.transaction_date,
       t.created_at,
       w.name AS wallet_name,
       w.color_key AS wallet_color_key,
       w.icon AS wallet_icon,
       tw.name AS target_wallet_name,
       tw.color_key AS target_wallet_color_key,
       tw.icon AS target_wallet_icon
     FROM transactions t
     INNER JOIN wallets w ON w.id = t.wallet_id
     LEFT JOIN wallets tw ON tw.id = t.target_wallet_id
     ${whereClause}
     ORDER BY t.transaction_date DESC, t.id DESC
     LIMIT ?`,
    params
  );
}

export async function getMonthlyStats(year, month) {
  const db = await getDatabase();
  const paddedMonth = String(month).padStart(2, '0');
  const startIso = `${year}-${paddedMonth}-01T00:00:00.000`;
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  const endIso = `${nextYear}-${String(nextMonth).padStart(2, '0')}-01T00:00:00.000`;

  const row = await db.getFirstAsync(
    `SELECT
       COALESCE(SUM(CASE WHEN type = 'income' THEN amount_kurus ELSE 0 END), 0) AS income_kurus,
       COALESCE(SUM(CASE WHEN type = 'expense' THEN amount_kurus ELSE 0 END), 0) AS expense_kurus,
       COALESCE(SUM(CASE WHEN type = 'transfer' THEN 1 ELSE 0 END), 0) AS transfer_count,
       COUNT(*) AS total_count
     FROM transactions
     WHERE transaction_date >= ? AND transaction_date < ?`,
    [startIso, endIso]
  );

  return {
    incomeKurus: row?.income_kurus || 0,
    expenseKurus: row?.expense_kurus || 0,
    transferCount: row?.transfer_count || 0,
    totalCount: row?.total_count || 0,
  };
}

export async function addIncomeOrExpense({
  type,
  walletId,
  amountKurus,
  categoryKey,
  billType = '',
  title,
  note = '',
  transactionDate,
}) {
  if (type !== 'income' && type !== 'expense') {
    throw new Error('Geçersiz işlem türü.');
  }
  if (!Number.isInteger(amountKurus) || amountKurus <= 0) {
    throw new Error('Tutar sıfırdan büyük olmalıdır.');
  }

  const db = await getDatabase();
  const delta = type === 'income' ? amountKurus : -amountKurus;
  const txDate = transactionDate || new Date().toISOString();
  const cleanTitle = (title || '').trim() || (type === 'income' ? 'Gelir' : 'Gider');
  const cleanNote = (note || '').trim();
  const cleanBillType = (billType || '').trim();

  await db.withExclusiveTransactionAsync(async (txn) => {
    const wallet = await txn.getFirstAsync(
      'SELECT id FROM wallets WHERE id = ? AND is_archived = 0',
      [walletId]
    );
    if (!wallet) {
      throw new Error('Seçili cüzdan bulunamadı.');
    }

    await txn.runAsync(
      `INSERT INTO transactions
        (type, amount_kurus, delta_kurus, wallet_id, target_wallet_id, category_key, bill_type, title, note, transaction_date)
       VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, ?)`,
      [
        type,
        amountKurus,
        delta,
        walletId,
        categoryKey || (type === 'income' ? 'diger_gelir' : 'diger'),
        cleanBillType,
        cleanTitle,
        cleanNote,
        txDate,
      ]
    );

    await txn.runAsync(
      `UPDATE wallets
       SET balance_kurus = balance_kurus + ?, updated_at = datetime('now')
       WHERE id = ?`,
      [delta, walletId]
    );
  });
}

export async function addTransfer({
  sourceWalletId,
  targetWalletId,
  amountKurus,
  title = '',
  note = '',
  transactionDate,
}) {
  if (!sourceWalletId || !targetWalletId || sourceWalletId === targetWalletId) {
    throw new Error('Kaynak ve hedef cüzdan farklı olmalıdır.');
  }
  if (!Number.isInteger(amountKurus) || amountKurus <= 0) {
    throw new Error('Virman tutarı sıfırdan büyük olmalıdır.');
  }

  const db = await getDatabase();
  const txDate = transactionDate || new Date().toISOString();
  const cleanNote = (note || '').trim();

  await db.withExclusiveTransactionAsync(async (txn) => {
    const sourceWallet = await txn.getFirstAsync(
      'SELECT id, name FROM wallets WHERE id = ? AND is_archived = 0',
      [sourceWalletId]
    );
    const targetWallet = await txn.getFirstAsync(
      'SELECT id, name FROM wallets WHERE id = ? AND is_archived = 0',
      [targetWalletId]
    );
    if (!sourceWallet || !targetWallet) {
      throw new Error('Virman cüzdanları bulunamadı.');
    }

    const cleanTitle =
      (title || '').trim() || `${sourceWallet.name} → ${targetWallet.name}`;

    await txn.runAsync(
      `INSERT INTO transactions
        (type, amount_kurus, delta_kurus, wallet_id, target_wallet_id, category_key, title, note, transaction_date)
       VALUES ('transfer', ?, ?, ?, ?, 'virman', ?, ?, ?)`,
      [
        amountKurus,
        -amountKurus,
        sourceWalletId,
        targetWalletId,
        cleanTitle,
        cleanNote,
        txDate,
      ]
    );

    await txn.runAsync(
      `UPDATE wallets
       SET balance_kurus = balance_kurus - ?, updated_at = datetime('now')
       WHERE id = ?`,
      [amountKurus, sourceWalletId]
    );

    await txn.runAsync(
      `UPDATE wallets
       SET balance_kurus = balance_kurus + ?, updated_at = datetime('now')
       WHERE id = ?`,
      [amountKurus, targetWalletId]
    );
  });
}

export async function adjustWalletBalance({
  walletId,
  newBalanceKurus,
  note = '',
}) {
  if (!Number.isInteger(newBalanceKurus)) {
    throw new Error('Geçerli bir bakiye giriniz.');
  }

  const db = await getDatabase();
  const cleanNote = (note || '').trim();
  let changed = false;

  await db.withExclusiveTransactionAsync(async (txn) => {
    const wallet = await txn.getFirstAsync(
      'SELECT id, name, balance_kurus FROM wallets WHERE id = ? AND is_archived = 0',
      [walletId]
    );
    if (!wallet) {
      throw new Error('Cüzdan bulunamadı.');
    }

    const delta = newBalanceKurus - wallet.balance_kurus;
    if (delta === 0) {
      return;
    }

    changed = true;
    const txDate = new Date().toISOString();
    await txn.runAsync(
      `INSERT INTO transactions
        (type, amount_kurus, delta_kurus, wallet_id, target_wallet_id, category_key, title, note, transaction_date)
       VALUES ('adjustment', ?, ?, ?, NULL, 'bakiye_duzeltme', ?, ?, ?)`,
      [
        Math.abs(delta),
        delta,
        walletId,
        'Bakiye Düzeltme',
        cleanNote || `${wallet.name} güncel sayım`,
        txDate,
      ]
    );

    await txn.runAsync(
      `UPDATE wallets
       SET balance_kurus = ?, updated_at = datetime('now')
       WHERE id = ?`,
      [newBalanceKurus, walletId]
    );
  });

  return { changed };
}

export async function deleteTransaction(transactionId) {
  const db = await getDatabase();
  let deletedMeta = null;

  await db.withExclusiveTransactionAsync(async (txn) => {
    const tx = await txn.getFirstAsync(
      `SELECT id, type, amount_kurus, delta_kurus, wallet_id, target_wallet_id
       FROM transactions
       WHERE id = ?`,
      [transactionId]
    );

    if (!tx) {
      throw new Error('Silinecek işlem bulunamadı.');
    }

    deletedMeta = {
      walletId: tx.wallet_id,
      targetWalletId: tx.target_wallet_id,
    };

    if (tx.type === 'transfer') {
      await txn.runAsync(
        `UPDATE wallets
         SET balance_kurus = balance_kurus + ?, updated_at = datetime('now')
         WHERE id = ?`,
        [tx.amount_kurus, tx.wallet_id]
      );
      if (tx.target_wallet_id) {
        await txn.runAsync(
          `UPDATE wallets
           SET balance_kurus = balance_kurus - ?, updated_at = datetime('now')
           WHERE id = ?`,
          [tx.amount_kurus, tx.target_wallet_id]
        );
      }
    } else {
      await txn.runAsync(
        `UPDATE wallets
         SET balance_kurus = balance_kurus - ?, updated_at = datetime('now')
         WHERE id = ?`,
        [tx.delta_kurus, tx.wallet_id]
      );
    }

    await txn.runAsync('DELETE FROM transactions WHERE id = ?', [transactionId]);
  });

  return deletedMeta;
}

/**
 * Computes current total TRY balance and current calendar-month net TRY change
 * across all active TRY savings wallets.
 */
export async function getTotalSavingsSummary(now = new Date()) {
  const db = await getDatabase();
  const savingsWallets = await db.getAllAsync(
    `SELECT id, slug, name, type, balance_kurus, currency
     FROM wallets
     WHERE is_archived = 0
       AND (LOWER(type) = 'savings' OR LOWER(slug) = 'savings')
       AND UPPER(currency) = 'TRY'`
  );

  let totalSavingsKurus = 0;
  for (const w of savingsWallets) {
    totalSavingsKurus += w.balance_kurus || 0;
  }

  let monthlyNetSavingsKurus = 0;

  if (savingsWallets.length > 0) {
    const startIso = new Date(
      now.getFullYear(),
      now.getMonth(),
      1,
      0,
      0,
      0,
      0
    ).toISOString();
    const endIso = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      1,
      0,
      0,
      0,
      0
    ).toISOString();

    const savingsWalletIds = savingsWallets.map((w) => w.id);
    const savingsIdSet = new Set(savingsWalletIds);
    const placeholders = savingsWalletIds.map(() => '?').join(', ');

    const monthlyTxs = await db.getAllAsync(
      `SELECT type, amount_kurus, delta_kurus, wallet_id, target_wallet_id
       FROM transactions
       WHERE transaction_date >= ? AND transaction_date < ?
         AND (wallet_id IN (${placeholders}) OR target_wallet_id IN (${placeholders}))`,
      [startIso, endIso, ...savingsWalletIds, ...savingsWalletIds]
    );

    for (const tx of monthlyTxs) {
      if (tx.type === 'transfer') {
        if (savingsIdSet.has(tx.target_wallet_id)) {
          monthlyNetSavingsKurus += tx.amount_kurus || 0;
        }
        if (savingsIdSet.has(tx.wallet_id)) {
          monthlyNetSavingsKurus -= tx.amount_kurus || 0;
        }
      } else if (savingsIdSet.has(tx.wallet_id)) {
        monthlyNetSavingsKurus += tx.delta_kurus || 0;
      }
    }
  }

  const totalSavingsTRY = Number((totalSavingsKurus / 100).toFixed(2));
  const monthlyNetSavingsTRY = Number((monthlyNetSavingsKurus / 100).toFixed(2));

  return {
    totalSavingsTRY,
    monthlyNetSavingsTRY,
    totalSavingsKurus,
    monthlyNetSavingsKurus,
    walletCount: savingsWallets.length,
  };
}

export async function updateWalletScope(walletId, scope) {
  if (scope !== 'shared' && scope !== 'personal') {
    throw new Error('Geçersiz kapsam değeri.');
  }
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE wallets
     SET scope = ?, updated_at = datetime('now')
     WHERE id = ?`,
    [scope, walletId]
  );
}
