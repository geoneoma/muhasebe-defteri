import { wallets, savingTotal, getSetting, cardsList, installmentsOf, cycleSpend, loansList, ledgerTotals } from './db';

export const fmt = (n) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(Math.round(n)) + ' ₺';
export const fmtDate = (d) => d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
export const fmtMonth = (d) => d.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' });
const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export function balances() {
  const map = {};
  wallets().forEach((w) => { map[w.id] = { ...w }; });
  map.saving.balance = savingTotal();
  return map;
}

// ---- Krediler ----
export function loanInfo(l, now = new Date()) {
  const start = new Date(l.start_ts);
  let paid = 0, next = null;
  for (let k = 0; k < 1200; k++) {
    const d = new Date(start.getFullYear(), start.getMonth() + k, l.pay_day, 23, 59, 59);
    if (d.getTime() <= l.start_ts) continue;
    if (d <= now) paid++;
    else { next = d; break; }
  }
  const left = Math.max(0, l.rem0 - paid);
  if (left === 0) next = null;
  const end = next ? new Date(next.getFullYear(), next.getMonth() + left - 1, l.pay_day) : null;
  return { left, paid, next, end, remainingDebt: left * l.monthly };
}

export function liabilities() {
  const cards = cardsList().reduce((s, k) => s + (k.debt || 0), 0);
  const loans = loansList().reduce((s, l) => s + loanInfo(l).remainingDebt, 0);
  return cards + loans + ledgerTotals().payable;
}
export const receivables = () => ledgerTotals().receivable;
// Net varlık = cüzdanlar toplamı − kredi kartı borcu − kalan kredi borcu
export const netWorth = () => Object.values(balances()).reduce((s, w) => s + w.balance, 0) - liabilities() + receivables();

// ---- Dönem ve limit ----
export function periodInfo(now = new Date()) {
  const day = parseInt(getSetting('salary_day', '1'), 10);
  let end = new Date(now.getFullYear(), now.getMonth(), day);
  if (end <= now) end = new Date(now.getFullYear(), now.getMonth() + 1, day);
  const daysLeft = Math.max(1, Math.ceil((end - now) / 86400000));
  return { end, daysLeft };
}
export function periodStart() {
  const { end } = periodInfo();
  return new Date(end.getFullYear(), end.getMonth() - 1, end.getDate()).getTime();
}

export function statementMonthOf(ts, cutDay) {
  const d = new Date(ts);
  const shift = d.getDate() > cutDay ? 1 : 0;
  return new Date(d.getFullYear(), d.getMonth() + shift, 1);
}
export function nextStatement(card, now = new Date()) {
  let stmt = new Date(now.getFullYear(), now.getMonth(), card.cut_day);
  if (dayStart(stmt) < dayStart(now)) stmt = new Date(now.getFullYear(), now.getMonth() + 1, card.cut_day);
  return stmt;
}
export function lastCut(card, now = new Date()) {
  let d = new Date(now.getFullYear(), now.getMonth(), card.cut_day, 23, 59, 59);
  if (d > now) d = new Date(now.getFullYear(), now.getMonth() - 1, card.cut_day, 23, 59, 59);
  return d.getTime();
}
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
// Taksitlerin bu ekstreye yansıyan aylık payı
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
// Kart özeti: kullanılan (borç), sonraki ekstre tahmini (taksit payları + son kesimden sonraki peşin harcamalar)
export function cardsSummary() {
  return cardsList().map((k) => {
    const inst = installmentsOf(k.id);
    const est = statementEstimate(k, inst) + cycleSpend(k.id, lastCut(k));
    const due = upcomingDues(k, 1)[0];
    return { ...k, inst, est, due: due ? due.due : null, stmt: nextStatement(k) };
  });
}

// Günlük güvenli limit = (banka + nakit − sabit giderler − hedefler − dönemdeki kart/kredi ödemeleri) / kalan gün
export function safeToSpend() {
  const b = balances();
  const fixed = parseFloat(getSetting('fixed_total', '0'));
  const goals = parseFloat(getSetting('goals_total', '0'));
  const { end, daysLeft } = periodInfo();
  let commitments = 0;
  cardsSummary().forEach((k) => { if (k.due && k.due <= end) commitments += k.est; });
  loansList().forEach((l) => { const i = loanInfo(l); if (i.next && i.next <= end) commitments += l.monthly; });
  const free = b.bank.balance + b.cash.balance - fixed - goals - commitments;
  return { perDay: Math.max(0, free / daysLeft), free, daysLeft, commitments };
}

export function canIBuy(amount, months = 1) {
  const { free, daysLeft } = safeToSpend();
  const after = free - amount / months;
  return { after, ok: after >= 0, newPerDay: Math.max(0, after / daysLeft) };
}

export function mealDaily() {
  const b = balances().meal.balance;
  const { end } = periodInfo();
  let d = new Date(), n = 0;
  while (d < end) { const g = d.getDay(); if (g !== 0 && g !== 6) n++; d = new Date(d.getTime() + 86400000); }
  return b / Math.max(1, n);
}

export const walletLabel = (id, cards = []) => {
  if (!id) return 'Borç';
  if (String(id).startsWith('card:')) return cards.find((k) => `card:${k.id}` === id)?.name || 'Kredi Kartı';
  return { bank: 'Banka', cash: 'Nakit', meal: 'Yemek Kartı', saving: 'Birikim' }[id] || id;
};
