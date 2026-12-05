import { parseAmountToKurus } from '../utils/format';
import { inferBillType } from '../constants/categories';

const TR_MONTHS = {
  ocak: 0,
  subat: 1,
  şubat: 1,
  mart: 2,
  nisan: 3,
  mayis: 4,
  mayıs: 4,
  haziran: 5,
  temmuz: 6,
  agustos: 7,
  ağustos: 7,
  eylul: 8,
  eylül: 8,
  ekim: 9,
  kasim: 10,
  kasım: 10,
  aralik: 11,
  aralık: 11,
};

const TR_MONTH_SHORT = [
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

export function normalizeTr(input) {
  return String(input || '')
    .replace(/İ/g, 'i')
    .replace(/I/g, 'ı')
    .toLowerCase();
}

function foldAsciiTr(input) {
  return normalizeTr(input)
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ş/g, 's')
    .replace(/ü/g, 'u');
}

function capitalizeTr(word) {
  if (!word) return '';
  const first = word.charAt(0);
  const upperFirst =
    first === 'i'
      ? 'İ'
      : first === 'ı'
      ? 'I'
      : first.toUpperCase();
  return upperFirst + word.slice(1);
}

const WALLET_SYNONYMS = {
  bank: [
    'bankadan',
    'bankaya',
    'banka',
    'hesaptan',
    'hesaba',
    'hesap',
    'havale',
    'eft',
    'iban',
    'bankamatik',
    'atm',
  ],
  cash: [
    'nakitten',
    'nakite',
    'nakde',
    'nakit',
    'elden',
    'cepten',
    'cebe',
    'cuzdan',
    'cüzdandan',
  ],
  meal_card: [
    'yemek kartindan',
    'yemek kartından',
    'yemek kartina',
    'yemek kartına',
    'yemek karti',
    'yemek kartı',
    'yemek kart',
    'multinet',
    'sodexo',
    'pluxee',
    'ticket',
    'setcard',
    'edenred',
    'metropol',
  ],
  savings: [
    'birikimden',
    'birikime',
    'birikim',
    'kumbaradan',
    'kumbaraya',
    'kumbara',
    'vadeli',
  ],
};

const INCOME_RULES = [
  {
    categoryKey: 'maas',
    keywords: ['maas', 'maaş', 'ucret', 'ücret', 'avans'],
  },
  {
    categoryKey: 'yemek_yukleme',
    keywords: ['yukleme', 'yükleme', 'yemek yatti', 'yemek yattı'],
  },
  {
    categoryKey: 'iade_hediye',
    keywords: ['iade', 'hediye', 'harclik', 'harçlık', 'cashback', 'geri odeme'],
  },
  {
    categoryKey: 'birikim_getiri',
    keywords: ['faiz', 'temettu', 'temettü', 'getiri', 'kar payi', 'kâr payı'],
  },
  {
    categoryKey: 'ek_gelir',
    keywords: ['gelir', 'prim', 'ikramiye', 'yatti', 'yattı', 'satis', 'satış', 'freelance', 'ek gelir', 'odeme aldim'],
  },
];

const EXPENSE_RULES = [
  {
    categoryKey: 'faturalar',
    keywords: [
      'fatura',
      'su faturasi',
      'elektrik',
      'dogalgaz',
      'doğalgaz',
      'internet',
      'turkcell',
      'vodafone',
      'telekom',
      'aidat',
      'telefon',
      'iski',
      'aski',
      'igdas',
      'enerjisa',
    ],
  },
  {
    categoryKey: 'market',
    keywords: ['market', 'migros', 'bim', 'a101', 'sok', 'şok', 'carrefour', 'manav', 'bakkal', 'fırın', 'firin', 'ekmek'],
  },
  {
    categoryKey: 'yemek',
    keywords: ['kahve', 'yemek', 'ogle', 'öğle', 'aksam', 'akşam', 'kahvalti', 'kahvaltı', 'restoran', 'kafe', 'cafe', 'starbucks', 'doner', 'döner', 'pizza', 'burger', 'lokanta', 'cay', 'çay'],
  },
  {
    categoryKey: 'ulasim',
    keywords: ['ulasim', 'ulaşım', 'metro', 'otobus', 'otobüs', 'dolmus', 'dolmuş', 'taksi', 'uber', 'marti', 'martı', 'benzin', 'mazot', 'akaryakit', 'akaryakıt', 'otopark', 'istanbulkart', 'bilet', 'ucak', 'uçak', 'tren'],
  },
  {
    categoryKey: 'ev_kira',
    keywords: ['kira', 'ev', 'mobilya', 'tamir', 'tadilat', 'temizlik', 'deterjan'],
  },
  {
    categoryKey: 'saglik',
    keywords: ['eczane', 'ilac', 'ilaç', 'doktor', 'hastane', 'dis', 'diş', 'saglik', 'sağlık', 'muayene'],
  },
  {
    categoryKey: 'giyim',
    keywords: ['giyim', 'kiyafet', 'kıyafet', 'ayakkabi', 'ayakkabı', 'pantolon', 'tisort', 'tişört', 'mont', 'zara', 'lcw', 'koton'],
  },
  {
    categoryKey: 'elektronik',
    keywords: ['laptop', 'telefon', 'kulaklik', 'kulaklık', 'bilgisayar', 'tablet', 'sarj', 'şarj', 'elektronik', 'tv', 'ekran'],
  },
  {
    categoryKey: 'eglence',
    keywords: ['sinema', 'tiyatro', 'konser', 'oyun', 'kitap', 'netflix', 'spotify', 'youtube', 'abonelik', 'tatil'],
  },
];

function extractDateFromText(workingText, now) {
  let text = workingText;
  const baseDate = new Date(now);
  let dateLabel = 'Bugün';
  let matched = false;

  const daysAgoMatch = text.match(/\b(\d{1,2})\s*g[uü]n\s*[oö]nce\b/i);
  if (daysAgoMatch) {
    const days = parseInt(daysAgoMatch[1], 10);
    if (Number.isFinite(days) && days >= 0 && days <= 60) {
      baseDate.setDate(baseDate.getDate() - days);
      dateLabel = days === 0 ? 'Bugün' : days === 1 ? 'Dün' : `${days} Gün Önce`;
      text = text.replace(daysAgoMatch[0], ' ');
      matched = true;
    }
  }

  if (!matched && /\b(evvelsi\s*g[uü]n|[oö]nceki\s*g[uü]n)\b/i.test(text)) {
    baseDate.setDate(baseDate.getDate() - 2);
    dateLabel = '2 Gün Önce';
    text = text.replace(/\b(evvelsi\s*g[uü]n|[oö]nceki\s*g[uü]n)\b/i, ' ');
    matched = true;
  }

  if (!matched && /\bd[uü]n\b/i.test(text)) {
    baseDate.setDate(baseDate.getDate() - 1);
    dateLabel = 'Dün';
    text = text.replace(/\bd[uü]n\b/i, ' ');
    matched = true;
  }

  if (!matched && /\bbug[uü]n\b/i.test(text)) {
    dateLabel = 'Bugün';
    text = text.replace(/\bbug[uü]n\b/i, ' ');
    matched = true;
  }

  if (!matched) {
    const monthNames = Object.keys(TR_MONTHS).join('|');
    const monthRegex = new RegExp(`\\b(\\d{1,2})\\s+(${monthNames})\\b`, 'i');
    const monthMatch = text.match(monthRegex);
    if (monthMatch) {
      const day = parseInt(monthMatch[1], 10);
      const monthIdx = TR_MONTHS[normalizeTr(monthMatch[2])];
      if (day >= 1 && day <= 31 && monthIdx !== undefined) {
        baseDate.setMonth(monthIdx, day);
        dateLabel = `${day} ${TR_MONTH_SHORT[monthIdx]}`;
        text = text.replace(monthMatch[0], ' ');
        matched = true;
      }
    }
  }

  if (!matched) {
    const numericDateMatch = text.match(/\b(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?\b/);
    if (numericDateMatch) {
      const day = parseInt(numericDateMatch[1], 10);
      const month = parseInt(numericDateMatch[2], 10);
      if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
        let year = baseDate.getFullYear();
        if (numericDateMatch[3]) {
          const rawY = parseInt(numericDateMatch[3], 10);
          year = rawY < 100 ? 2000 + rawY : rawY;
        }
        baseDate.setFullYear(year, month - 1, day);
        dateLabel = `${day} ${TR_MONTH_SHORT[month - 1]}`;
        text = text.replace(numericDateMatch[0], ' ');
      }
    }
  }

  return {
    cleanedText: text,
    dateIso: baseDate.toISOString(),
    dateLabel,
  };
}

function extractInstallments(workingText) {
  const match = workingText.match(/\b(\d{1,2})\s*taksit(?:le|li|e|i)?\b/i);
  if (!match) {
    return { cleanedText: workingText, installmentCount: 1 };
  }
  const rawCount = parseInt(match[1], 10);
  const installmentCount = Math.min(36, Math.max(1, Number.isFinite(rawCount) ? rawCount : 1));
  return {
    cleanedText: workingText.replace(match[0], ' '),
    installmentCount,
  };
}

function extractAmount(workingText) {
  const amountRegex = /(?:₺\s*)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?:\s*(?:₺|tl|lira))?/i;
  const match = workingText.match(amountRegex);
  if (!match) {
    return { cleanedText: workingText, amountKurus: null };
  }
  const kurus = parseAmountToKurus(match[1], { allowNegative: false });
  if (!kurus || kurus <= 0) {
    return { cleanedText: workingText, amountKurus: null };
  }
  return {
    cleanedText: workingText.replace(match[0], ' '),
    amountKurus: kurus,
  };
}

function findWalletBySlug(wallets, slug) {
  return wallets.find((w) => w.slug === slug) || null;
}

function detectWalletSlugFromToken(token) {
  const folded = foldAsciiTr(token);
  for (const [slug, words] of Object.entries(WALLET_SYNONYMS)) {
    for (const kw of words) {
      if (folded === foldAsciiTr(kw) || folded.includes(foldAsciiTr(kw))) {
        return slug;
      }
    }
  }
  return null;
}

function detectDirectionTransfer(normalizedText, wallets) {
  const folded = foldAsciiTr(normalizedText);

  // Explicit arrow pattern: "banka -> nakit" or "bankadan nakite"
  const arrowMatch = folded.match(
    /(banka|nakit|yemek kart[a-z]*|birikim)\s*(?:->|=>|dan|den|tan|ten)\s*(banka|nakit|nakde|nakite|yemek kart[a-z]*|birikim)/
  );
  if (arrowMatch) {
    const srcSlug = detectWalletSlugFromToken(arrowMatch[1]);
    const dstSlug = detectWalletSlugFromToken(arrowMatch[2]);
    if (srcSlug && dstSlug && srcSlug !== dstSlug) {
      return {
        isTransfer: true,
        sourceWallet: findWalletBySlug(wallets, srcSlug),
        targetWallet: findWalletBySlug(wallets, dstSlug),
      };
    }
  }

  // Ablative (-dan/-den/-tan/-ten) -> Dative (-a/-e/-na/-ne)
  const ablativeTokens = folded.match(/\b[a-z]+(?:dan|den|tan|ten)\b/g) || [];
  const dativeTokens = folded.match(/\b[a-z]+(?:ya|ye|na|ne|a|e)\b/g) || [];

  let ablSlug = null;
  for (const tok of ablativeTokens) {
    const slug = detectWalletSlugFromToken(tok);
    if (slug) {
      ablSlug = slug;
      break;
    }
  }

  let datSlug = null;
  for (const tok of dativeTokens) {
    const slug = detectWalletSlugFromToken(tok);
    if (slug && slug !== ablSlug) {
      datSlug = slug;
      break;
    }
  }

  if (ablSlug && datSlug) {
    return {
      isTransfer: true,
      sourceWallet: findWalletBySlug(wallets, ablSlug),
      targetWallet: findWalletBySlug(wallets, datSlug),
    };
  }

  // ATM cash withdrawal shortcut: "atm 500 cektim"
  if (
    (/\batm\b/.test(folded) && /\bcek/.test(folded)) ||
    (/\bbanka/.test(folded) && /\bcek/.test(folded) && /\bnakit/.test(folded))
  ) {
    return {
      isTransfer: true,
      sourceWallet: findWalletBySlug(wallets, 'bank'),
      targetWallet: findWalletBySlug(wallets, 'cash'),
    };
  }

  if (/\b(virman|aktar|transfer)\b/.test(folded)) {
    const matchedSlugs = [];
    for (const [slug, words] of Object.entries(WALLET_SYNONYMS)) {
      for (const kw of words) {
        if (folded.includes(foldAsciiTr(kw)) && !matchedSlugs.includes(slug)) {
          matchedSlugs.push(slug);
          break;
        }
      }
    }
    return {
      isTransfer: true,
      sourceWallet: findWalletBySlug(wallets, matchedSlugs[0] || 'bank'),
      targetWallet: findWalletBySlug(wallets, matchedSlugs[1] || 'cash'),
    };
  }

  return { isTransfer: false, sourceWallet: null, targetWallet: null };
}

function matchCreditCard(normalizedText, creditCards) {
  if (!creditCards || creditCards.length === 0) return null;
  const folded = foldAsciiTr(normalizedText);
  for (const card of creditCards) {
    const cardFolded = foldAsciiTr(card.name);
    if (cardFolded && folded.includes(cardFolded)) {
      return card;
    }
  }
  if (/\b(kredi kart|kartla|karttan)\b/.test(folded)) {
    return creditCards[0];
  }
  return null;
}

function matchSingleWallet(normalizedText, wallets) {
  const folded = foldAsciiTr(normalizedText);
  for (const [slug, words] of Object.entries(WALLET_SYNONYMS)) {
    for (const kw of words) {
      if (folded.includes(foldAsciiTr(kw))) {
        const found = findWalletBySlug(wallets, slug);
        if (found) return found;
      }
    }
  }
  return wallets[0] || null;
}

function detectCategoryAndType(normalizedText) {
  const folded = foldAsciiTr(normalizedText);

  for (const rule of INCOME_RULES) {
    for (const kw of rule.keywords) {
      if (folded.includes(foldAsciiTr(kw))) {
        return { type: 'income', categoryKey: rule.categoryKey };
      }
    }
  }

  for (const rule of EXPENSE_RULES) {
    for (const kw of rule.keywords) {
      if (folded.includes(foldAsciiTr(kw))) {
        return { type: 'expense', categoryKey: rule.categoryKey };
      }
    }
  }

  return { type: 'expense', categoryKey: 'diger' };
}

function buildCleanTitle(cleanedText, { type, categoryKey, sourceWallet, targetWallet, creditCards }) {
  const stopWords = new Set([
    'tl',
    'lira',
    'ile',
    'icin',
    'için',
    've',
    'bir',
    'odendi',
    'ödendi',
    'aldim',
    'aldım',
    'harcadim',
    'harcadım',
    'cektim',
    'çektim',
    'aktardim',
    'aktardım',
    'virman',
    'transfer',
    'kartla',
    'karttan',
    'kredi',
    'karti',
    'kartı',
    'yatti',
    'yattı',
  ]);

  for (const words of Object.values(WALLET_SYNONYMS)) {
    for (const w of words) {
      stopWords.add(foldAsciiTr(w));
    }
  }
  for (const card of creditCards || []) {
    for (const part of foldAsciiTr(card.name).split(/\s+/)) {
      if (part) stopWords.add(part);
    }
  }

  const tokens = cleanedText
    .replace(/[₺.,:;!?]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((tok) => tok && !stopWords.has(foldAsciiTr(tok)));

  if (tokens.length > 0) {
    return tokens.map((t) => capitalizeTr(normalizeTr(t))).join(' ');
  }

  if (type === 'transfer' && sourceWallet && targetWallet) {
    return `${sourceWallet.name} → ${targetWallet.name}`;
  }

  const fallbackTitles = {
    market: 'Market',
    yemek: 'Yemek & Kafe',
    ulasim: 'Ulaşım',
    faturalar: 'Fatura',
    ev_kira: 'Ev & Kira',
    saglik: 'Sağlık',
    giyim: 'Giyim',
    elektronik: 'Elektronik',
    eglence: 'Eğlence',
    maas: 'Maaş',
    yemek_yukleme: 'Yemek Kartı Yükleme',
    iade_hediye: 'İade & Hediye',
    birikim_getiri: 'Birikim Getirisi',
    ek_gelir: 'Ek Gelir',
    diger: 'Harcama',
  };

  return fallbackTitles[categoryKey] || 'İşlem';
}

export function parseTurkishEntry(
  rawText,
  { wallets = [], creditCards = [], now = new Date() } = {}
) {
  const text = String(rawText || '').trim();
  if (!text) {
    return { valid: false };
  }

  const normalized = normalizeTr(text);

  // 1. Date
  const dateRes = extractDateFromText(normalized, now);
  // 2. Installments
  const instRes = extractInstallments(dateRes.cleanedText);
  // 3. Amount
  const amountRes = extractAmount(instRes.cleanedText);

  // 4. Virman vs Card vs Wallet
  const transferInfo = detectDirectionTransfer(normalized, wallets);

  let type = 'expense';
  let categoryKey = 'diger';
  let wallet = null;
  let targetWallet = null;
  let matchedCard = null;

  if (transferInfo.isTransfer && transferInfo.sourceWallet && transferInfo.targetWallet) {
    type = 'transfer';
    categoryKey = 'virman';
    wallet = transferInfo.sourceWallet;
    targetWallet = transferInfo.targetWallet;
  } else {
    const catInfo = detectCategoryAndType(normalized);
    type = catInfo.type;
    categoryKey = catInfo.categoryKey;

    if (type === 'expense') {
      matchedCard = matchCreditCard(normalized, creditCards);
      if (!matchedCard && instRes.installmentCount > 1 && creditCards.length > 0) {
        matchedCard = creditCards[0];
      }
    }

    if (!matchedCard) {
      wallet = matchSingleWallet(normalized, wallets);
    }
  }

  const title = buildCleanTitle(amountRes.cleanedText, {
    type,
    categoryKey,
    sourceWallet: wallet,
    targetWallet,
    creditCards,
  });

  const billType =
    type === 'expense' && categoryKey === 'faturalar'
      ? inferBillType('', normalized, '')
      : '';

  const valid = Boolean(
    amountRes.amountKurus &&
      amountRes.amountKurus > 0 &&
      (matchedCard || (wallet && (type !== 'transfer' || (targetWallet && targetWallet.id !== wallet.id))))
  );

  return {
    valid,
    rawText: text,
    type,
    amountKurus: amountRes.amountKurus || 0,
    walletId: wallet ? wallet.id : null,
    walletName: wallet ? wallet.name : null,
    targetWalletId: targetWallet ? targetWallet.id : null,
    targetWalletName: targetWallet ? targetWallet.name : null,
    cardId: matchedCard ? matchedCard.id : null,
    cardName: matchedCard ? matchedCard.name : null,
    installmentCount: matchedCard ? instRes.installmentCount : 1,
    categoryKey,
    billType,
    title,
    dateIso: dateRes.dateIso,
    dateLabel: dateRes.dateLabel,
  };
}
