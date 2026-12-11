import React, { useCallback, useEffect, useRef } from 'react';
import { Animated, Easing, Pressable } from 'react-native';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function ScalePressable({
  scaleTo = 0.96,
  pressInDuration = 110,
  pressOutDuration = 160,
  disabled = false,
  style,
  onPressIn,
  onPressOut,
  children,
  ...rest
}) {
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (disabled) {
      Animated.timing(scale, {
        toValue: 1,
        duration: 120,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    }
  }, [disabled, scale]);

  const handlePressIn = useCallback(
    (e) => {
      if (!disabled) {
        Animated.timing(scale, {
          toValue: scaleTo,
          duration: pressInDuration,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }).start();
      }
      onPressIn?.(e);
    },
    [disabled, onPressIn, pressInDuration, scale, scaleTo]
  );

  const handlePressOut = useCallback(
    (e) => {
      Animated.timing(scale, {
        toValue: 1,
        duration: pressOutDuration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
      onPressOut?.(e);
    },
    [onPressOut, pressOutDuration, scale]
  );

  return (
    <AnimatedPressable
      disabled={disabled}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[style, { transform: [{ scale }] }]}
      {...rest}
    >
      {children}
    </AnimatedPressable>
  );
}
