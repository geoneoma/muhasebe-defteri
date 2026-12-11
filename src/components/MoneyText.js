import React, { useContext, useEffect, useRef, useState } from 'react';
import { Animated, Easing } from 'react-native';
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

  const [displayMasked, setDisplayMasked] = useState(masked);
  const prevMaskedRef = useRef(masked);
  const opacity = useRef(new Animated.Value(1)).current;
  const translateY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (prevMaskedRef.current === masked) {
      return undefined;
    }

    prevMaskedRef.current = masked;
    let cancelled = false;

    opacity.stopAnimation();
    translateY.stopAnimation();

    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 0,
        duration: 90,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: masked ? -3 : 3,
        duration: 90,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start(() => {
      if (cancelled) return;
      setDisplayMasked(masked);
      translateY.setValue(masked ? 3 : -3);

      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 120,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: 0,
          duration: 120,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    });

    return () => {
      cancelled = true;
      opacity.stopAnimation();
      translateY.stopAnimation();
    };
  }, [masked, opacity, translateY]);

  return (
    <Animated.Text
      numberOfLines={numberOfLines}
      style={[
        { fontFamily: FONTS[weight] || FONTS.bold },
        TABULAR_STYLE,
        style,
        { opacity, transform: [{ translateY }] },
      ]}
      {...rest}
    >
      {displayMasked
        ? hideSymbol
          ? '••••••'
          : '₺••••••'
        : formatTRY(kurus, { showSign, showDecimals, hideSymbol })}
    </Animated.Text>
  );
}
