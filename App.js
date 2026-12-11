import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  BackHandler,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { getDatabase } from './src/db/database';
import { getSetting } from './src/db/financeRepository';
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';
import { FinanceProvider, useFinance } from './src/context/FinanceContext';
import { FONTS, RADII, SPACING } from './src/theme';
import { initAudio } from './src/utils/sound';
import {
  configureNotificationHandler,
  ensureNotificationSetup,
  subscribeNotificationResponses,
  syncScheduledNotifications,
} from './src/notify';
import SplashOverlay from './src/components/SplashOverlay';
import QuickPayModal from './src/components/QuickPayModal';
import ScalePressable from './src/components/ScalePressable';
import ActionMenuOverlay from './src/components/ActionMenuOverlay';
import TransactionFeedbackToast from './src/components/TransactionFeedbackToast';
import HomeScreen from './src/screens/HomeScreen';
import WalletsScreen from './src/screens/WalletsScreen';
import PlanScreen from './src/screens/PlanScreen';
import ReportsScreen from './src/screens/ReportsScreen';
import AddModal from './src/screens/AddModal';
import SimModal from './src/screens/SimModal';
import SettingsScreen from './src/screens/SettingsScreen';

SplashScreen.preventAutoHideAsync().catch(() => {});
configureNotificationHandler();

function AppShell() {
  const { theme, animatedColors } = useTheme();
  const c = theme.colors;
  const {
    creditCards,
    cardInstallments,
    loans,
    subscriptions,
    notifyPrefs,
    setScheduledNotifyCount,
  } = useFinance();

  const [activeTab, setActiveTab] = useState('home');
  const [actionMenuOpen, setActionMenuOpen] = useState(false);
  const [addModalState, setAddModalState] = useState({
    visible: false,
    type: 'expense',
    walletId: null,
    draft: null,
  });
  const [simVisible, setSimVisible] = useState(false);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [quickPayButton, setQuickPayButton] = useState(null);
  const fabRotate = useRef(new Animated.Value(0)).current;
  const hasOpenOverlayRef = useRef(false);
  hasOpenOverlayRef.current =
    settingsVisible || simVisible || Boolean(quickPayButton) || actionMenuOpen;

  useEffect(() => {
    const anim = Animated.timing(fabRotate, {
      toValue: actionMenuOpen ? 1 : 0,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [actionMenuOpen, fabRotate]);

  const fabSpin = fabRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '45deg'],
  });

  const handleSelectTab = useCallback((tab) => {
    setActionMenuOpen(false);
    setActiveTab(tab);
  }, []);

  const handleSelectActionMenu = useCallback(
    (type) => {
      setActionMenuOpen(false);
      openAddModal(type);
    },
    [openAddModal]
  );

  const openAddModal = useCallback(
    (type = 'expense', walletId = null, draft = null) => {
      setAddModalState({
        visible: true,
        type,
        walletId,
        draft,
      });
    },
    []
  );

  const closeAddModal = useCallback(() => {
    setAddModalState((prev) => ({
      ...prev,
      visible: false,
      draft: null,
    }));
  }, []);

  // Sync scheduled local notifications whenever obligations or preferences change
  useEffect(() => {
    let active = true;
    (async () => {
      const result = await syncScheduledNotifications({
        creditCards,
        cardInstallments,
        loans,
        subscriptions,
        prefs: notifyPrefs,
      });
      if (active) {
        setScheduledNotifyCount(result.scheduledCount);
      }
    })();

    return () => {
      active = false;
    };
  }, [
    creditCards,
    cardInstallments,
    loans,
    subscriptions,
    notifyPrefs,
    setScheduledNotifyCount,
  ]);

  const handleHabitNo = useCallback(() => {
    const wasOverlayOpen = hasOpenOverlayRef.current;
    setActionMenuOpen(false);
    setSettingsVisible(false);
    setSimVisible(false);
    setQuickPayButton(null);
    setActiveTab('home');
    if (wasOverlayOpen) {
      setTimeout(() => {
        openAddModal('expense');
      }, 220);
    } else {
      openAddModal('expense');
    }
  }, [openAddModal]);

  // Listen for notification taps and Evet/Hayır habit action buttons
  useEffect(() => {
    return subscribeNotificationResponses({
      onHabitNo: handleHabitNo,
      onHabitPrompt: () => {
        Alert.alert(
          'Günlük Defter Kontrolü',
          "Bugünkü harcamalarını Muhasebe Defteri'ne girdin mi?",
          [
            { text: 'Evet, kaydettim', style: 'cancel' },
            { text: 'Hayır, şimdi ekle', onPress: handleHabitNo },
          ]
        );
      },
      onNavigateWallets: () => {
        setActionMenuOpen(false);
        setSettingsVisible(false);
        setSimVisible(false);
        setQuickPayButton(null);
        setActiveTab('wallets');
      },
      onNavigatePlan: () => {
        setActionMenuOpen(false);
        setSettingsVisible(false);
        setSimVisible(false);
        setQuickPayButton(null);
        setActiveTab('plan');
      },
    });
  }, [handleHabitNo]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (addModalState.visible) {
          closeAddModal();
          return true;
        }
        if (actionMenuOpen) {
          setActionMenuOpen(false);
          return true;
        }
        if (quickPayButton) {
          setQuickPayButton(null);
          return true;
        }
        if (simVisible) {
          setSimVisible(false);
          return true;
        }
        if (settingsVisible) {
          setSettingsVisible(false);
          return true;
        }
        if (activeTab !== 'home') {
          setActiveTab('home');
          return true;
        }
        return false;
      }
    );
    return () => subscription.remove();
  }, [
    activeTab,
    actionMenuOpen,
    addModalState.visible,
    quickPayButton,
    simVisible,
    settingsVisible,
    closeAddModal,
  ]);

  const renderScreen = () => {
    if (activeTab === 'wallets') {
      return <WalletsScreen onOpenAddModal={openAddModal} />;
    }
    if (activeTab === 'plan') {
      return <PlanScreen onOpenSim={() => setSimVisible(true)} />;
    }
    if (activeTab === 'reports') {
      return (
        <ReportsScreen
          onOpenSim={() => setSimVisible(true)}
          onOpenSettings={() => setSettingsVisible(true)}
        />
      );
    }
    return (
      <HomeScreen
        onOpenAddModal={openAddModal}
        onNavigateWallets={() => setActiveTab('wallets')}
        onOpenQuickPay={(btn) => setQuickPayButton(btn)}
        onOpenSim={() => setSimVisible(true)}
        onOpenSettings={() => setSettingsVisible(true)}
      />
    );
  };

  return (
    <Animated.View style={[styles.root, { backgroundColor: animatedColors.bg }]}>
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.root}>
        <StatusBar
          style={theme.statusBarStyle}
          backgroundColor={c.bg}
          animated
        />

        <View style={styles.contentArea}>
          {renderScreen()}
          <TransactionFeedbackToast />
          <ActionMenuOverlay
            visible={actionMenuOpen}
            onClose={() => setActionMenuOpen(false)}
            onSelect={handleSelectActionMenu}
          />
        </View>

        {/* Bottom Tab Bar (4 Tabs + Center FAB) */}
        <Animated.View
          style={[
            styles.tabBarContainer,
            {
              backgroundColor: animatedColors.surface,
              borderTopColor: animatedColors.border,
            },
          ]}
        >
          <SafeAreaView edges={['bottom']}>
            <View style={styles.tabBar}>
              <Pressable
                onPress={() => handleSelectTab('home')}
                style={styles.tabItem}
              >
                <MaterialCommunityIcons
                  name={
                    activeTab === 'home' ? 'book-open-variant' : 'book-outline'
                  }
                  size={21}
                  color={activeTab === 'home' ? c.primary : c.textMuted}
                />
                <Text
                  style={[
                    styles.tabLabel,
                    { color: activeTab === 'home' ? c.primary : c.textMuted },
                  ]}
                >
                  Defter
                </Text>
              </Pressable>

              <Pressable
                onPress={() => handleSelectTab('wallets')}
                style={styles.tabItem}
              >
                <MaterialCommunityIcons
                  name={activeTab === 'wallets' ? 'wallet' : 'wallet-outline'}
                  size={21}
                  color={activeTab === 'wallets' ? c.primary : c.textMuted}
                />
                <Text
                  style={[
                    styles.tabLabel,
                    {
                      color: activeTab === 'wallets' ? c.primary : c.textMuted,
                    },
                  ]}
                >
                  Cüzdan
                </Text>
              </Pressable>

              <ScalePressable
                scaleTo={0.96}
                onPress={() => setActionMenuOpen((prev) => !prev)}
                accessibilityLabel={
                  actionMenuOpen
                    ? 'Aksiyon menüsünü kapat'
                    : 'Hızlı işlem menüsünü aç'
                }
                style={[styles.fabButton, { backgroundColor: c.primary }]}
              >
                <Animated.View style={{ transform: [{ rotate: fabSpin }] }}>
                  <MaterialCommunityIcons
                    name="plus"
                    size={26}
                    color={c.textOnAccent}
                  />
                </Animated.View>
              </ScalePressable>

              <Pressable
                onPress={() => handleSelectTab('plan')}
                style={styles.tabItem}
              >
                <MaterialCommunityIcons
                  name={
                    activeTab === 'plan'
                      ? 'credit-card-clock'
                      : 'credit-card-clock-outline'
                  }
                  size={21}
                  color={activeTab === 'plan' ? c.primary : c.textMuted}
                />
                <Text
                  style={[
                    styles.tabLabel,
                    { color: activeTab === 'plan' ? c.primary : c.textMuted },
                  ]}
                >
                  Plan
                </Text>
              </Pressable>

              <Pressable
                onPress={() => handleSelectTab('reports')}
                style={styles.tabItem}
              >
                <MaterialCommunityIcons
                  name={
                    activeTab === 'reports' ? 'chart-box' : 'chart-box-outline'
                  }
                  size={21}
                  color={activeTab === 'reports' ? c.primary : c.textMuted}
                />
                <Text
                  style={[
                    styles.tabLabel,
                    {
                      color: activeTab === 'reports' ? c.primary : c.textMuted,
                    },
                  ]}
                >
                  Rapor
                </Text>
              </Pressable>
            </View>
          </SafeAreaView>
        </Animated.View>

        <AddModal
          visible={addModalState.visible}
          initialType={addModalState.type}
          initialWalletId={addModalState.walletId}
          initialDraft={addModalState.draft}
          onClose={closeAddModal}
        />

        <QuickPayModal
          visible={Boolean(quickPayButton)}
          quickButton={quickPayButton}
          onClose={() => setQuickPayButton(null)}
        />

        <SimModal visible={simVisible} onClose={() => setSimVisible(false)} />

        <SettingsScreen
          visible={settingsVisible}
          onClose={() => setSettingsVisible(false)}
        />
      </SafeAreaView>
    </Animated.View>
  );
}

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    console.log('[App] Render error caught:', error?.message || error);
  }

  render() {
    if (this.state.error) {
      const msg = String(
        this.state.error?.message || this.state.error || 'Bilinmeyen hata'
      );
      return (
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>Bir açılış hatası oluştu</Text>
          <Text style={styles.errorMessage} selectable>
            {msg}
          </Text>
          <Pressable
            onPress={() => this.setState({ error: null })}
            style={styles.errorRetryBtn}
          >
            <Text style={styles.errorRetryText}>Tekrar Dene</Text>
          </Pressable>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    'PlusJakartaSans-Regular': PlusJakartaSans_400Regular,
    'PlusJakartaSans-Medium': PlusJakartaSans_500Medium,
    'PlusJakartaSans-SemiBold': PlusJakartaSans_600SemiBold,
    'PlusJakartaSans-Bold': PlusJakartaSans_700Bold,
    'PlusJakartaSans-ExtraBold': PlusJakartaSans_800ExtraBold,
    ...MaterialCommunityIcons.font,
  });

  const [dbReady, setDbReady] = useState(false);
  const [initialThemeMode, setInitialThemeMode] = useState('dark');

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await getDatabase();
        const savedTheme = await getSetting('theme_mode', 'dark');
        if (mounted && (savedTheme === 'light' || savedTheme === 'dark')) {
          setInitialThemeMode(savedTheme);
        }
        await initAudio();
        await ensureNotificationSetup({ requestPermission: false });
      } catch (err) {
        console.log('[App] Startup init error:', err?.message || err);
      } finally {
        if (mounted) {
          setDbReady(true);
        }
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const appReady = (fontsLoaded || Boolean(fontError)) && dbReady;

  useEffect(() => {
    if (appReady) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [appReady]);

  if (!appReady) {
    return (
      <SafeAreaProvider>
        <View style={styles.bootContainer}>
          <SplashOverlay ready={false} />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <AppErrorBoundary>
      <SafeAreaProvider>
        <ThemeProvider initialMode={initialThemeMode}>
          <FinanceProvider>
            <View style={styles.bootContainer}>
              <AppShell />
              <SplashOverlay ready />
            </View>
          </FinanceProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </AppErrorBoundary>
  );
}

const styles = StyleSheet.create({
  bootContainer: {
    flex: 1,
    backgroundColor: '#0B101B',
  },
  root: {
    flex: 1,
  },
  contentArea: {
    flex: 1,
  },
  tabBarContainer: {
    borderTopWidth: 1,
  },
  tabBar: {
    height: 62,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: SPACING.sm,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabLabel: {
    fontFamily: FONTS.bold,
    fontSize: 10,
  },
  fabButton: {
    width: 50,
    height: 50,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -18,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },
  errorContainer: {
    flex: 1,
    backgroundColor: '#0B101B',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  errorTitle: {
    color: '#F4F7FB',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 10,
    textAlign: 'center',
  },
  errorMessage: {
    color: '#F45B69',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 20,
  },
  errorRetryBtn: {
    backgroundColor: '#10B981',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 999,
  },
  errorRetryText: {
    color: '#07130E',
    fontSize: 14,
    fontWeight: '700',
  },
});
