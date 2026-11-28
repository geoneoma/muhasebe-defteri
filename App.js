import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, Animated, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import {
  useFonts, PlusJakartaSans_400Regular, PlusJakartaSans_500Medium,
  PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { ThemeProvider, useTheme, fonts } from './src/theme';
import { initDb } from './src/db';
import HomeScreen from './src/screens/HomeScreen';
import AddModal from './src/screens/AddModal';

function Splash({ onDone }) {
  const op = useState(() => new Animated.Value(1))[0];
  useEffect(() => {
    const t = setTimeout(() => Animated.timing(op, { toValue: 0, duration: 600, useNativeDriver: true }).start(onDone), 1400);
    return () => clearTimeout(t);
  }, []);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#0F1626', alignItems: 'center', justifyContent: 'center', opacity: op }]}>
      <Icon name="notebook-outline" size={72} color="#E6B94A" />
      <Text style={{ color: '#ECEFF7', fontFamily: fonts.extra, fontSize: 26, marginTop: 16 }}>Muhasebe Defteri</Text>
      <Text style={{ color: '#2ECC8F', fontFamily: fonts.regular, fontSize: 14, marginTop: 6 }}>Ortak defterimiz güncel.</Text>
    </Animated.View>
  );
}

function Shell() {
  const { c, name } = useTheme();
  const insets = useSafeAreaInsets();
  const [splash, setSplash] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [tick, setTick] = useState(0);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
      <StatusBar style={name === 'dark' ? 'light' : 'dark'} />
      <HomeScreen tick={tick} onAdd={() => setAddOpen(true)} />
      <AddModal visible={addOpen} onClose={() => setAddOpen(false)} onSaved={() => setTick((t) => t + 1)} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', backgroundColor: c.surface, paddingBottom: insets.bottom + 8, paddingTop: 8 }}>
        <Icon name="home" size={26} color={c.text} />
        <Icon name="chart-line" size={26} color={c.muted} />
        <Pressable onPress={() => setAddOpen(true)} style={{ marginTop: -28, width: 62, height: 62, borderRadius: 31, backgroundColor: c.income, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="plus" size={32} color="#0F1626" />
        </Pressable>
        <Icon name="wallet" size={26} color={c.muted} />
        <Icon name="cog" size={26} color={c.muted} />
      </View>
      {splash && <Splash onDone={() => setSplash(false)} />}
    </View>
  );
}

export default function App() {
  const [loaded] = useFonts({ PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold });
  const [ready, setReady] = useState(false);
  useEffect(() => { initDb(); setReady(true); }, []);
  if (!loaded || !ready) return null;
  return <SafeAreaProvider><ThemeProvider><Shell /></ThemeProvider></SafeAreaProvider>;
}
