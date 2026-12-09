import * as SQLite from 'expo-sqlite';
import { DEFAULT_NOTIFY_PREFS } from '../notify/planner';

const DB_NAME = 'muhasebe_defteri.db';

let dbPromise = null;

export async function seedDefaultQuickButtons(db) {
  const bankWallet = await db.getFirstAsync(
    "SELECT id FROM wallets WHERE slug = 'bank'"
  );
  const cashWallet = await db.getFirstAsync(
    "SELECT id FROM wallets WHERE slug = 'cash'"
  );
  const mealWallet = await db.getFirstAsync(
    "SELECT id FROM wallets WHERE slug = 'meal_card'"
  );

  const defaultQuickButtons = [
    {
      slug: 'kahve',
      label: 'Kahve',
      icon: 'coffee-outline',
      type: 'expense',
      amountKurus: 12000,
      categoryKey: 'yemek',
      defaultWalletId: bankWallet?.id || null,
      defaultTargetWalletId: null,
      askPaymentMethod: 1,
      sortOrder: 1,
    },
    {
      slug: 'ogle_yemegi',
      label: 'Öğle Yemeği',
      icon: 'silverware-fork-knife',
      type: 'expense',
      amountKurus: 28000,
      categoryKey: 'yemek',
      defaultWalletId: mealWallet?.id || bankWallet?.id || null,
      defaultTargetWalletId: null,
      askPaymentMethod: 1,
      sortOrder: 2,
    },
    {
      slug: 'ulasim',
      label: 'Ulaşım',
      icon: 'bus',
      type: 'expense',
      amountKurus: 4500,
      categoryKey: 'ulasim',
      defaultWalletId: bankWallet?.id || null,
      defaultTargetWalletId: null,
      askPaymentMethod: 1,
      sortOrder: 3,
    },
    {
      slug: 'market',
      label: 'Market',
      icon: 'cart-outline',
      type: 'expense',
      amountKurus: 50000,
      categoryKey: 'market',
      defaultWalletId: bankWallet?.id || null,
      defaultTargetWalletId: null,
      askPaymentMethod: 1,
      sortOrder: 4,
    },
    {
      slug: 'atm_nakit',
      label: 'ATM Nakit',
      icon: 'cash-fast',
      type: 'transfer',
      amountKurus: 100000,
      categoryKey: 'virman',
      defaultWalletId: bankWallet?.id || null,
      defaultTargetWalletId: cashWallet?.id || null,
      askPaymentMethod: 0,
      sortOrder: 5,
    },
    {
      slug: 'fatura',
      label: 'Fatura',
      icon: 'receipt-text-outline',
      type: 'expense',
      amountKurus: 0,
      categoryKey: 'faturalar',
      defaultWalletId: bankWallet?.id || null,
      defaultTargetWalletId: null,
      askPaymentMethod: 1,
      sortOrder: 6,
    },
  ];

  for (const btn of defaultQuickButtons) {
    await db.runAsync(
      `INSERT OR IGNORE INTO quick_buttons
        (slug, label, icon, type, amount_kurus, category_key, default_wallet_id, default_target_wallet_id, ask_payment_method, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        btn.slug,
        btn.label,
        btn.icon,
        btn.type,
        btn.amountKurus,
        btn.categoryKey,
        btn.defaultWalletId,
        btn.defaultTargetWalletId,
        btn.askPaymentMethod,
        btn.sortOrder,
      ]
    );
  }
}

async function ensureColumn(db, tableName, columnName, definitionSql) {
  const columns = await db.getAllAsync(`PRAGMA table_info(${tableName})`);
  const exists = columns.some((col) => col.name === columnName);
  if (!exists) {
    await db.execAsync(
      `ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definitionSql}`
    );
  }
}

async function initializeSchema(db) {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS wallets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      scope TEXT NOT NULL DEFAULT 'shared' CHECK(scope IN ('personal', 'shared')),
      balance_kurus INTEGER NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'TRY',
      icon TEXT NOT NULL,
      color_key TEXT NOT NULL,
      include_in_net_worth INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_archived INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL CHECK(type IN ('income', 'expense', 'transfer', 'adjustment')),
      amount_kurus INTEGER NOT NULL CHECK(amount_kurus > 0),
      delta_kurus INTEGER NOT NULL,
      wallet_id INTEGER NOT NULL,
      target_wallet_id INTEGER,
      category_key TEXT NOT NULL,
      bill_type TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      transaction_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (wallet_id) REFERENCES wallets(id) ON DELETE RESTRICT,
      FOREIGN KEY (target_wallet_id) REFERENCES wallets(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_transactions_date
      ON transactions(transaction_date DESC, id DESC);

    CREATE INDEX IF NOT EXISTS idx_transactions_wallet
      ON transactions(wallet_id);

    CREATE INDEX IF NOT EXISTS idx_transactions_target_wallet
      ON transactions(target_wallet_id);

    CREATE TABLE IF NOT EXISTS credit_cards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      credit_limit_kurus INTEGER NOT NULL DEFAULT 0,
      cutoff_day INTEGER NOT NULL DEFAULT 15,
      due_day INTEGER NOT NULL DEFAULT 25,
      color_key TEXT NOT NULL DEFAULT 'bank',
      is_archived INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS card_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      card_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      category_key TEXT NOT NULL DEFAULT 'diger',
      bill_type TEXT NOT NULL DEFAULT '',
      total_amount_kurus INTEGER NOT NULL CHECK(total_amount_kurus > 0),
      installment_count INTEGER NOT NULL DEFAULT 1,
      purchase_date TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (card_id) REFERENCES credit_cards(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS card_installments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      card_transaction_id INTEGER NOT NULL,
      card_id INTEGER NOT NULL,
      installment_no INTEGER NOT NULL,
      total_installments INTEGER NOT NULL,
      amount_kurus INTEGER NOT NULL CHECK(amount_kurus > 0),
      statement_year INTEGER NOT NULL,
      statement_month INTEGER NOT NULL,
      due_date TEXT NOT NULL,
      is_paid INTEGER NOT NULL DEFAULT 0,
      paid_at TEXT,
      paid_wallet_id INTEGER,
      linked_transaction_id INTEGER,
      FOREIGN KEY (card_transaction_id) REFERENCES card_transactions(id) ON DELETE CASCADE,
      FOREIGN KEY (card_id) REFERENCES credit_cards(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS loans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      bank_name TEXT NOT NULL DEFAULT '',
      monthly_payment_kurus INTEGER NOT NULL CHECK(monthly_payment_kurus > 0),
      total_installments INTEGER NOT NULL CHECK(total_installments > 0),
      paid_installments INTEGER NOT NULL DEFAULT 0,
      payment_day INTEGER NOT NULL DEFAULT 15,
      start_date TEXT NOT NULL,
      wallet_id INTEGER,
      note TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (wallet_id) REFERENCES wallets(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      amount_kurus INTEGER NOT NULL CHECK(amount_kurus > 0),
      billing_cycle TEXT NOT NULL DEFAULT 'monthly' CHECK(billing_cycle IN ('monthly', 'yearly')),
      billing_day INTEGER NOT NULL DEFAULT 1,
      category_key TEXT NOT NULL DEFAULT 'abonelik',
      payment_method_type TEXT NOT NULL DEFAULT 'wallet' CHECK(payment_method_type IN ('wallet', 'card')),
      wallet_id INTEGER,
      card_id INTEGER,
      is_active INTEGER NOT NULL DEFAULT 1,
      last_paid_month TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (wallet_id) REFERENCES wallets(id) ON DELETE SET NULL,
      FOREIGN KEY (card_id) REFERENCES credit_cards(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS quick_buttons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      label TEXT NOT NULL,
      icon TEXT NOT NULL DEFAULT 'flash-outline',
      type TEXT NOT NULL DEFAULT 'expense' CHECK(type IN ('income', 'expense', 'transfer')),
      amount_kurus INTEGER NOT NULL DEFAULT 0,
      category_key TEXT NOT NULL DEFAULT 'diger',
      default_wallet_id INTEGER,
      default_target_wallet_id INTEGER,
      ask_payment_method INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE INDEX IF NOT EXISTS idx_card_installments_period
      ON card_installments(card_id, is_paid, statement_year, statement_month);

    CREATE INDEX IF NOT EXISTS idx_card_installments_due
      ON card_installments(due_date);

    CREATE INDEX IF NOT EXISTS idx_subscriptions_active
      ON subscriptions(is_active, billing_day);
  `);

  await ensureColumn(db, 'transactions', 'bill_type', "TEXT NOT NULL DEFAULT ''");
  await ensureColumn(db, 'card_transactions', 'bill_type', "TEXT NOT NULL DEFAULT ''");

  const defaultWallets = [
    {
      slug: 'bank',
      name: 'Banka',
      type: 'bank',
      scope: 'shared',
      icon: 'bank-outline',
      colorKey: 'bank',
      includeInNetWorth: 1,
      sortOrder: 1,
    },
    {
      slug: 'cash',
      name: 'Nakit',
      type: 'cash',
      scope: 'shared',
      icon: 'cash',
      colorKey: 'cash',
      includeInNetWorth: 1,
      sortOrder: 2,
    },
    {
      slug: 'meal_card',
      name: 'Yemek Kartı',
      type: 'meal_card',
      scope: 'shared',
      icon: 'silverware-fork-knife',
      colorKey: 'mealCard',
      includeInNetWorth: 0,
      sortOrder: 3,
    },
    {
      slug: 'savings',
      name: 'Birikim',
      type: 'savings',
      scope: 'shared',
      icon: 'piggy-bank-outline',
      colorKey: 'savings',
      includeInNetWorth: 1,
      sortOrder: 4,
    },
  ];

  for (const wallet of defaultWallets) {
    await db.runAsync(
      `INSERT OR IGNORE INTO wallets
        (slug, name, type, scope, balance_kurus, currency, icon, color_key, include_in_net_worth, sort_order)
       VALUES (?, ?, ?, ?, 0, 'TRY', ?, ?, ?, ?)`,
      [
        wallet.slug,
        wallet.name,
        wallet.type,
        wallet.scope,
        wallet.icon,
        wallet.colorKey,
        wallet.includeInNetWorth,
        wallet.sortOrder,
      ]
    );
  }

  await db.runAsync(
    "UPDATE wallets SET include_in_net_worth = 0 WHERE slug = 'meal_card' OR type = 'meal_card'"
  );

  const defaultSettings = [
    ['theme_mode', 'dark'],
    ['sound_enabled', '1'],
    ['hide_balances', '0'],
    ['notify_prefs', JSON.stringify(DEFAULT_NOTIFY_PREFS)],
    ['schema_version', '4'],
    ['monthly_budget_limit_kurus', '2500000'],
    ['savings_goal_kurus', '5000000'],
    ['quick_buttons_seeded', '0'],
    ['rpg_bridge_last_sync_at', ''],
  ];

  for (const [key, value] of defaultSettings) {
    await db.runAsync(
      'INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)',
      [key, value]
    );
  }

  await db.runAsync(
    "UPDATE app_settings SET value = '4' WHERE key = 'schema_version'"
  );

  const seededRow = await db.getFirstAsync(
    "SELECT value FROM app_settings WHERE key = 'quick_buttons_seeded'"
  );

  if (!seededRow || seededRow.value !== '1') {
    await seedDefaultQuickButtons(db);

    await db.runAsync(
      "INSERT OR REPLACE INTO app_settings (key, value) VALUES ('quick_buttons_seeded', '1')"
    );
  }
}

export async function getDatabase() {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await initializeSchema(db);
      return db;
    })().catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}
