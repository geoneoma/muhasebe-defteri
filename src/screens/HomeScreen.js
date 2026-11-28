import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import Icon from '../Icon';
import { useTheme, fonts, space, radius, size, num } from '../theme';
import { balances, netWorth, safeToSpend, fmt, mealDaily } from '../finance';
import { playExpense } from '../sounds';
import { recent, templates, addTx } from '../db';

const WALLET_COLOR = { bank: 'text', cash: 'income', meal: 'meal', saving: 'saving' };
const WALLET_ICON = { bank: 'bank', cash: 'cash', meal: 'food', saving: 'piggy-bank' };

export default function HomeScreen({ tick = 0, onAdd, onSim }) {
  const { c, toggle, name } = useTheme();
  const [hide, setHide] = useState(false);
  const [data, setData] = useState(null);
  const load = useCallback(() => setData({
    nw: netWorth(), safe: safeToSpend(), bal: balances(), tx: recent(), tpl: templates(), meal: mealDaily(),
  }), []);
  useEffect(load, [tick]);
  if (!data) return null;
  const mask = (v) => (hide ? '•••••' : fmt(v));
  const s = styles(c);

  return (
    <ScrollView style={s.root} contentContainerStyle={{ padding: space.lg, paddingBottom: 120 }}>
      {/* 1) Net varlık + günlük limit */}
      <View style={s.card}>
        <View style={s.row}>
          <Text style={s.muted}>Toplam Net Varlık</Text>
          <View style={{ flexDirection: 'row', gap: space.md }}>
            <Pressable onPress={() => setHide(!hide)}><Icon name={hide ? 'eye-off' : 'eye'} size={22} color={c.muted} /></Pressable>
            <Pressable onPress={toggle}><Icon name={name === 'dark' ? 'weather-sunny' : 'weather-night'} size={22} color={c.muted} /></Pressable>
          </View>
        </View>
        <Text style={s.big}>{mask(data.nw)}</Text>
        <View style={s.divider} />
        <Text style={s.muted}>Günlük Harcanabilir Limit · {data.safe.daysLeft} gün kaldı</Text>
        <Text style={[s.mid, { color: c.income }]}>{mask(data.safe.perDay)}</Text>
      </View>

      {/* 2) Cüzdan kartları */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: space.lg }}>
        {Object.values(data.bal).map((w) => (
          <View key={w.id} style={[s.wallet, { borderColor: c[WALLET_COLOR[w.id]] }]}>
            <Icon name={WALLET_ICON[w.id]} size={22} color={c[WALLET_COLOR[w.id]]} />
            <Text style={s.muted}>{w.name}</Text>
            <Text style={s.walletAmt}>{mask(w.balance)}</Text>
            {w.id === 'meal' && <Text style={s.caption}>günlük ≈ {mask(data.meal)}</Text>}
          </View>
        ))}
      </ScrollView>

      {/* 3) Hızlı şablonlar */}
      <Text style={s.section}>Hızlı Ekle</Text>
      <View style={s.tplRow}>
        {data.tpl.map((t) => (
          <Pressable key={t.id} style={s.tpl}
            onPress={() => { addTx({ kind: 'expense', amount: t.amount, wallet_id: t.wallet_id, category: t.category }); playExpense(); load(); }}>
            <Icon name={t.icon} size={22} color={c.text} /><Text style={s.tplText}>{t.label}</Text>
          </Pressable>
        ))}
        {[['receipt', 'Fiş Tara'], ['cash-refund', 'Nakit Çek'], ['text-box-plus', 'Metinle Ekle'], ['help-circle-outline', 'Alabilir miyim?']].map(([i, l]) => (
          <Pressable key={l} style={s.tpl} onPress={() => (l === 'Alabilir miyim?' ? onSim() : onAdd(l === 'Nakit Çek' ? { kind: 'transfer', from: 'bank', to: 'cash' } : null))}><Icon name={i} size={22} color={c.text} /><Text style={s.tplText}>{l}</Text></Pressable>
        ))}
      </View>

      {/* 4) Son işlemler */}
      <Text style={s.section}>Son İşlemler</Text>
      {data.tx.length === 0 && <Text style={s.muted}>Henüz işlem yok.</Text>}
      {data.tx.map((t) => {
        const col = t.kind === 'income' ? c.income : t.kind === 'expense' ? c.expense : c.muted;
        const sign = t.kind === 'income' ? '+' : t.kind === 'expense' ? '−' : t.kind === 'adjust' ? '±' : '⇄';
        return (
          <View key={t.id} style={s.tx}>
            <Icon name={t.kind === 'transfer' ? 'swap-horizontal' : 'tag-outline'} size={22} color={c.muted} />
            <View style={{ flex: 1, marginLeft: space.md }}>
              <Text style={s.txTitle}>{t.category || (t.kind === 'transfer' ? 'Virman' : 'İşlem')}</Text>
              <Text style={s.caption}>{t.wallet_id}{t.to_wallet_id ? ` → ${t.to_wallet_id}` : ''}</Text>
            </View>
            <Text style={[s.txAmt, { color: col }]}>{sign} {mask(t.amount)}</Text>
            <View style={s.badge}><Text style={s.badgeText}>{t.by_who}</Text></View>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = (c) => StyleSheet.create({
  root: { flex: 1, backgroundColor: c.bg },
  card: { backgroundColor: c.surface, borderRadius: radius.lg, padding: space.lg },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  muted: { color: c.muted, fontFamily: fonts.medium, fontSize: size.body },
  caption: { color: c.muted, fontFamily: fonts.regular, fontSize: size.caption },
  big: { color: c.text, fontFamily: fonts.extra, fontSize: size.big, marginTop: space.xs, ...num },
  mid: { fontFamily: fonts.bold, fontSize: 24, marginTop: space.xs, ...num },
  divider: { height: 1, backgroundColor: c.border, marginVertical: space.md },
  wallet: { width: 150, backgroundColor: c.surface, borderRadius: radius.md, borderWidth: 1, padding: space.md, marginRight: space.md },
  walletAmt: { color: c.text, fontFamily: fonts.bold, fontSize: size.title, marginTop: space.xs, ...num },
  section: { color: c.text, fontFamily: fonts.bold, fontSize: size.title, marginTop: space.xl, marginBottom: space.md },
  tplRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tpl: { backgroundColor: c.surface2, borderRadius: radius.md, paddingVertical: space.md, paddingHorizontal: space.lg, alignItems: 'center', gap: 4 },
  tplText: { color: c.text, fontFamily: fonts.medium, fontSize: size.caption },
  tx: { flexDirection: 'row', alignItems: 'center', backgroundColor: c.surface, borderRadius: radius.md, padding: space.md, marginBottom: space.sm },
  txTitle: { color: c.text, fontFamily: fonts.medium, fontSize: size.body },
  txAmt: { fontFamily: fonts.bold, fontSize: size.body, ...num },
  badge: { width: 24, height: 24, borderRadius: 12, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center', marginLeft: space.sm },
  badgeText: { color: c.text, fontFamily: fonts.bold, fontSize: 11 },
});
