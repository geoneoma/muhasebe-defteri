import * as SQLite from 'expo-sqlite';

export const db = SQLite.openDatabaseSync('defter.db');

export function initDb() {
  db.execSync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS wallets(
      id TEXT PRIMARY KEY, name TEXT, type TEXT, balance REAL DEFAULT 0, sort INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS transactions(
      id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, kind TEXT,      -- expense | income | transfer
      amount REAL, wallet_id TEXT, to_wallet_id TEXT, category TEXT, note TEXT, by_who TEXT DEFAULT 'A');
    CREATE TABLE IF NOT EXISTS assets(                                   -- birikim satırları
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, unit TEXT,       -- TRY | USD | EUR | GRAM_ALTIN | FON
      qty REAL, try_value REAL);
    CREATE TABLE IF NOT EXISTS asset_snapshots(                          -- ay sonu değer geçmişi
      id INTEGER PRIMARY KEY AUTOINCREMENT, asset_id INTEGER, month TEXT, try_value REAL);
    CREATE TABLE IF NOT EXISTS templates(
      id INTEGER PRIMARY KEY AUTOINCREMENT, label TEXT, amount REAL, wallet_id TEXT, category TEXT, icon TEXT);
    CREATE TABLE IF NOT EXISTS cards(                                    -- kredi kartları
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, cut_day INTEGER, due_day INTEGER);
    CREATE TABLE IF NOT EXISTS installments(
      id INTEGER PRIMARY KEY AUTOINCREMENT, card_id INTEGER, title TEXT, total REAL, months INTEGER, start_ts INTEGER);
    CREATE TABLE IF NOT EXISTS subscriptions(
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, amount REAL, day INTEGER);
    CREATE TABLE IF NOT EXISTS habits(
      id INTEGER PRIMARY KEY AUTOINCREMENT, template_id INTEGER, hour INTEGER, minute INTEGER);
    CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);
  `);
  const n = db.getFirstSync('SELECT COUNT(*) AS n FROM wallets').n;
  if (n === 0) {
    const w = db.prepareSync('INSERT INTO wallets(id,name,type,balance,sort) VALUES(?,?,?,?,?)');
    [['bank', 'Banka', 'bank', 0, 1], ['cash', 'Nakit', 'cash', 0, 2],
     ['meal', 'Yemek Kartı', 'meal', 0, 3], ['saving', 'Birikim', 'saving', 0, 4]]
      .forEach((r) => w.executeSync(r));
    const t = db.prepareSync('INSERT INTO templates(label,amount,wallet_id,category,icon) VALUES(?,?,?,?,?)');
    [['Kahve', 120, 'bank', 'Kahve', 'coffee'], ['Ulaşım', 60, 'bank', 'Ulaşım', 'bus'],
     ['Öğle', 250, 'meal', 'Yemek', 'silverware-fork-knife']].forEach((r) => t.executeSync(r));
    setSetting('salary_day', '15'); setSetting('fixed_total', '0'); setSetting('goals_total', '0');
    setSetting('meal_daily_split', '1');
  }
}

export const getSetting = (k, d = '') => db.getFirstSync('SELECT value FROM settings WHERE key=?', [k])?.value ?? d;
export const setSetting = (k, v) => db.runSync('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)', [k, String(v)]);

export const wallets = () => db.getAllSync('SELECT * FROM wallets ORDER BY sort');
export const recent = (n = 15) => db.getAllSync('SELECT * FROM transactions ORDER BY ts DESC LIMIT ?', [n]);
export const templates = () => db.getAllSync('SELECT * FROM templates');

// Birikim cüzdanının bakiyesi = varlık satırlarının TL değeri toplamı
export function savingTotal() {
  return db.getFirstSync('SELECT COALESCE(SUM(try_value),0) AS s FROM assets').s;
}

// Gider/gelir/virman — virman harcama SAYILMAZ (kind='transfer').
export function addTx({ kind, amount, wallet_id, to_wallet_id = null, category = '', note = '', ts = Date.now() }) {
  db.withTransactionSync(() => {
    db.runSync('INSERT INTO transactions(ts,kind,amount,wallet_id,to_wallet_id,category,note) VALUES(?,?,?,?,?,?,?)',
      [ts, kind, amount, wallet_id, to_wallet_id, category, note]);
    if (kind === 'expense') bump(wallet_id, -amount);
    if (kind === 'income') bump(wallet_id, amount);
    if (kind === 'transfer') { bump(wallet_id, -amount); bump(to_wallet_id, amount); }
  });
}
function bump(id, delta) {
  if (id === 'saving') return; // birikim assets tablosundan hesaplanır
  db.runSync('UPDATE wallets SET balance = balance + ? WHERE id = ?', [delta, id]);
}

// Bankadan birikime aktarım: 100 USD → TL karşılığı sorulur, bankadan düşer, assets'e eklenir.
export function moveToSavings({ name, unit, qty, tryValue }) {
  db.withTransactionSync(() => {
    db.runSync('UPDATE wallets SET balance = balance - ? WHERE id = ?', [tryValue, 'bank']);
    const row = db.getFirstSync('SELECT id FROM assets WHERE name=? AND unit=?', [name, unit]);
    if (row) db.runSync('UPDATE assets SET qty=qty+?, try_value=try_value+? WHERE id=?', [qty, tryValue, row.id]);
    else db.runSync('INSERT INTO assets(name,unit,qty,try_value) VALUES(?,?,?,?)', [name, unit, qty, tryValue]);
    db.runSync('INSERT INTO transactions(ts,kind,amount,wallet_id,to_wallet_id,category,note) VALUES(?,?,?,?,?,?,?)',
      [Date.now(), 'transfer', tryValue, 'bank', 'saving', 'Birikim', `${qty} ${unit}`]);
  });
}

// Ay sonu: TL dışı varlıkların güncel TL değerini girince anlık görüntü kaydedilir.
export function saveSnapshot(assetId, month, tryValue) {
  db.runSync('INSERT INTO asset_snapshots(asset_id,month,try_value) VALUES(?,?,?)', [assetId, month, tryValue]);
  db.runSync('UPDATE assets SET try_value=? WHERE id=?', [tryValue, assetId]);
}
export function lastChange(assetId) {
  const r = db.getAllSync('SELECT try_value FROM asset_snapshots WHERE asset_id=? ORDER BY id DESC LIMIT 2', [assetId]);
  if (r.length < 2 || !r[1].try_value) return null;
  return ((r[0].try_value - r[1].try_value) / r[1].try_value) * 100; // yüzde
}

// Bakiye ayarla (başlangıç bakiyesi / düzeltme). Gider veya gelir SAYILMAZ, kind='adjust'.
export function setBalance(wallet_id, newBalance) {
  const cur = db.getFirstSync('SELECT balance FROM wallets WHERE id=?', [wallet_id]).balance;
  db.withTransactionSync(() => {
    db.runSync('UPDATE wallets SET balance=? WHERE id=?', [newBalance, wallet_id]);
    db.runSync('INSERT INTO transactions(ts,kind,amount,wallet_id,category,note) VALUES(?,?,?,?,?,?)',
      [Date.now(), 'adjust', newBalance - cur, wallet_id, 'Bakiye düzeltme', '']);
  });
}

// ---- Rapor / varlık yardımcıları ----
export function assetsList() {
  return db.getAllSync('SELECT * FROM assets ORDER BY id').map((a) => ({ ...a, change: lastChange(a.id) }));
}
// Ay sonu güncel TL değeri girilince: ilk seferde başlangıç değeri de kaydedilir ki değişim % hesaplanabilsin.
export function updateAssetValue(id, v) {
  const month = new Date().toISOString().slice(0, 7);
  db.withTransactionSync(() => {
    const n = db.getFirstSync('SELECT COUNT(*) AS n FROM asset_snapshots WHERE asset_id=?', [id]).n;
    if (n === 0) {
      const cur = db.getFirstSync('SELECT try_value FROM assets WHERE id=?', [id]).try_value;
      db.runSync('INSERT INTO asset_snapshots(asset_id,month,try_value) VALUES(?,?,?)', [id, 'baslangic', cur]);
    }
    db.runSync('INSERT INTO asset_snapshots(asset_id,month,try_value) VALUES(?,?,?)', [id, month, v]);
    db.runSync('UPDATE assets SET try_value=? WHERE id=?', [v, id]);
  });
}
export const categoryTotals = (since) =>
  db.getAllSync("SELECT category, SUM(amount) AS total FROM transactions WHERE kind='expense' AND ts>=? GROUP BY category ORDER BY total DESC", [since]);
export const periodSum = (kind, since) =>
  db.getFirstSync('SELECT COALESCE(SUM(amount),0) AS s FROM transactions WHERE kind=? AND ts>=?', [kind, since]).s;
export function noSpendStreak() {
  const last = db.getFirstSync("SELECT MAX(ts) AS t FROM transactions WHERE kind='expense'").t;
  const first = db.getFirstSync('SELECT MIN(ts) AS t FROM transactions').t;
  const ref = last ?? first;
  if (!ref) return 0;
  const d0 = new Date(ref); d0.setHours(0, 0, 0, 0);
  const d1 = new Date(); d1.setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((d1 - d0) / 86400000));
}

// ---- Kartlar, taksitler, abonelikler, alışkanlıklar ----
export const cardsList = () => db.getAllSync('SELECT * FROM cards ORDER BY id');
export const addCard = (name, cut, due) => db.runSync('INSERT INTO cards(name,cut_day,due_day) VALUES(?,?,?)', [name, cut, due]);
export const installmentsOf = (cardId) => db.getAllSync('SELECT * FROM installments WHERE card_id=? ORDER BY id DESC', [cardId]);
export const addInstallment = (cardId, title, total, months) =>
  db.runSync('INSERT INTO installments(card_id,title,total,months,start_ts) VALUES(?,?,?,?,?)', [cardId, title, total, months, Date.now()]);
export const subsList = () => db.getAllSync('SELECT * FROM subscriptions ORDER BY day');
export const addSub = (name, amount, day) => db.runSync('INSERT INTO subscriptions(name,amount,day) VALUES(?,?,?)', [name, amount, day]);
export const habitsList = () => db.getAllSync('SELECT h.*, t.label, t.amount, t.category FROM habits h LEFT JOIN templates t ON t.id=h.template_id ORDER BY h.hour,h.minute');
export const addHabit = (tid, h, m) => db.runSync('INSERT INTO habits(template_id,hour,minute) VALUES(?,?,?)', [tid, h, m]);
export const templateById = (id) => db.getFirstSync('SELECT * FROM templates WHERE id=?', [id]);
const DEL = ['cards', 'installments', 'subscriptions', 'habits'];
export const delRow = (table, id) => { if (DEL.includes(table)) db.runSync(`DELETE FROM ${table} WHERE id=?`, [id]); };
export const hasForeignAssets = () => db.getFirstSync("SELECT COUNT(*) AS n FROM assets WHERE unit!='TRY'").n > 0;
