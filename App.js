import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, Animated, ScrollView, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from './src/Icon';
import { ThemeProvider, useTheme, fonts } from './src/theme';
import { initDb } from './src/db';
import HomeScreen from './src/screens/HomeScreen';
import AddModal from './src/screens/AddModal';
import ReportsScreen from './src/screens/ReportsScreen';
import WalletsScreen from './src/screens/WalletsScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import SimModal from './src/screens/SimModal';
import ReceiptModal from './src/screens/ReceiptModal';
import * as Notifications from 'expo-notifications';
import { setupNotifications, rescheduleAll } from './src/notify';
import { addTx, templateById, getSetting, setSetting } from './src/db';
import { playExpense } from './src/sounds';

SplashScreen.preventAutoHideAsync().catch(() => {});

// Çalışırken oluşan hatayı donmak yerine ekranda gösterir.
class ErrorBoundary extends React.Component {
  state = { err: null };
  static getDerivedStateFromError(err) { return { err }; }
  render() {
    if (!this.state.err) return this.props.children;
    return <ErrorView text={String(this.state.err?.stack || this.state.err)} />;
  }
}
function ErrorView({ text }) {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#0F1626' }} contentContainerStyle={{ padding: 24, paddingTop: 64 }}>
      <Text style={{ color: '#FF6B5E', fontSize: 18, fontWeight: '700' }}>Bir hata oluştu</Text>
      <Text style={{ color: '#ECEFF7', marginTop: 12 }} selectable>{text}</Text>
    </ScrollView>
  );
}

function Splash({ onDone }) {
  const op = useState(() => new Animated.Value(1))[0];
  useEffect(() => {
    const t = setTimeout(() => Animated.timing(op, { toValue: 0, duration: 600, useNativeDriver: true }).start(onDone), 1400);
    return () => clearTimeout(t);
  }, []);
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#0F1626', alignItems: 'center', justifyContent: 'center', opacity: op }]}>
      <Icon name="notebook-outline" size={72} color="#E6B94A" />
      <Text style={{ color: '#ECEFF7', fontFamily: fonts.extra, fontSize: 26, marginTop: 16 }}>Muhasebe Defteri</Text>
      <Text style={{ color: '#2ECC8F', fontFamily: fonts.regular, fontSize: 14, marginTop: 6 }}>Ortak defterimiz güncel.</Text>
    </Animated.View>
  );
}

function Shell({ onReset }) {
  const { c, name } = useTheme();
  const insets = useSafeAreaInsets();
  const [splash, setSplash] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [preset, setPreset] = useState(null);
  const [tab, setTab] = useState('home');
  const [tick, setTick] = useState(0);
  const [simOpen, setSimOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const refresh = () => { setTick((t) => t + 1); rescheduleAll().catch(() => {}); };
  useEffect(() => {
    setupNotifications().then(rescheduleAll).catch(() => {});
    const handle = (r) => {
      try {
        if (!r) return;
        const key = `${r.notification.request.identifier}:${r.notification.date}:${r.actionIdentifier}`;
        if (getSetting('last_resp', '') === key) return;
        setSetting('last_resp', key);
        const tid = r.notification.request.content.data?.templateId;
        if (r.actionIdentifier === 'yes' && tid) {
          const t = templateById(tid);
          if (t) { addTx({ kind: 'expense', amount: t.amount, wallet_id: t.wallet_id, category: t.category }); playExpense(); setTick((x) => x + 1); }
        }
      } catch (e) {}
    };
    Notifications.getLastNotificationResponseAsync().then(handle).catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener(handle);
    return () => sub.remove();
  }, []);
  const openAdd = (p) => { setPreset(p || null); setAddOpen(true); };
  const tabBtn = (id, icon) => (
    <Pressable key={id} onPress={() => setTab(id)} style={{ padding: 10 }}>
      <Icon name={icon} size={26} color={tab === id ? c.text : c.muted} />
    </Pressable>
  );
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
      <StatusBar style={name === 'dark' ? 'light' : 'dark'} />
      {tab === 'home' && <HomeScreen tick={tick} onAdd={openAdd} onSim={() => setSimOpen(true)} onScan={() => setScanOpen(true)} onChanged={refresh} />}
      {tab === 'reports' && <ReportsScreen tick={tick} />}
      {tab === 'wallets' && <WalletsScreen tick={tick} onAdd={openAdd} onChange={refresh} />}
      {tab === 'settings' && <SettingsScreen onChange={refresh} onReset={onReset} />}
      <ReceiptModal visible={scanOpen} onClose={() => setScanOpen(false)} onSaved={refresh} />
      <SimModal visible={simOpen} onClose={() => setSimOpen(false)} />
      <AddModal visible={addOpen} preset={preset} onClose={() => setAddOpen(false)} onSaved={refresh} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', backgroundColor: c.surface, paddingBottom: insets.bottom + 8, paddingTop: 8 }}>
        {tabBtn('home', 'home')}
        {tabBtn('reports', 'chart-line')}
        <Pressable onPress={() => openAdd(null)} style={{ marginTop: -28, width: 62, height: 62, borderRadius: 31, backgroundColor: c.income, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="plus" size={32} color="#0F1626" />
        </Pressable>
        {tabBtn('wallets', 'wallet')}
        {tabBtn('settings', 'cog')}
      </View>
      {splash && <Splash onDone={() => setSplash(false)} />}
    </View>
  );
}

export default function App() {
  const [dbState, setDbState] = useState({ ready: false, error: null });
  const [epoch, setEpoch] = useState(0);
  useEffect(() => {
    try { initDb(); setDbState({ ready: true, error: null }); }
    catch (e) { setDbState({ ready: false, error: String(e?.stack || e) }); }
  }, []);
  const fontsOk = true; // fontlar APK içine gömülü
  useEffect(() => {
    if ((fontsOk && dbState.ready) || dbState.error) SplashScreen.hideAsync().catch(() => {});
  }, [fontsOk, dbState]);
  if (dbState.error) return <ErrorView text={'Veritabanı hatası:\n' + dbState.error} />;
  if (!fontsOk || !dbState.ready) return null;
  return (
    <ErrorBoundary>
      <SafeAreaProvider><ThemeProvider><Shell key={epoch} onReset={() => setEpoch((e) => e + 1)} /></ThemeProvider></SafeAreaProvider>
    </ErrorBoundary>
  );
}
