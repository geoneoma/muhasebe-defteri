import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import { FONTS } from '../theme';

const SPLASH_ICON = require('../../assets/splash-icon.png');

export default function SplashOverlay({ ready }) {
  const containerOpacity = useRef(new Animated.Value(1)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.92)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const textTranslateY = useRef(new Animated.Value(8)).current;

  const readyRef = useRef(ready);
  readyRef.current = ready;
  const hasEnteredRef = useRef(false);
  const exitStartedRef = useRef(false);
  const exitTimerRef = useRef(null);
  const activeAnimRef = useRef(null);

  const [hidden, setHidden] = useState(false);

  const startExit = useCallback(() => {
    if (exitStartedRef.current) return;
    exitStartedRef.current = true;

    exitTimerRef.current = setTimeout(() => {
      const exitAnim = Animated.parallel([
        Animated.timing(containerOpacity, {
          toValue: 0,
          duration: 200,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(logoScale, {
          toValue: 1.03,
          duration: 200,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]);
      activeAnimRef.current = exitAnim;
      exitAnim.start(({ finished }) => {
        if (finished) {
          setHidden(true);
        }
      });
    }, 120);
  }, [containerOpacity, logoScale]);

  useEffect(() => {
    const entranceAnim = Animated.parallel([
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(logoScale, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(40),
        Animated.parallel([
          Animated.timing(textOpacity, {
            toValue: 1,
            duration: 180,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(textTranslateY, {
            toValue: 0,
            duration: 180,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ]),
    ]);

    activeAnimRef.current = entranceAnim;
    entranceAnim.start(({ finished }) => {
      if (!finished) return;
      hasEnteredRef.current = true;
      if (readyRef.current) {
        startExit();
      }
    });

    return () => {
      if (exitTimerRef.current) {
        clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
      if (activeAnimRef.current) {
        activeAnimRef.current.stop();
        activeAnimRef.current = null;
      }
    };
  }, [logoOpacity, logoScale, startExit, textOpacity, textTranslateY]);

  useEffect(() => {
    if (ready && hasEnteredRef.current) {
      startExit();
    }
  }, [ready, startExit]);

  if (hidden) return null;

  return (
    <Animated.View
      style={[styles.container, { opacity: containerOpacity }]}
      pointerEvents="none"
    >
      <Animated.View
        style={[
          styles.emblemWrap,
          {
            opacity: logoOpacity,
            transform: [{ scale: logoScale }],
          },
        ]}
      >
        <Image source={SPLASH_ICON} style={styles.icon} resizeMode="contain" />
      </Animated.View>
      <Animated.View
        style={[
          styles.textWrap,
          {
            opacity: textOpacity,
            transform: [{ translateY: textTranslateY }],
          },
        ]}
      >
        <Text style={styles.title}>Muhasebe Defteri</Text>
        <Text style={styles.subtitle}>Ortak Bütçe & Varlık Takibi</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#0B101B',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
  },
  emblemWrap: {
    width: 116,
    height: 116,
    borderRadius: 28,
    backgroundColor: '#131B2C',
    borderWidth: 1,
    borderColor: '#24324B',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  icon: {
    width: 86,
    height: 86,
  },
  textWrap: {
    alignItems: 'center',
  },
  title: {
    fontFamily: FONTS.bold,
    fontSize: 22,
    color: '#F4F7FB',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: '#9AA8BF',
    marginTop: 6,
  },
});
