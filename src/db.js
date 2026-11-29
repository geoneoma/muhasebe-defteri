import * as SQLite from 'expo-sqlite';

export const db = SQLite.openDatabaseSync('defter.db');

function addCol(table, col, def) {
  const cols = db.getAllSync(`PRAGMA table_info(${table})`).map((r) => r.name);
  if (!cols.includes(col)) db.execSync(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
}

export function initDb() {
  db.execSync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS wallets(
      id TEXT PRIMARY KEY, name TEXT, type TEXT, balance REAL DEFAULT 0, sort INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS transactions(
      id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, kind TEXT,
      amount REAL, wallet_id TEXT, to_wallet_id TEXT, category TEXT, note TEXT, by_who TEXT DEFAULT 'A');
    CREATE TABLE IF NOT EXISTS assets(
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, unit TEXT, qty REAL, try_value REAL);
    CREATE TABLE IF NOT EXISTS asset_snapshots(
      id INTEGER PRIMARY KEY AUTOINCREMENT, asset_id INTEGER, month TEXT, try_value REAL);
    CREATE TABLE IF NOT EXISTS templates(
      id INTEGER PRIMARY KEY AUTOINCREMENT, label TEXT, amount REAL, wallet_id TEXT, category TEXT, icon TEXT);
    CREATE TABLE IF NOT EXISTS cards(
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, cut_day INTEGER, due_day INTEGER);
    CREATE TABLE IF NOT EXISTS installments(
      id INTEGER PRIMARY KEY AUTOINCREMENT, card_id INTEGER, title TEXT, total REAL, months INTEGER, start_ts INTEGER);
    CREATE TABLE IF NOT EXISTS subscriptions(
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, amount REAL, day INTEGER);
    CREATE TABLE IF NOT EXISTS habits(
      id INTEGER PRIMARY KEY AUTOINCREMENT, template_id INTEGER, hour INTEGER, minute INTEGER);
    CREATE TABLE IF NOT EXISTS loans(
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, monthly REAL, rem0 INTEGER, start_ts INTEGER, pay_day INTEGER);
    CREATE TABLE IF NOT EXISTS ledger(
      id INTEGER PRIMARY KEY AUTOINCREMENT, person TEXT, amount REAL, dir TEXT, note TEXT, ts INTEGER, settled INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);
  `);
  addCol('transactions', 'inst_id', 'INTEGER');
  addCol('transactions', 'asset_id', 'INTEGER');
  addCol('transactions', 'asset_qty', 'REAL');
  addCol('transactions', 'ledger_id', 'INTEGER');
  addCol('templates', 'sort', 'INTEGER DEFAULT 0');
  addCol('cards', 'debt', 'REAL DEFAULT 0');
  addCol('cards', 'limit_amt', 'REAL DEFAULT 0');

  const n = db.getFirstSync('SELECT COUNT(*) AS n FROM wallets').n;
  if (n === 0) {
    const w = db.prepareSync('INSERT INTO wallets(id,name,type,balance,sort) VALUES(?,?,?,?,?)');
    [['bank', 'Banka', 'bank', 0, 1], ['cash', 'Nakit', 'cash', 0, 2],
     ['meal', 'Yemek Kartı', 'meal', 0, 3], ['saving', 'Birikim', 'saving', 0, 4]].forEach((r) => w.executeSync(r));
    const t = db.prepareSync('INSERT INTO templates(label,amount,wallet_id,category,icon) VALUES(?,?,?,?,?)');
    [['Kahve', 120, 'bank', 'Kahve', 'coffee'], ['Ulaşım', 60, 'bank', 'Ulaşım', 'bus'],
     ['Öğle', 250, 'meal', 'Yemek', 'silverware-fork-knife']].forEach((r) => t.executeSync(r));
    setSetting('salary_day', '15'); setSetting('fixed_total', '0'); setSetting('goals_total', '0');
  }
}

// Her şeyi sil ve sıfırdan başlat
export function resetAll() {
  ['wallets', 'transactions', 'assets', 'asset_snapshots', 'templates', 'cards', 'installments',
    'subscriptions', 'habits', 'loans', 'ledger', 'settings'].forEach((t) => db.execSync(`DROP TABLE IF EXISTS ${t}`));
  initDb();
}

export const getSetting = (k, d = '') => db.getFirstSync('SELECT value FROM settings WHERE key=?', [k])?.value ?? d;
export const setSetting = (k, v) => db.runSync('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)', [k, String(v)]);

export const wallets = () => db.getAllSync('SELECT * FROM wallets ORDER BY sort');
export const recent = (n = 15) => db.getAllSync('SELECT * FROM transactions ORDER BY ts DESC LIMIT ?', [n]);
export const savingTotal = () => db.getFirstSync('SELECT COALESCE(SUM(try_value),0) AS s FROM assets').s;

// Cüzdan bakiyesi değişimi. Kredi kartında bakiye = −borç (harcama borcu artırır, ödeme azaltır).
function bump(id, delta) {
  if (!id || id === 'saving') return;
  if (String(id).startsWith('card:')) {
    db.runSync('UPDATE cards SET debt = MAX(0, COALESCE(debt,0) - ?) WHERE id = ?', [delta, parseInt(id.slice(5), 10)]);
    return;
  }
  db.runSync('UPDATE wallets SET balance = balance + ? WHERE id = ?', [delta, id]);
}

export function addTx({ kind, amount, wallet_id, to_wallet_id = null, category = '', note = '', ts = Date.now() }) {
  db.withTransactionSync(() => {
    db.runSync('INSERT INTO transactions(ts,kind,amount,wallet_id,to_wallet_id,category,note) VALUES(?,?,?,?,?,?,?)',
      [ts, kind, amount, wallet_id, to_wallet_id, category, note]);
    if (kind === 'expense') bump(wallet_id, -amount);
    if (kind === 'income') bump(wallet_id, amount);
    if (kind === 'transfer') { bump(wallet_id, -amount); bump(to_wallet_id, amount); }
  });
}

// Kredi kartı harcaması. months>1 ise taksit kaydı da açılır; borç toplam tutar kadar artar,
// ekstreye her ay total/months yansır.
export function addCardExpense({ cardId, amount, months = 1, category = 'Diğer', note = '', ts = Date.now() }) {
  db.withTransactionSync(() => {
    let instId = null;
    if (months > 1) {
      const r = db.runSync('INSERT INTO installments(card_id,title,total,months,start_ts) VALUES(?,?,?,?,?)',
        [cardId, note || category, amount, months, ts]);
      instId = r.lastInsertRowId;
    }
    db.runSync('INSERT INTO transactions(ts,kind,amount,wallet_id,category,note,inst_id) VALUES(?,?,?,?,?,?,?)',
      [ts, 'expense', amount, `card:${cardId}`, category, months > 1 ? `${months} taksit${note ? ' · ' + note : ''}` : note, instId]);
    bump(`card:${cardId}`, -amount);
  });
}

// İşlemi sil ve etkisini geri al
export function deleteTx(id) {
  const t = db.getFirstSync('SELECT * FROM transactions WHERE id=?', [id]);
  if (!t) return;
  db.withTransactionSync(() => {
    if (t.kind === 'expense') bump(t.wallet_id, t.amount);
    else if (t.kind === 'income') bump(t.wallet_id, -t.amount);
    else if (t.kind === 'adjust') bump(t.wallet_id, -t.amount);
    else if (t.kind === 'lend') { bump(t.wallet_id, t.amount); if (t.ledger_id) db.runSync('DELETE FROM ledger WHERE id=?', [t.ledger_id]); }
    else if (t.kind === 'borrow') { if (t.ledger_id) db.runSync('DELETE FROM ledger WHERE id=?', [t.ledger_id]); }
    else if (t.kind === 'settle_in') { bump(t.wallet_id, -t.amount); if (t.ledger_id) db.runSync('UPDATE ledger SET settled=0 WHERE id=?', [t.ledger_id]); }
    else if (t.kind === 'settle_out') { bump(t.wallet_id, t.amount); if (t.ledger_id) db.runSync('UPDATE ledger SET settled=0 WHERE id=?', [t.ledger_id]); }
    else if (t.kind === 'transfer') {
      bump(t.wallet_id, t.amount);
      if (t.to_wallet_id === 'saving') {
        const a = t.asset_id ? db.getFirstSync('SELECT * FROM assets WHERE id=?', [t.asset_id]) : null;
        if (a) {
          const nq = a.qty - (t.asset_qty || 0), nv = a.try_value - t.amount;
          if (nq <= 0 || nv <= 0) {
            db.runSync('DELETE FROM assets WHERE id=?', [a.id]);
            db.runSync('DELETE FROM asset_snapshots WHERE asset_id=?', [a.id]);
          } else db.runSync('UPDATE assets SET qty=?, try_value=? WHERE id=?', [nq, nv, a.id]);
        }
      } else bump(t.to_wallet_id, -t.amount);
    }
    if (t.inst_id) db.runSync('DELETE FROM installments WHERE id=?', [t.inst_id]);
    db.runSync('DELETE FROM transactions WHERE id=?', [id]);
  });
}

// Bankadan birikime aktarım
export function moveToSavings({ name, unit, qty, tryValue }) {
  db.withTransactionSync(() => {
    db.runSync('UPDATE wallets SET balance = balance - ? WHERE id = ?', [tryValue, 'bank']);
    let row = db.getFirstSync('SELECT id FROM assets WHERE name=? AND unit=?', [name, unit]);
    if (row) db.runSync('UPDATE assets SET qty=qty+?, try_value=try_value+? WHERE id=?', [qty, tryValue, row.id]);
    else row = { id: db.runSync('INSERT INTO assets(name,unit,qty,try_value) VALUES(?,?,?,?)', [name, unit, qty, tryValue]).lastInsertRowId };
    db.runSync('INSERT INTO transactions(ts,kind,amount,wallet_id,to_wallet_id,category,note,asset_id,asset_qty) VALUES(?,?,?,?,?,?,?,?,?)',
      [Date.now(), 'transfer', tryValue, 'bank', 'saving', 'Birikim', `${qty} ${unit}`, row.id, qty]);
  });
}

// Bakiye ayarla (kredi kartında borcu ayarlar). Gelir/gider sayılmaz.
export function setBalance(wallet_id, newValue) {
  db.withTransactionSync(() => {
    let delta;
    if (String(wallet_id).startsWith('card:')) {
      const id = parseInt(wallet_id.slice(5), 10);
      const cur = db.getFirstSync('SELECT COALESCE(debt,0) AS d FROM cards WHERE id=?', [id]).d;
      db.runSync('UPDATE cards SET debt=? WHERE id=?', [newValue, id]);
      delta = -(newValue - cur);
    } else {
      const cur = db.getFirstSync('SELECT balance FROM wallets WHERE id=?', [wallet_id]).balance;
      db.runSync('UPDATE wallets SET balance=? WHERE id=?', [newValue, wallet_id]);
      delta = newValue - cur;
    }
    db.runSync('INSERT INTO transactions(ts,kind,amount,wallet_id,category,note) VALUES(?,?,?,?,?,?)',
      [Date.now(), 'adjust', delta, wallet_id, 'Bakiye düzeltme', '']);
  });
}

export function lastChange(assetId) {
  const r = db.getAllSync('SELECT try_value FROM asset_snapshots WHERE asset_id=? ORDER BY id DESC LIMIT 2', [assetId]);
  if (r.length < 2 || !r[1].try_value) return null;
  return ((r[0].try_value - r[1].try_value) / r[1].try_value) * 100;
}
export function assetsList() {
  return db.getAllSync('SELECT * FROM assets ORDER BY id').map((a) => ({ ...a, change: lastChange(a.id) }));
}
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
export const hasForeignAssets = () => db.getFirstSync("SELECT COUNT(*) AS n FROM assets WHERE unit!='TRY'").n > 0;

// Raporlar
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

// Hızlı şablonlar
export const templates = () => db.getAllSync('SELECT * FROM templates ORDER BY sort, id');
export const templateById = (id) => db.getFirstSync('SELECT * FROM templates WHERE id=?', [id]);
export const addTemplate = (label, amount, wallet_id, icon) => {
  const mx = db.getFirstSync('SELECT COALESCE(MAX(sort),0) AS m FROM templates').m;
  db.runSync('INSERT INTO templates(label,amount,wallet_id,category,icon,sort) VALUES(?,?,?,?,?,?)', [label, amount, wallet_id, label, icon, mx + 1]);
};
// Hızlı butonu bir basamak yukarı (-1) / aşağı (+1) taşı
export function moveTemplate(id, dir) {
  const list = templates();
  const i = list.findIndex((t) => t.id === id), j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  db.withTransactionSync(() => list.forEach((t, k) => db.runSync('UPDATE templates SET sort=? WHERE id=?', [k, t.id])));
}
export const updateTemplate = (id, label, amount, wallet_id, icon) =>
  db.runSync('UPDATE templates SET label=?, amount=?, wallet_id=?, icon=? WHERE id=?', [label, amount, wallet_id, icon, id]);

// Kartlar, taksitler, abonelikler, alışkanlıklar, krediler
export const cardsList = () => db.getAllSync('SELECT * FROM cards ORDER BY id');
export const addCard = (name, cut, due, limit = 0) =>
  db.runSync('INSERT INTO cards(name,cut_day,due_day,debt,limit_amt) VALUES(?,?,?,0,?)', [name, cut, due, limit]);
export const installmentsOf = (cardId) => db.getAllSync('SELECT * FROM installments WHERE card_id=? ORDER BY id DESC', [cardId]);
// Dönem içinde (son kesimden sonra) yapılan peşin kart harcamaları — sonraki ekstreye girer
export const cycleSpend = (cardId, sinceTs) =>
  db.getFirstSync("SELECT COALESCE(SUM(amount),0) AS s FROM transactions WHERE wallet_id=? AND kind IN ('expense','lend') AND inst_id IS NULL AND ts>?", [`card:${cardId}`, sinceTs]).s;
export const subsList = () => db.getAllSync('SELECT * FROM subscriptions ORDER BY day');
export const addSub = (name, amount, day) => db.runSync('INSERT INTO subscriptions(name,amount,day) VALUES(?,?,?)', [name, amount, day]);
export const habitsList = () => db.getAllSync('SELECT h.*, t.label, t.amount, t.category FROM habits h LEFT JOIN templates t ON t.id=h.template_id ORDER BY h.hour,h.minute');
export const addHabit = (tid, h, m) => db.runSync('INSERT INTO habits(template_id,hour,minute) VALUES(?,?,?)', [tid, h, m]);
export const loansList = () => db.getAllSync('SELECT * FROM loans ORDER BY id');
export const addLoan = (name, monthly, rem0, pay_day) =>
  db.runSync('INSERT INTO loans(name,monthly,rem0,start_ts,pay_day) VALUES(?,?,?,?,?)', [name, monthly, rem0, Date.now(), pay_day]);
const DEL = ['ledger', 'cards', 'installments', 'subscriptions', 'habits', 'loans', 'templates'];
export const delRow = (table, id) => { if (DEL.includes(table)) db.runSync(`DELETE FROM ${table} WHERE id=?`, [id]); };

// ---- Fiş kaydı (parçalı ödeme) ve alacak/borç defteri ----
export const ledgerList = () => db.getAllSync('SELECT * FROM ledger WHERE settled=0 ORDER BY ts DESC');
export function ledgerTotals() {
  const r = db.getAllSync('SELECT dir, COALESCE(SUM(amount),0) AS s FROM ledger WHERE settled=0 GROUP BY dir');
  return { receivable: r.find((x) => x.dir === 'in')?.s || 0, payable: r.find((x) => x.dir === 'out')?.s || 0 };
}
export const addLedger = (person, amount, dir, note = '') =>
  db.runSync('INSERT INTO ledger(person,amount,dir,note,ts,settled) VALUES(?,?,?,?,?,0)', [person, amount, dir, note, Date.now()]);
export const removeLedger = (id) => db.runSync('DELETE FROM ledger WHERE id=?', [id]);
export function settleLedger(id, wallet_id) {
  const e = db.getFirstSync('SELECT * FROM ledger WHERE id=?', [id]);
  if (!e || e.settled) return;
  db.withTransactionSync(() => {
    const inbound = e.dir === 'in';
    db.runSync('INSERT INTO transactions(ts,kind,amount,wallet_id,category,note,ledger_id) VALUES(?,?,?,?,?,?,?)',
      [Date.now(), inbound ? 'settle_in' : 'settle_out', e.amount, wallet_id, inbound ? 'Alacak tahsilatı' : 'Borç ödemesi', e.person, id]);
    bump(wallet_id, inbound ? e.amount : -e.amount);
    db.runSync('UPDATE ledger SET settled=1 WHERE id=?', [id]);
  });
}

// Fiş: benim payım gider olarak yazılır.
// remMode: 'ignore' kalanı yok say (cüzdandan sadece payım düşer)
//          'in'     kalanı da ben ödedim, kişi bana borçlu (cüzdandan fişin tamamı düşer, kalan alacak)
//          'out'    kalan kısmı başkası ödedi, ona borçluyum (cüzdandan sadece payım düşer, kalan borç)
export function addReceipt({ share, total, walletId, months = 1, category, note, ts, remMode, person }) {
  const rest = Math.max(0, total - share);
  const isCard = String(walletId).startsWith('card:');
  const cardId = isCard ? parseInt(walletId.slice(5), 10) : null;
  db.withTransactionSync(() => {
    if (share > 0) {
      let instId = null;
      if (isCard && months > 1) {
        instId = db.runSync('INSERT INTO installments(card_id,title,total,months,start_ts) VALUES(?,?,?,?,?)',
          [cardId, note || category, share, months, ts]).lastInsertRowId;
      }
      db.runSync('INSERT INTO transactions(ts,kind,amount,wallet_id,category,note,inst_id) VALUES(?,?,?,?,?,?,?)',
        [ts, 'expense', share, walletId, category, isCard && months > 1 ? `${months} taksit · ${note}` : note, instId]);
      bump(walletId, -share);
    }
    if (rest > 0 && remMode === 'in') {
      const lid = db.runSync('INSERT INTO ledger(person,amount,dir,note,ts,settled) VALUES(?,?,?,?,?,0)', [person || 'Kişi', rest, 'in', note, ts]).lastInsertRowId;
      db.runSync('INSERT INTO transactions(ts,kind,amount,wallet_id,category,note,ledger_id) VALUES(?,?,?,?,?,?,?)',
        [ts, 'lend', rest, walletId, 'Alacak', `${person || 'Kişi'} · ${note}`, lid]);
      bump(walletId, -rest);
    } else if (rest > 0 && remMode === 'out') {
      const lid = db.runSync('INSERT INTO ledger(person,amount,dir,note,ts,settled) VALUES(?,?,?,?,?,0)', [person || 'Kişi', rest, 'out', note, ts]).lastInsertRowId;
      db.runSync('INSERT INTO transactions(ts,kind,amount,wallet_id,category,note,ledger_id) VALUES(?,?,?,?,?,?,?)',
        [ts, 'borrow', rest, null, 'Borç', `${person || 'Kişi'} · ${note}`, lid]);
    }
  });
}
