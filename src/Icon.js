import React from 'react';
import { Text } from 'react-native';
import glyphs from './glyphmap.json';

// Gömülü 'material-community' fontunu doğrudan kullanır (çalışma anında yükleme yok).
export default function Icon({ name, size = 24, color = '#fff' }) {
  const code = glyphs[name];
  return (
    <Text allowFontScaling={false}
      style={{ fontFamily: 'material-community', fontSize: size, color, lineHeight: size * 1.1, fontWeight: 'normal' }}>
      {code ? String.fromCodePoint(code) : '?'}
    </Text>
  );
}
