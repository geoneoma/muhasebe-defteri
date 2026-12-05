const MONTHS_TR_SHORT = [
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

const MONTHS_TR_LONG = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

export function formatTRY(
  kurus,
  { showSign = false, showDecimals = true, hideSymbol = false } = {}
) {
  const safeKurus = Number.isFinite(kurus) ? Math.round(kurus) : 0;
  const isNegative = safeKurus < 0;
  const absKurus = Math.abs(safeKurus);

  const wholePart = Math.floor(absKurus / 100);
  const decimalPart = String(absKurus % 100).padStart(2, '0');
  const formattedWhole = String(wholePart).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  let signPrefix = '';
  if (isNegative) {
    signPrefix = '-';
  } else if (showSign && safeKurus > 0) {
    signPrefix = '+';
  }

  const symbol = hideSymbol ? '' : '₺';
  const decimals = showDecimals ? `,${decimalPart}` : '';

  return `${signPrefix}${symbol}${formattedWhole}${decimals}`;
}

export function formatInputFromKurus(kurus) {
  const safeKurus = Number.isFinite(kurus) ? Math.round(kurus) : 0;
  const isNegative = safeKurus < 0;
  const absKurus = Math.abs(safeKurus);
  const whole = Math.floor(absKurus / 100);
  const dec = absKurus % 100;
  const prefix = isNegative ? '-' : '';
  if (dec === 0) {
    return `${prefix}${whole}`;
  }
  return `${prefix}${whole},${String(dec).padStart(2, '0')}`;
}

export function sanitizeMoneyInput(rawText, { allowNegative = false } = {}) {
  if (!rawText) return '';
  let text = String(rawText).replace(/\s+/g, '');
  let sign = '';
  if (allowNegative && text.startsWith('-')) {
    sign = '-';
    text = text.slice(1);
  }
  text = text.replace(/[^0-9.,]/g, '');

  // Keep only the first decimal separator if user types multiple
  const firstComma = text.indexOf(',');
  const firstDot = text.indexOf('.');

  if (firstComma !== -1) {
    const intPart = text.slice(0, firstComma).replace(/[.,]/g, '');
    const fracPart = text.slice(firstComma + 1).replace(/[.,]/g, '').slice(0, 2);
    return `${sign}${intPart},${fracPart}`;
  }

  if (firstDot !== -1) {
    const afterDot = text.slice(firstDot + 1).replace(/[.,]/g, '');
    if (afterDot.length <= 2) {
      const intPart = text.slice(0, firstDot).replace(/[.,]/g, '');
      return `${sign}${intPart},${afterDot}`;
    }
    // Treat dots as thousands if 3 digits follow
    return `${sign}${text.replace(/[.,]/g, '')}`;
  }

  return `${sign}${text}`;
}

export function parseAmountToKurus(rawText, { allowNegative = false } = {}) {
  if (rawText === null || rawText === undefined) return null;
  let cleaned = String(rawText).trim().replace(/\s+/g, '').replace(/₺/g, '');
  if (!cleaned) return null;

  let isNegative = false;
  if (cleaned.startsWith('-')) {
    if (!allowNegative) return null;
    isNegative = true;
    cleaned = cleaned.slice(1);
  }

  if (!cleaned) return null;

  let normalized;
  if (cleaned.includes(',')) {
    const parts = cleaned.split(',');
    const intPart = (parts[0] || '0').replace(/\./g, '');
    const decPart = (parts.slice(1).join('') || '').replace(/\./g, '');
    normalized = `${intPart}.${decPart}`;
  } else if (cleaned.includes('.')) {
    const dotParts = cleaned.split('.');
    if (dotParts.length === 2 && dotParts[1].length <= 2) {
      normalized = `${dotParts[0] || '0'}.${dotParts[1]}`;
    } else {
      normalized = cleaned.replace(/\./g, '');
    }
  } else {
    normalized = cleaned;
  }

  if (!/^\d+(\.\d*)?$/.test(normalized)) {
    return null;
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return null;
  }

  const kurus = Math.round(parsed * 100);
  return isNegative ? -kurus : kurus;
}

export function formatPercent(partKurus, totalKurus) {
  if (!totalKurus || totalKurus <= 0 || !partKurus || partKurus <= 0) {
    return '%0,0';
  }
  const pct = (partKurus / totalKurus) * 100;
  return `%${pct.toFixed(1).replace('.', ',')}`;
}

export function toLocalDateKey(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '0000-00-00';
  }
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDayHeader(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  const now = new Date();
  const todayKey = toLocalDateKey(now.toISOString());
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yesterday.toISOString());
  const targetKey = toLocalDateKey(date.toISOString());

  if (targetKey === todayKey) return 'Bugün';
  if (targetKey === yesterdayKey) return 'Dün';

  return `${date.getDate()} ${MONTHS_TR_SHORT[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatShortTime(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatMonthYearTitle(date = new Date()) {
  return `${MONTHS_TR_LONG[date.getMonth()]} ${date.getFullYear()}`;
}
