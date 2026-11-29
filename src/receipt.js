// Fiş metninden (OCR çıktısı) toplam, işletme, tarih çıkarır. Hepsi elle düzeltilebilir.
import { guessCategory } from './parse';

const AMT = /(\d{1,3}(?:\.\d{3})+,\d{2}|\d+,\d{2}|\d+\.\d{2})/g;
const toNum = (s) => (s.includes(',') ? parseFloat(s.replace(/\./g, '').replace(',', '.')) : parseFloat(s));
const lower = (s) => s.toLocaleLowerCase('tr-TR').replace(/ı/g, 'i'); // BÜYÜK harfli fişlerde I→ı sorunu olmasın

const STRONG = /genel\s*toplam|toplam\s*tutar|ödenecek|odenecek|toplam\s*:|g\.?\s*toplam/;
const TOTAL = /toplam|\btop\b|tutar|total/;
const PAY = /nakit|kredi|kart|tahsil|ödeme|odeme|visa|master/;
const BAD = /kdv|vergi|ara\s*toplam|indirim|iskonto|para\s*üst|paraüst|puan|matrah|%/;

function amountsIn(line) {
  const out = []; let m; AMT.lastIndex = 0;
  line = line.replace(/\d{1,2}[./-]\d{1,2}[./-]\d{2,4}/g, ' '); // tarihler tutar sanılmasın
  while ((m = AMT.exec(line))) { const v = toNum(m[1]); if (v > 0 && v < 10000000) out.push(v); }
  return out;
}

export function parseReceipt(text) {
  const lines = (text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const score = new Map();
  const add = (v, sc) => score.set(v, Math.max(score.get(v) || 0, sc));
  lines.forEach((line, i) => {
    const l = lower(line);
    let sc = 0;
    if (BAD.test(l)) sc = -1;
    else if (STRONG.test(l)) sc = 3;
    else if (TOTAL.test(l)) sc = 2;
    else if (PAY.test(l)) sc = 1.5;
    let vals = amountsIn(line);
    // OCR bazen "TOPLAM" ile tutarı ayrı satıra böler
    if (sc > 0 && vals.length === 0) {
      for (const nxt of [lines[i + 1], lines[i + 2]]) {
        if (!nxt) continue;
        const v = amountsIn(nxt);
        if (v.length && !BAD.test(lower(nxt))) { vals = v; break; }
      }
    }
    vals.forEach((v) => add(v, sc));
  });
  const all = [...score.entries()];
  const ranked = all.filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1] || b[0] - a[0]).map(([v]) => v);
  const rest = all.filter(([, s]) => s <= 0).map(([v]) => v).sort((a, b) => b - a);
  const candidates = [...new Set([...ranked, ...rest])].slice(0, 6);
  const total = ranked[0] ?? rest[0] ?? null;

  // İşletme adı: ilk anlamlı satır
  const skip = /fiş|fis|tarih|saat|\bno\b|vkn|vergi|tel\b|tel:|www|adres|mersis|sicil/;
  let merchant = '';
  for (const line of lines.slice(0, 8)) {
    const l = lower(line);
    const letters = (line.match(/[a-zA-ZçğıöşüÇĞİÖŞÜ]/g) || []).length;
    if (letters >= 3 && letters >= line.length * 0.5 && !skip.test(l) && !AMT.test(line)) { merchant = line; break; }
    AMT.lastIndex = 0;
  }
  merchant = merchant.replace(/\s+/g, ' ').slice(0, 40);

  // Tarih
  let date = null;
  const dm = (text || '').match(/(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})/);
  if (dm) {
    let [, d, m, y] = dm.map(Number); if (y < 100) y += 2000;
    if (d >= 1 && d <= 31 && m >= 1 && m <= 12 && y >= 2000) date = new Date(y, m - 1, d);
  }
  return { total, candidates, merchant, date, category: guessCategory(`${merchant} ${text || ''}`) };
}

export const fmtDateInput = (d) =>
  `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
export function parseDateInput(s) {
  const m = String(s).trim().match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (!m) return null;
  const d = new Date(+m[3], +m[2] - 1, +m[1], 12, 0, 0);
  return isNaN(d) ? null : d;
}
