export const EXPENSE_CATEGORIES = [
  { key: 'market', label: 'Market', icon: 'cart-outline' },
  { key: 'yemek', label: 'Yemek & Kafe', icon: 'silverware-fork-knife' },
  { key: 'ulasim', label: 'Ulaşım', icon: 'bus' },
  { key: 'faturalar', label: 'Faturalar', icon: 'flash-outline' },
  { key: 'ev_kira', label: 'Ev & Kira', icon: 'home-outline' },
  { key: 'saglik', label: 'Sağlık', icon: 'medical-bag' },
  { key: 'giyim', label: 'Giyim', icon: 'tshirt-crew-outline' },
  { key: 'elektronik', label: 'Elektronik', icon: 'laptop' },
  { key: 'eglence', label: 'Eğlence', icon: 'movie-open-outline' },
  { key: 'abonelik', label: 'Abonelik', icon: 'autorenew' },
  { key: 'diger', label: 'Diğer', icon: 'dots-horizontal-circle-outline' },
];

export const BILL_TYPES = [
  { key: 'su', label: 'Su', icon: 'water-outline', colorKey: 'bank' },
  { key: 'elektrik', label: 'Elektrik', icon: 'flash-outline', colorKey: 'savings' },
  { key: 'dogalgaz', label: 'Doğalgaz', icon: 'fire', colorKey: 'mealCard' },
  { key: 'telefon', label: 'Telefon', icon: 'cellphone', colorKey: 'transfer' },
  { key: 'internet', label: 'İnternet', icon: 'wifi', colorKey: 'income' },
];

export const INCOME_CATEGORIES = [
  { key: 'maas', label: 'Maaş', icon: 'briefcase-outline' },
  { key: 'yemek_yukleme', label: 'Yemek Kartı', icon: 'credit-card-plus-outline' },
  { key: 'ek_gelir', label: 'Ek Gelir', icon: 'cash-plus' },
  { key: 'iade_hediye', label: 'İade & Hediye', icon: 'gift-outline' },
  { key: 'birikim_getiri', label: 'Birikim Getirisi', icon: 'trending-up' },
  { key: 'diger_gelir', label: 'Diğer Gelir', icon: 'plus-circle-outline' },
];

export const SYSTEM_CATEGORIES = {
  virman: { key: 'virman', label: 'Virman', icon: 'swap-horizontal' },
  bakiye_duzeltme: {
    key: 'bakiye_duzeltme',
    label: 'Bakiye Düzeltme',
    icon: 'tune-variant',
  },
  kart_odeme: {
    key: 'kart_odeme',
    label: 'Kart Ödemesi',
    icon: 'credit-card-check-outline',
  },
  kredi_taksit: {
    key: 'kredi_taksit',
    label: 'Kredi Taksiti',
    icon: 'bank-transfer-out',
  },
};

const ALL_CATEGORY_MAP = {};
for (const item of [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES]) {
  ALL_CATEGORY_MAP[item.key] = item;
}
Object.assign(ALL_CATEGORY_MAP, SYSTEM_CATEGORIES);

const BILL_TYPE_MAP = {};
for (const bill of BILL_TYPES) {
  BILL_TYPE_MAP[bill.key] = bill;
}

export function getCategoryMeta(categoryKey) {
  return (
    ALL_CATEGORY_MAP[categoryKey] || {
      key: categoryKey || 'diger',
      label: 'Diğer',
      icon: 'dots-horizontal-circle-outline',
    }
  );
}

export function getBillTypeMeta(billKey) {
  return BILL_TYPE_MAP[billKey] || null;
}

function foldBillText(value) {
  return String(value || '')
    .replace(/İ/g, 'i')
    .replace(/I/g, 'ı')
    .toLowerCase()
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ş/g, 's')
    .replace(/ü/g, 'u');
}

export function inferBillType(billType, title = '', note = '') {
  if (billType && BILL_TYPE_MAP[billType]) {
    return billType;
  }
  const combined = foldBillText(`${title} ${note}`);
  if (/\b(dogalgaz|dogal gaz|igdas|baskentgaz|izmirgaz)\b/.test(combined)) {
    return 'dogalgaz';
  }
  if (/\b(elektrik|enerjisa|ck bogazici|gediz|ayedas|bedas)\b/.test(combined)) {
    return 'elektrik';
  }
  if (/\b(internet|fiber|superonline|turknet|ttnet|kablonet|adsl)\b/.test(combined)) {
    return 'internet';
  }
  if (/\b(telefon|mobil|hat|turkcell|vodafone|avea|gsm)\b/.test(combined)) {
    return 'telefon';
  }
  if (/\b(su|iski|aski|izsu|buski|koski|su faturasi)\b/.test(combined)) {
    return 'su';
  }
  return '';
}
