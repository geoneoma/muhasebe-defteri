import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { DARK_THEME, LIGHT_THEME, getTheme } from './index';
import { setSetting } from '../db/financeRepository';

const ThemeContext = createContext(null);

const INTERPOLATED_COLOR_KEYS = [
  'bg',
  'surface',
  'surfaceElevated',
  'surfaceSoft',
  'border',
  'borderSubtle',
  'textPrimary',
  'textSecondary',
  'textMuted',
  'primary',
];

export function ThemeProvider({ initialMode = 'dark', children }) {
  const [mode, setMode] = useState(initialMode === 'light' ? 'light' : 'dark');
  const [veilColor, setVeilColor] = useState(null);

  const themeAnim = useRef(
    new Animated.Value(initialMode === 'light' ? 1 : 0)
  ).current;
  const veilOpacity = useRef(new Animated.Value(0)).current;
  const prevModeRef = useRef(mode);

  useEffect(() => {
    if (prevModeRef.current === mode) {
      return undefined;
    }

    const prevBg = getTheme(prevModeRef.current).colors.bg;
    prevModeRef.current = mode;

    themeAnim.stopAnimation();
    veilOpacity.stopAnimation();

    const colorAnim = Animated.timing(themeAnim, {
      toValue: mode === 'light' ? 1 : 0,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });

    setVeilColor(prevBg);
    veilOpacity.setValue(0.2);

    const veilAnim = Animated.timing(veilOpacity, {
      toValue: 0,
      duration: 190,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    });

    colorAnim.start();
    veilAnim.start(({ finished }) => {
      if (finished) {
        setVeilColor(null);
      }
    });

    return () => {
      colorAnim.stop();
      veilAnim.stop();
    };
  }, [mode, themeAnim, veilOpacity]);

  const setThemeMode = useCallback((nextMode) => {
    const normalized = nextMode === 'light' ? 'light' : 'dark';
    setMode(normalized);
    setSetting('theme_mode', normalized).catch(() => {});
  }, []);

  const toggleTheme = useCallback(() => {
    setMode((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      setSetting('theme_mode', next).catch(() => {});
      return next;
    });
  }, []);

  const animatedColors = useMemo(() => {
    const map = {};
    for (const key of INTERPOLATED_COLOR_KEYS) {
      map[key] = themeAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [DARK_THEME.colors[key], LIGHT_THEME.colors[key]],
      });
    }
    return map;
  }, [themeAnim]);

  const value = useMemo(() => {
    const theme = getTheme(mode);
    return {
      mode,
      theme,
      isDark: mode === 'dark',
      toggleTheme,
      setThemeMode,
      animatedColors,
      themeAnim,
    };
  }, [mode, toggleTheme, setThemeMode, animatedColors, themeAnim]);

  return (
    <ThemeContext.Provider value={value}>
      <View style={styles.providerRoot}>
        {children}
        {veilColor ? (
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFillObject,
              {
                backgroundColor: veilColor,
                opacity: veilOpacity,
                zIndex: 998,
              },
            ]}
          />
        ) : null}
      </View>
    </ThemeContext.Provider>
  );
}

const styles = StyleSheet.create({
  providerRoot: {
    flex: 1,
  },
});

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}
