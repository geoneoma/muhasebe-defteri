import { wallets, savingTotal, getSetting } from './db';

export const fmt = (n) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(Math.round(n)) + ' ₺';

export function balances() {
  const map = {};
  wallets().forEach((w) => { map[w.id] = { ...w }; });
  map.saving.balance = savingTotal();
  return map;
}
export const netWorth = () => Object.values(balances()).reduce((s, w) => s + w.balance, 0);

// Maaş gününe göre dönem sonu (bir sonraki maaş günü) ve kalan gün
export function periodInfo(now = new Date()) {
  const day = parseInt(getSetting('salary_day', '1'), 10);
  let end = new Date(now.getFullYear(), now.getMonth(), day);
  if (end <= now) end = new Date(now.getFullYear(), now.getMonth() + 1, day);
  const daysLeft = Math.max(1, Math.ceil((end - now) / 86400000));
  return { end, daysLeft };
}

// Günlük güvenli harcama = (banka + nakit − sabit giderler − hedefler) / kalan gün
export function safeToSpend() {
  const b = balances();
  const fixed = parseFloat(getSetting('fixed_total', '0'));
  const goals = parseFloat(getSetting('goals_total', '0'));
  const { daysLeft } = periodInfo();
  const free = b.bank.balance + b.cash.balance - fixed - goals;
  return { perDay: Math.max(0, free / daysLeft), free, daysLeft };
}

// "Bunu alabilir miyim?" — nakit (months=1) veya taksit
export function canIBuy(amount, months = 1) {
  const { free, daysLeft } = safeToSpend();
  const thisPeriod = amount / months;
  const after = free - thisPeriod;
  return { after, ok: after >= 0, newPerDay: Math.max(0, after / daysLeft) };
}

// Yemek kartı günlük limiti (kalan iş günü)
export function mealDaily() {
  const b = balances().meal.balance;
  const { end } = periodInfo();
  let d = new Date(), n = 0;
  while (d < end) { const g = d.getDay(); if (g !== 0 && g !== 6) n++; d = new Date(d.getTime() + 86400000); }
  return b / Math.max(1, n);
}

// Taksit: aylık tutar ve kesim gününe göre hangi ekstreye düştüğü
export const installmentMonthly = (total, months) => total / months;
export function statementMonthOf(ts, cutDay) {
  const d = new Date(ts);
  const shift = d.getDate() > cutDay ? 1 : 0;
  return new Date(d.getFullYear(), d.getMonth() + shift, 1);
}

export function periodStart() {
  const { end } = periodInfo();
  return new Date(end.getFullYear(), end.getMonth() - 1, end.getDate()).getTime();
}

// Kredi kartı: kesim ve son ödeme tarihleri
const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export function upcomingDues(card, n = 4, now = new Date()) {
  const list = [];
  for (let k = -1; k <= n; k++) {
    const stmt = new Date(now.getFullYear(), now.getMonth() + k, card.cut_day);
    let due = new Date(stmt.getFullYear(), stmt.getMonth(), card.due_day);
    if (due <= stmt) due = new Date(stmt.getFullYear(), stmt.getMonth() + 1, card.due_day);
    if (dayStart(due) >= dayStart(now)) list.push({ stmt, due });
  }
  return list;
}
export function nextStatement(card, now = new Date()) {
  let stmt = new Date(now.getFullYear(), now.getMonth(), card.cut_day);
  if (dayStart(stmt) < dayStart(now)) stmt = new Date(now.getFullYear(), now.getMonth() + 1, card.cut_day);
  return stmt;
}
export function statementEstimate(card, installments, now = new Date()) {
  const stmt = nextStatement(card, now);
  let total = 0;
  installments.forEach((i) => {
    const s = statementMonthOf(i.start_ts, card.cut_day);
    const idx = (stmt.getFullYear() - s.getFullYear()) * 12 + (stmt.getMonth() - s.getMonth());
    if (idx >= 0 && idx < i.months) total += i.total / i.months;
  });
  return total;
}
export const fmtDate = (d) => d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
