// TÜM tasarım tokenları burada. Görünümü değiştirmek için sadece bu dosyayı düzenle.
import React, { createContext, useContext, useState } from 'react';
import { useColorScheme } from 'react-native';
import { getSetting, setSetting } from './db';

export const fonts = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  bold: 'PlusJakartaSans_700Bold',
  extra: 'PlusJakartaSans_800ExtraBold',
};
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const radius = { sm: 10, md: 16, lg: 22, pill: 999 };
export const size = { caption: 12, body: 14, title: 18, big: 32 };
export const num = { fontVariant: ['tabular-nums'] }; // rakamlar titremesin

export const palettes = {
  dark: {
    bg: '#0F1626', surface: '#18213A', surface2: '#202B49', text: '#ECEFF7', muted: '#8E98B5',
    income: '#2ECC8F', expense: '#FF6B5E', meal: '#FF9A3D', saving: '#E6B94A', border: '#2A3558',
  },
  light: {
    bg: '#FAF8F5', surface: '#F3F0EA', surface2: '#EAE6DD', text: '#262B3A', muted: '#7A7F8E',
    income: '#1E9E6A', expense: '#D9534A', meal: '#D9822B', saving: '#B8912F', border: '#DDD8CC',
  },
};

const Ctx = createContext(null);
export function ThemeProvider({ children }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState(() => { try { return getSetting('theme_mode', 'system'); } catch (e) { return 'system'; } });
  const setMode = (m) => { setModeState(m); try { setSetting('theme_mode', m); } catch (e) {} };
  const name = mode === 'system' ? (system === 'light' ? 'light' : 'dark') : mode;
  const toggle = () => setMode(name === 'dark' ? 'light' : 'dark');
  return <Ctx.Provider value={{ c: palettes[name], name, mode, setMode, toggle }}>{children}</Ctx.Provider>;
}
export const useTheme = () => useContext(Ctx);
