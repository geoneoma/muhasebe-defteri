import React, { useState } from 'react';
import {
  Animated,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { FONTS, RADII, SPACING, TABULAR_STYLE } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { useFinance } from '../context/FinanceContext';
import CardsPanel from '../components/CardsPanel';
import LoansPanel from '../components/LoansPanel';
import SubsPanel from '../components/SubsPanel';

export default function PlanScreen({ onOpenSim }) {
  const { theme, animatedColors } = useTheme();
  const c = theme.colors;
  const {
    creditCards,
    loans,
    subscriptions,
    refreshing,
    refreshData,
  } = useFinance();

  const [subTab, setSubTab] = useState('cards');

  const tabs = [
    { key: 'cards', label: 'Kartlar', count: creditCards.length },
    { key: 'loans', label: 'Krediler', count: loans.length },
    {
      key: 'subs',
      label: 'Abonelik',
      count: subscriptions.filter((s) => s.is_active).length,
    },
  ];

  return (
    <Animated.View style={[styles.screen, { backgroundColor: animatedColors.bg }]}>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refreshData}
            tintColor={c.primary}
            colors={[c.primary]}
          />
        }
      >
      <View style={styles.header}>
        <View>
          <Text style={[styles.title, { color: c.textPrimary }]}>
            Ödeme Planı & Borçlar
          </Text>
          <Text style={[styles.subtitle, { color: c.textSecondary }]}>
            Kart taksitleri, krediler ve düzenli abonelikler
          </Text>
        </View>

        <Pressable
          onPress={onOpenSim}
          style={[
            styles.simPill,
            { backgroundColor: c.savingsSoft, borderColor: c.savings },
          ]}
        >
          <MaterialCommunityIcons
            name="calculator-variant-outline"
            size={15}
            color={c.savings}
          />
          <Text style={[styles.simPillText, { color: c.savings }]}>
            Alabilir miyim?
          </Text>
        </Pressable>
      </View>

      {/* Segmented Switcher */}
      <Animated.View
        style={[
          styles.segmentWrap,
          {
            backgroundColor: animatedColors.surface,
            borderColor: animatedColors.border,
          },
        ]}
      >
        {tabs.map((tab) => {
          const active = subTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setSubTab(tab.key)}
              style={[
                styles.segmentBtn,
                active && { backgroundColor: c.surfaceElevated },
              ]}
            >
              <Text
                style={[
                  styles.segmentLabel,
                  { color: active ? c.textPrimary : c.textSecondary },
                ]}
              >
                {tab.label}
              </Text>
              <View
                style={[
                  styles.countBadge,
                  {
                    backgroundColor: active ? c.incomeSoft : c.surfaceSoft,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.countText,
                    { color: active ? c.income : c.textMuted },
                    TABULAR_STYLE,
                  ]}
                >
                  {tab.count}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </Animated.View>

      {subTab === 'cards' ? <CardsPanel /> : null}
      {subTab === 'loans' ? <LoansPanel /> : null}
      {subTab === 'subs' ? <SubsPanel /> : null}
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: 112,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.lg,
    gap: SPACING.sm,
  },
  title: {
    fontFamily: FONTS.extraBold,
    fontSize: 20,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    marginTop: 2,
  },
  simPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
    gap: 5,
  },
  simPillText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
  },
  segmentWrap: {
    flexDirection: 'row',
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 4,
    marginBottom: SPACING.lg,
  },
  segmentBtn: {
    flex: 1,
    height: 40,
    borderRadius: RADII.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  segmentLabel: {
    fontFamily: FONTS.bold,
    fontSize: 13,
  },
  countBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: RADII.pill,
  },
  countText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
  },
});
