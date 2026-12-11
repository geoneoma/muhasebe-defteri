import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { FONTS, RADII, SPACING, TABULAR_STYLE } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { useFinance } from '../context/FinanceContext';
import { formatTRY } from '../utils/format';

export default function TransactionFeedbackToast() {
  const { theme } = useTheme();
  const c = theme.colors;
  const { lastFeedback, hideBalances } = useFinance();

  const [activeFeedback, setActiveFeedback] = useState(null);
  const lastHandledIdRef = useRef(null);
  const timerRef = useRef(null);
  const animRef = useRef(null);

  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-12)).current;
  const scale = useRef(new Animated.Value(0.96)).current;
  const iconOffset = useRef(new Animated.Value(0)).current;
  const iconScale = useRef(new Animated.Value(0.86)).current;

  useEffect(() => {
    if (!lastFeedback || lastFeedback.id === lastHandledIdRef.current) {
      return undefined;
    }

    lastHandledIdRef.current = lastFeedback.id;

    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (animRef.current) {
      animRef.current.stop();
      animRef.current = null;
    }

    setActiveFeedback(lastFeedback);

    opacity.setValue(0);
    translateY.setValue(-12);
    scale.setValue(0.96);
    iconScale.setValue(0.86);

    const startOffset =
      lastFeedback.type === 'income'
        ? -6
        : lastFeedback.type === 'transfer'
        ? -8
        : 6;
    iconOffset.setValue(startOffset);

    const enterAnim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 1,
        duration: 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(iconOffset, {
        toValue: 0,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(iconScale, {
        toValue: 1,
        duration: 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);

    animRef.current = enterAnim;
    enterAnim.start(({ finished }) => {
      if (!finished) return;
      timerRef.current = setTimeout(() => {
        const exitAnim = Animated.parallel([
          Animated.timing(opacity, {
            toValue: 0,
            duration: 180,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(translateY, {
            toValue: -10,
            duration: 180,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
          }),
        ]);
        animRef.current = exitAnim;
        exitAnim.start(({ finished: exitDone }) => {
          if (exitDone) {
            setActiveFeedback(null);
          }
        });
      }, 1600);
    });

    return undefined;
  }, [lastFeedback, opacity, translateY, scale, iconOffset, iconScale]);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      if (animRef.current) {
        animRef.current.stop();
      }
    };
  }, []);

  if (!activeFeedback) return null;

  const isIncome = activeFeedback.type === 'income';
  const isTransfer = activeFeedback.type === 'transfer';

  const accentColor = isIncome
    ? c.income
    : isTransfer
    ? c.transfer
    : c.expense;
  const softBg = isIncome
    ? c.incomeSoft
    : isTransfer
    ? c.transferSoft
    : c.expenseSoft;
  const iconName = isIncome
    ? 'arrow-down-circle'
    : isTransfer
    ? 'swap-horizontal'
    : 'arrow-up-circle';

  const primaryLabel = isIncome
    ? 'Gelir eklendi'
    : isTransfer
    ? 'Virman tamamlandı'
    : 'Gider kaydedildi';

  const subtitle =
    isTransfer && activeFeedback.sourceName && activeFeedback.targetName
      ? `${activeFeedback.sourceName} → ${activeFeedback.targetName}`
      : activeFeedback.title || activeFeedback.sourceName || '';

  const absAmount = Math.abs(activeFeedback.amountKurus || 0);
  const signedAmount = isTransfer ? absAmount : isIncome ? absAmount : -absAmount;
  const amountText = hideBalances
    ? '₺••••••'
    : formatTRY(signedAmount, { showSign: !isTransfer });

  const iconTransform = isTransfer
    ? [{ translateX: iconOffset }, { scale: iconScale }]
    : [{ translateY: iconOffset }, { scale: iconScale }];

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.wrap,
        {
          opacity,
          transform: [{ translateY }, { scale }],
        },
      ]}
    >
      <View
        style={[
          styles.card,
          {
            backgroundColor: c.surfaceElevated,
            borderColor: accentColor,
          },
        ]}
      >
        <View style={[styles.iconBadge, { backgroundColor: softBg }]}>
          <Animated.View style={{ transform: iconTransform }}>
            <MaterialCommunityIcons
              name={iconName}
              size={19}
              color={accentColor}
            />
          </Animated.View>
        </View>

        <View style={styles.textCol}>
          <Text style={[styles.title, { color: c.textPrimary }]} numberOfLines={1}>
            {primaryLabel}
          </Text>
          {subtitle ? (
            <Text
              style={[styles.subtitle, { color: c.textSecondary }]}
              numberOfLines={1}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>

        <Text
          numberOfLines={1}
          style={[styles.amount, { color: accentColor }, TABULAR_STYLE]}
        >
          {amountText}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: SPACING.sm,
    left: SPACING.lg,
    right: SPACING.lg,
    zIndex: 60,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADII.lg,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    gap: SPACING.sm,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
  },
  title: {
    fontFamily: FONTS.bold,
    fontSize: 13,
  },
  subtitle: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    marginTop: 1,
  },
  amount: {
    fontFamily: FONTS.extraBold,
    fontSize: 14,
  },
});
