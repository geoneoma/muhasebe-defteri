// Ana sayfa kutucuklarının sırası ve görünürlüğü (kalıcı).
import { getSetting, setSetting, cardsList, loansList } from './db';
import { loanInfo } from './finance';

const BASE = ['w:bank', 'w:cash', 'w:meal', 'w:saving'];
export const tileIds = () => [
  ...BASE,
  ...cardsList().map((k) => `c:${k.id}`),
  ...loansList().filter((l) => loanInfo(l).left > 0).map((l) => `l:${l.id}`),
];
export function getLayout() {
  try { const v = JSON.parse(getSetting('home_layout', '{}')); return { order: v.order || [], hidden: v.hidden || [] }; }
  catch (e) { return { order: [], hidden: [] }; }
}
export const saveLayout = (l) => setSetting('home_layout', JSON.stringify(l));
// Kayıtlı sıra + sonradan eklenen kutucuklar (kart, kredi) sona
export function orderedIds() {
  const ids = tileIds();
  const known = getLayout().order.filter((i) => ids.includes(i));
  return [...known, ...ids.filter((i) => !known.includes(i))];
}
export const visibleIds = () => { const { hidden } = getLayout(); return orderedIds().filter((i) => !hidden.includes(i)); };
