import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { FONTS, RADII, SPACING } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import ScalePressable from './ScalePressable';

const MENU_ACTIONS = [
  {
    key: 'expense',
    label: 'Gider Ekle',
    subtitle: 'Harcama veya fatura',
    icon: 'arrow-up-circle-outline',
  },
  {
    key: 'income',
    label: 'Gelir Ekle',
    subtitle: 'Maaş veya ek gelir',
    icon: 'arrow-down-circle-outline',
  },
  {
    key: 'transfer',
    label: 'Virman',
    subtitle: 'Cüzdanlar arası transfer',
    icon: 'swap-horizontal',
  },
];

export default function ActionMenuOverlay({ visible, onClose, onSelect }) {
  const { theme } = useTheme();
  const c = theme.colors;

  const [rendered, setRendered] = useState(visible);
  const renderedRef = useRef(rendered);
  renderedRef.current = rendered;
  const progress = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const activeAnimRef = useRef(null);

  useEffect(() => {
    if (activeAnimRef.current) {
      activeAnimRef.current.stop();
      activeAnimRef.current = null;
    }

    if (visible) {
      setRendered(true);
      const enterAnim = Animated.timing(progress, {
        toValue: 1,
        duration: 190,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      });
      activeAnimRef.current = enterAnim;
      enterAnim.start();
    } else if (renderedRef.current) {
      const exitAnim = Animated.timing(progress, {
        toValue: 0,
        duration: 150,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      });
      activeAnimRef.current = exitAnim;
      exitAnim.start(({ finished }) => {
        if (finished) {
          setRendered(false);
        }
      });
    }

    return () => {
      if (activeAnimRef.current) {
        activeAnimRef.current.stop();
        activeAnimRef.current = null;
      }
    };
  }, [visible, progress]);

  if (!rendered) return null;

  const cardTranslateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [14, 0],
  });
  const cardScale = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.94, 1],
  });

  return (
    <View style={styles.root} pointerEvents={visible ? 'auto' : 'none'}>
      <Animated.View
        style={[
          StyleSheet.absoluteFillObject,
          { backgroundColor: c.overlay, opacity: progress },
        ]}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Aksiyon menüsünü kapat"
        />
      </Animated.View>

      <Animated.View
        style={[
          styles.card,
          {
            backgroundColor: c.surface,
            borderColor: c.border,
            opacity: progress,
            transform: [{ translateY: cardTranslateY }, { scale: cardScale }],
          },
        ]}
      >
        {MENU_ACTIONS.map((item, idx) => {
          const accent =
            item.key === 'income'
              ? c.income
              : item.key === 'transfer'
              ? c.transfer
              : c.expense;
          const softBg =
            item.key === 'income'
              ? c.incomeSoft
              : item.key === 'transfer'
              ? c.transferSoft
              : c.expenseSoft;

          return (
            <ScalePressable
              key={item.key}
              scaleTo={0.96}
              onPress={() => onSelect(item.key)}
              style={[
                styles.row,
                {
                  backgroundColor: c.surfaceElevated,
                  borderColor: c.borderSubtle,
                  marginBottom: idx < MENU_ACTIONS.length - 1 ? SPACING.xs : 0,
                },
              ]}
            >
              <View style={[styles.iconWrap, { backgroundColor: softBg }]}>
                <MaterialCommunityIcons
                  name={item.icon}
                  size={20}
                  color={accent}
                />
              </View>
              <View style={styles.textWrap}>
                <Text style={[styles.label, { color: c.textPrimary }]}>
                  {item.label}
                </Text>
                <Text style={[styles.subtitle, { color: c.textSecondary }]}>
                  {item.subtitle}
                </Text>
              </View>
              <MaterialCommunityIcons
                name="chevron-right"
                size={18}
                color={c.textMuted}
              />
            </ScalePressable>
          );
        })}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
    zIndex: 40,
  },
  card: {
    marginHorizontal: SPACING.lg,
    marginBottom: SPACING.md,
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: SPACING.sm,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    paddingVertical: 11,
    gap: SPACING.md,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
  },
  label: {
    fontFamily: FONTS.bold,
    fontSize: 14,
  },
  subtitle: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    marginTop: 1,
  },
});
