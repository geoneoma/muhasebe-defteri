// Türkçe serbest metinden işlem çıkarır (internet gerektirmez).
const lower = (s) => s.toLocaleLowerCase('tr-TR');

function findAmount(t) {
  t = t.replace(/\d+\s*gün\s*önce/g, ' ');
  const cur = t.match(/(\d[\d.,]*)\s*(?:tl|₺|lira)/);
  const any = t.match(/(\d[\d.,]*)/);
  const m = cur || any;
  if (!m) return null;
  let raw = m[1].replace(/[.,]+$/, '');
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(raw)) raw = raw.replace(/\./g, '').replace(',', '.');
  else if (/^\d+,\d+$/.test(raw)) raw = raw.replace(',', '.');
  let v = parseFloat(raw);
  if (isNaN(v)) return null;
  const after = t.slice(m.index + m[0].length);
  if (/^\s*bin\b/.test(after)) v *= 1000;
  return v;
}

const CATS = [
  ['Kahve', /kahve|starbucks|latte|çay/],
  ['Market', /market|migros|bim\b|a101|şok\b|carrefour|manav|bakkal/],
  ['Ulaşım', /taksi(?!t)|otobüs|metro|benzin|akbil|otopark|köprü|ulaşım|marmaray|vapur/],
  ['Fatura', /fatura|elektrik|doğalgaz|internet|aidat|kira/],
  ['Eğlence', /sinema|oyun|netflix|spotify|konser|bar\b|eğlence/],
  ['Yemek', /yemek|restoran|lokanta|akşam|öğle|kahvaltı|döner|pizza|burger|yemeksepeti|getir/],
];

export function parseEntry(input) {
  const t = lower(input || '');
  const out = { kind: 'expense', amount: null, from: 'bank', to: 'cash', category: 'Diğer', dayOffset: 0, unit: null, qty: null, card: false, months: 1 };
  if (/evvelsi|önceki gün|2 gün önce/.test(t)) out.dayOffset = 2;
  else if (/\bdün\b/.test(t)) out.dayOffset = 1;

  const num = findAmount(t);
  const meal = /yemek kart|multinet|sodexo|pluxee|ticket|setcard|tokenflex|metropol/.test(t);
  const cash = /nakit|elden|cebimden|bozuk/.test(t);

  const credit = !meal && /kredi\s*kart|\bkk\b|kartla|kartıyla/.test(t);
  const tk = t.match(/(\d+)\s*taksit/);
  if (tk) out.months = Math.min(36, parseInt(tk[1], 10));
  const unit = /gram altın|altın/.test(t) ? 'GRAM_ALTIN' : /dolar|usd/.test(t) ? 'USD' : /euro|eur\b/.test(t) ? 'EUR' : /(^|\s)fon(\s|$)/.test(t) ? 'FON' : null;

  if (/(bankaya|hesaba)\s*(yatırdım|yatırıldı)/.test(t)) {
    out.kind = 'transfer'; out.from = 'cash'; out.to = 'bank'; out.amount = num;
  } else if (/birikim|aktar/.test(t) || (unit && /aldım|aktar|ayır/.test(t))) {
    out.kind = 'transfer'; out.from = 'bank'; out.to = 'saving'; out.unit = unit || 'TRY';
    if (out.unit === 'TRY') out.amount = num; else out.qty = num;
  } else if (/çek(tim|ildi|ildim)|atm|virman/.test(t)) {
    out.kind = 'transfer'; out.from = 'bank'; out.to = 'cash'; out.amount = num;
  } else if (/yattı|geldi|maaş|kazandım|iade|gelir|ödeme aldım|aldım maaş/.test(t)) {
    out.kind = 'income'; out.amount = num; out.from = meal ? 'meal' : cash ? 'cash' : 'bank';
    out.category = /maaş/.test(t) ? 'Maaş' : meal ? 'Yemek kartı' : /iade|geri/.test(t) ? 'Geri ödeme' : 'Diğer';
  } else {
    out.amount = num; out.from = meal ? 'meal' : cash ? 'cash' : 'bank'; out.card = credit;
    for (const [name, re] of CATS) if (re.test(t)) { out.category = name; break; }
  }
  return out;
}

export function guessCategory(text) {
  // Hem Türkçe hem düz küçültme dene: 'MIGROS' -> 'mıgros' (tr) / 'migros' (düz)
  const variants = [lower(text || ''), String(text || '').toLowerCase()];
  for (const [name, re] of CATS) if (variants.some((v) => re.test(v))) return name;
  return 'Diğer';
}
