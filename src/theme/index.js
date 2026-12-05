export const FONTS = {
  regular: 'PlusJakartaSans-Regular',
  medium: 'PlusJakartaSans-Medium',
  semiBold: 'PlusJakartaSans-SemiBold',
  bold: 'PlusJakartaSans-Bold',
  extraBold: 'PlusJakartaSans-ExtraBold',
};

export const TABULAR_STYLE = {
  fontVariant: ['tabular-nums'],
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
};

export const RADII = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 24,
  pill: 999,
};

export const DARK_THEME = {
  mode: 'dark',
  statusBarStyle: 'light',
  colors: {
    bg: '#0B101B',
    surface: '#131B2C',
    surfaceElevated: '#1B263B',
    surfaceSoft: '#162033',
    border: '#24324B',
    borderSubtle: '#1D293E',

    textPrimary: '#F4F7FB',
    textSecondary: '#9AA8BF',
    textMuted: '#64748B',
    textOnAccent: '#07130E',

    income: '#10B981',
    incomeSoft: 'rgba(16, 185, 129, 0.14)',
    safe: '#10B981',

    expense: '#F45B69',
    expenseSoft: 'rgba(244, 91, 105, 0.14)',

    mealCard: '#F97316',
    mealCardSoft: 'rgba(249, 115, 22, 0.14)',

    savings: '#F5B731',
    savingsSoft: 'rgba(245, 183, 49, 0.15)',

    bank: '#38BDF8',
    bankSoft: 'rgba(56, 189, 248, 0.14)',

    cash: '#10B981',
    cashSoft: 'rgba(16, 185, 129, 0.14)',

    transfer: '#818CF8',
    transferSoft: 'rgba(129, 140, 248, 0.15)',

    adjustment: '#94A3B8',
    adjustmentSoft: 'rgba(148, 163, 184, 0.14)',

    primary: '#10B981',
    overlay: 'rgba(5, 8, 15, 0.72)',
  },
};

export const LIGHT_THEME = {
  mode: 'light',
  statusBarStyle: 'dark',
  colors: {
    bg: '#F7F3EA',
    surface: '#FFFDF8',
    surfaceElevated: '#EFE9DC',
    surfaceSoft: '#F3EEE3',
    border: '#E2DACE',
    borderSubtle: '#ECE6DA',

    textPrimary: '#1A2230',
    textSecondary: '#4E5B6E',
    textMuted: '#7E8A9B',
    textOnAccent: '#FFFFFF',

    income: '#059669',
    incomeSoft: 'rgba(5, 150, 105, 0.11)',
    safe: '#059669',

    expense: '#DC3E4C',
    expenseSoft: 'rgba(220, 62, 76, 0.11)',

    mealCard: '#EA580C',
    mealCardSoft: 'rgba(234, 88, 12, 0.11)',

    savings: '#C58900',
    savingsSoft: 'rgba(197, 137, 0, 0.13)',

    bank: '#0284C7',
    bankSoft: 'rgba(2, 132, 199, 0.11)',

    cash: '#059669',
    cashSoft: 'rgba(5, 150, 105, 0.11)',

    transfer: '#4F46E5',
    transferSoft: 'rgba(79, 70, 229, 0.11)',

    adjustment: '#64748B',
    adjustmentSoft: 'rgba(100, 116, 139, 0.12)',

    primary: '#059669',
    overlay: 'rgba(26, 34, 48, 0.45)',
  },
};

export function getTheme(mode) {
  return mode === 'light' ? LIGHT_THEME : DARK_THEME;
}

export function getWalletColors(theme, colorKey) {
  const c = theme.colors;
  switch (colorKey) {
    case 'bank':
      return { color: c.bank, soft: c.bankSoft };
    case 'cash':
      return { color: c.cash, soft: c.cashSoft };
    case 'mealCard':
      return { color: c.mealCard, soft: c.mealCardSoft };
    case 'savings':
      return { color: c.savings, soft: c.savingsSoft };
    default:
      return { color: c.primary, soft: c.incomeSoft };
  }
}
