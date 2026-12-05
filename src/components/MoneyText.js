import React, { useContext } from 'react';
import { Text } from 'react-native';
import { FONTS, TABULAR_STYLE } from '../theme';
import { formatTRY } from '../utils/format';
import { FinanceContext } from '../context/FinanceContext';

export default function MoneyText({
  kurus = 0,
  weight = 'bold',
  showSign = false,
  showDecimals = true,
  hideSymbol = false,
  forceShow = false,
  style,
  numberOfLines = 1,
  ...rest
}) {
  const financeCtx = useContext(FinanceContext);
  const masked = Boolean(financeCtx?.hideBalances) && !forceShow;

  return (
    <Text
      numberOfLines={numberOfLines}
      style={[
        { fontFamily: FONTS[weight] || FONTS.bold },
        TABULAR_STYLE,
        style,
      ]}
      {...rest}
    >
      {masked
        ? hideSymbol
          ? '••••••'
          : '₺••••••'
        : formatTRY(kurus, { showSign, showDecimals, hideSymbol })}
    </Text>
  );
}
