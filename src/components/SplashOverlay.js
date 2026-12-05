import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, StyleSheet, Text, View } from 'react-native';
import { FONTS } from '../theme';

const SPLASH_ICON = require('../../assets/splash-icon.png');

export default function SplashOverlay({ ready }) {
  const opacity = useRef(new Animated.Value(1)).current;
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      Animated.timing(opacity, {
        toValue: 0,
        duration: 280,
        useNativeDriver: true,
      }).start(() => {
        setHidden(true);
      });
    }, 180);

    return () => clearTimeout(timer);
  }, [ready, opacity]);

  if (hidden) return null;

  return (
    <Animated.View style={[styles.container, { opacity }]} pointerEvents="none">
      <View style={styles.emblemWrap}>
        <Image source={SPLASH_ICON} style={styles.icon} resizeMode="contain" />
      </View>
      <Text style={styles.title}>Muhasebe Defteri</Text>
      <Text style={styles.subtitle}>Ortak Bütçe & Varlık Takibi</Text>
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
