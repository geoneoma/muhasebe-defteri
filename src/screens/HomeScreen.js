import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, Alert, StyleSheet } from 'react-native';
import Icon from '../Icon';
import { useTheme, fonts, space, radius, size, num } from '../theme';
import { balances, netWorth, safeToSpend, fmt, fmtDate, mealDaily, cardsSummary, liabilities, receivables, loanInfo, walletLabel } from '../finance';
import { recent, templates, deleteTx, getSetting, setSetting, loansList, cardsList } from '../db';
import PayModal from './PayModal';
import { visibleIds } from '../layout';

const COLOR = { bank: 'text', cash: 'income', meal: 'meal', saving: 'saving' };
const ICON = { bank: 'bank', cash: 'cash', meal: 'food', saving: 'piggy-bank' };

export default function HomeScreen({ tick = 0, onAdd, onSim, onScan, onChanged }) {
  const { c, toggle, name } = useTheme();
  const [hide, setHide] = useState(() => getSetting('hide_balances', '0') === '1');
  const [data, setData] = useState(null);
  const [payTpl, setPayTpl] = useState(null);
  const load = useCallback(() => setData({
    nw: netWorth(), debt: liabilities(), recv: receivables(), safe: safeToSpend(), bal: balances(), tx: recent(), tpl: templates(),
    meal: mealDaily(), cards: cardsSummary(), cardRows: cardsList(),
    loans: loansList().map((l) => ({ ...l, info: loanInfo(l) })).filter((l) => l.info.left > 0),
  }), []);
  useEffect(load, [tick]);
  if (!data) return null;
  const toggleHide = () => { const v = !hide; setHide(v); setSetting('hide_balances', v ? '1' : '0'); };
  const mask = (v) => (hide ? '•••••' : fmt(v));
  const s = styles(c);
  const renderTile = (id) => {
    const [kind, key] = id.split(':');
    if (kind === 'w') {
      const w = data.bal[key]; if (!w) return null;
      return (
        <View key={id} style={[s.wallet, { borderColor: c[COLOR[key]] }]}>
          <Icon name={ICON[key]} size={22} color={c[COLOR[key]]} />
          <Text style={s.muted}>{w.name}</Text>
          <Text style={s.walletAmt}>{mask(w.balance)}</Text>
          {key === 'meal' && <Text style={s.caption}>günlük ≈ {mask(data.meal)}</Text>}
        </View>
      );
    }
    if (kind === 'c') {
      const k = data.cards.find((x) => String(x.id) === key); if (!k) return null;
      return (
        <View key={id} style={[s.wide, { borderColor: c.expense }]}>
          <View style={s.row}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <Icon name="credit-card" size={22} color={c.expense} /><Text style={s.muted}>{k.name}</Text>
            </View>
            <Text style={s.walletAmt}>{mask(k.debt || 0)}</Text>
          </View>
          {k.limit_amt > 0 && (
            <View style={{ height: 6, backgroundColor: c.surface2, borderRadius: radius.pill, marginTop: space.sm }}>
              <View style={{ height: 6, width: `${Math.min(100, ((k.debt || 0) / k.limit_amt) * 100)}%`, backgroundColor: c.expense, borderRadius: radius.pill }} />
            </View>
          )}
          <Text style={[s.caption, { marginTop: space.sm }]}>
            Kullanılan{k.limit_amt > 0 ? ` / ${mask(k.limit_amt)}` : ''} · Sonraki ekstre ≈ {mask(k.est)}{k.due ? ` · son ödeme ${fmtDate(k.due)}` : ''}
          </Text>
        </View>
      );
    }
    const l = data.loans.find((x) => String(x.id) === key); if (!l) return null;
    return (
      <View key={id} style={[s.wide, { borderColor: c.muted }]}>
        <View style={s.row}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <Icon name="bank-transfer" size={22} color={c.muted} /><Text style={s.muted}>{l.name}</Text>
          </View>
          <Text style={s.walletAmt}>{l.info.left} ay kaldı</Text>
        </View>
        <Text style={[s.caption, { marginTop: space.sm }]}>Aylık {mask(l.monthly)}{l.info.next ? ` · sıradaki ${fmtDate(l.info.next)}` : ''}</Text>
      </View>
    );
  };
  const confirmDelete = (t) => Alert.alert('Bu işlem silinsin mi?',
    `${t.category || 'İşlem'} · ${fmt(Math.abs(t.amount))}\nBakiye eski haline döner.`,
    [{ text: 'Vazgeç', style: 'cancel' }, { text: 'Sil', style: 'destructive', onPress: () => { deleteTx(t.id); load(); onChanged && onChanged(); } }]);

  return (
    <ScrollView style={s.root} contentContainerStyle={{ padding: space.lg, paddingBottom: 120 }}>
      <View style={s.card}>
        <View style={s.row}>
          <Text style={s.muted}>Toplam Net Varlık</Text>
          <View style={{ flexDirection: 'row', gap: space.md }}>
            <Pressable onPress={toggleHide}><Icon name={hide ? 'eye-off' : 'eye'} size={22} color={c.muted} /></Pressable>
            <Pressable onPress={toggle}><Icon name={name === 'dark' ? 'weather-sunny' : 'weather-night'} size={22} color={c.muted} /></Pressable>
          </View>
        </View>
        <Text style={s.big}>{mask(data.nw)}</Text>
        {data.debt > 0 && <Text style={s.caption}>Borçlar düşüldü: {mask(data.debt)}</Text>}
        {data.recv > 0 && <Text style={s.caption}>Alacaklar eklendi: {mask(data.recv)}</Text>}
        <View style={s.divider} />
        <Text style={s.muted}>Günlük Harcanabilir Limit · {data.safe.daysLeft} gün kaldı</Text>
        <Text style={[s.mid, { color: c.income }]}>{mask(data.safe.perDay)}</Text>
        {data.safe.commitments > 0 && <Text style={s.caption}>Dönemdeki kart/kredi ödemeleri ({mask(data.safe.commitments)}) düşüldü</Text>}
      </View>

      {/* Kutucuklar: sıra ve görünürlük Ayarlar > Ana sayfa kutucukları'ndan */}
      <View style={s.grid}>{visibleIds().map(renderTile)}</View>

      <Text style={s.section}>Hızlı Ekle</Text>
      <View style={s.tplRow}>
        {data.tpl.map((t) => (
          <Pressable key={t.id} style={s.tpl} onPress={() => setPayTpl(t)}>
            <Icon name={t.icon || 'tag-outline'} size={22} color={c.text} /><Text style={s.tplText}>{t.label}</Text>
          </Pressable>
        ))}
        {[['receipt', 'Fiş Tara'], ['cash-refund', 'Nakit Çek'], ['text-box-plus', 'Metinle Ekle'], ['help-circle-outline', 'Alabilir miyim?']].map(([i, l]) => (
          <Pressable key={l} style={s.tpl} onPress={() => (l === 'Alabilir miyim?' ? onSim() : l === 'Fiş Tara' ? onScan() : onAdd(l === 'Nakit Çek' ? { kind: 'transfer', from: 'bank', to: 'cash' } : null))}>
            <Icon name={i} size={22} color={c.text} /><Text style={s.tplText}>{l}</Text>
          </Pressable>
        ))}
      </View>
      <PayModal tpl={payTpl} visible={!!payTpl} onClose={() => setPayTpl(null)} onDone={() => { load(); onChanged && onChanged(); }} />

      <Text style={s.section}>Son İşlemler</Text>
      {data.tx.length === 0 && <Text style={s.muted}>Henüz işlem yok.</Text>}
      {data.tx.map((t) => {
        const col = t.kind === 'income' ? c.income : t.kind === 'expense' ? c.expense : c.muted;
        const sign = { income: '+', expense: '−', adjust: '±', lend: '↗', borrow: '↙', settle_in: '+', settle_out: '−' }[t.kind] || '⇄';
        return (
          <View key={t.id} style={s.tx}>
            <Icon name={t.kind === 'transfer' ? 'swap-horizontal' : 'tag-outline'} size={22} color={c.muted} />
            <View style={{ flex: 1, marginLeft: space.md }}>
              <Text style={s.txTitle}>{t.category || (t.kind === 'transfer' ? 'Virman' : 'İşlem')}</Text>
              <Text style={s.caption}>{walletLabel(t.wallet_id, data.cardRows)}{t.to_wallet_id ? ` → ${walletLabel(t.to_wallet_id, data.cardRows)}` : ''}{t.note && t.kind !== 'transfer' ? ` · ${t.note}` : ''}</Text>
            </View>
            <Text style={[s.txAmt, { color: col }]}>{sign} {mask(Math.abs(t.amount))}</Text>
            <Pressable onPress={() => confirmDelete(t)} hitSlop={10} style={{ marginLeft: space.sm }}>
              <Icon name="delete-outline" size={22} color={c.muted} />
            </Pressable>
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
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: space.lg },
  wallet: { width: '48.5%', backgroundColor: c.surface, borderRadius: radius.md, borderWidth: 1, padding: space.md, marginBottom: space.md },
  wide: { width: '100%', backgroundColor: c.surface, borderRadius: radius.md, borderWidth: 1, padding: space.md, marginBottom: space.md },
  walletAmt: { color: c.text, fontFamily: fonts.bold, fontSize: size.title, marginTop: space.xs, ...num },
  section: { color: c.text, fontFamily: fonts.bold, fontSize: size.title, marginTop: space.xl, marginBottom: space.md },
  tplRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tpl: { backgroundColor: c.surface2, borderRadius: radius.md, paddingVertical: space.md, paddingHorizontal: space.lg, alignItems: 'center', gap: 4 },
  tplText: { color: c.text, fontFamily: fonts.medium, fontSize: size.caption },
  tx: { flexDirection: 'row', alignItems: 'center', backgroundColor: c.surface, borderRadius: radius.md, padding: space.md, marginBottom: space.sm },
  txTitle: { color: c.text, fontFamily: fonts.medium, fontSize: size.body },
  txAmt: { fontFamily: fonts.bold, fontSize: size.body, ...num },
});
