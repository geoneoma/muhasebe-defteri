import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, Alert } from 'react-native';
import { useTheme, space, radius } from '../theme';
import { common } from '../ui';
import { fmt, fmtDate, fmtMonth, loanInfo } from '../finance';
import { loansList, addLoan, delRow, addTx } from '../db';

export function LoansPanel({ tick, onChange }) {
  const { c } = useTheme(); const s = common(c);
  const [list, setList] = useState([]);
  const [f, setF] = useState({ name: '', monthly: '', left: '', day: '' });
  const load = () => setList(loansList().map((l) => ({ ...l, info: loanInfo(l) })));
  useEffect(load, [tick]);
  const done = () => { load(); onChange(); };
  const total = list.reduce((t, l) => t + l.info.remainingDebt, 0);
  return (
    <View>
      <View style={s.card}><Text style={s.muted}>Kalan toplam kredi borcu (≈)</Text><Text style={s.amount}>{fmt(total)}</Text></View>
      {list.map((l) => (
        <View key={l.id} style={s.card}>
          <View style={s.row}>
            <Text style={s.amount}>{l.name}</Text>
            <Pressable onPress={() => Alert.alert('Kredi silinsin mi?', l.name, [{ text: 'Vazgeç', style: 'cancel' },
              { text: 'Sil', style: 'destructive', onPress: () => { delRow('loans', l.id); done(); } }])}>
              <Text style={s.caption}>Sil</Text>
            </Pressable>
          </View>
          <Text style={[s.text, { marginTop: space.sm }]}>{l.info.left > 0 ? `${l.info.left} ay kaldı` : 'Bitti 🎉'} · aylık {fmt(l.monthly)}</Text>
          {l.info.next && <Text style={s.caption}>Sıradaki taksit: {fmtDate(l.info.next)} · bitiş: {fmtMonth(l.info.end)}</Text>}
          <Text style={s.caption}>Kalan borç ≈ {fmt(l.info.remainingDebt)} (faiz dahil taksit tutarına göre)</Text>
          {l.info.left > 0 && (
            <Pressable style={[s.btn, { marginTop: space.md }]} onPress={() => Alert.alert('Taksiti bankadan düşeyim mi?', `${fmt(l.monthly)} Banka hesabından gider olarak düşer.`, [
              { text: 'Vazgeç', style: 'cancel' },
              { text: 'Düş', onPress: () => { addTx({ kind: 'expense', amount: l.monthly, wallet_id: 'bank', category: 'Kredi', note: l.name }); done(); } }])}>
              <Text style={s.btnText}>Bu ayın taksitini bankadan düş</Text>
            </Pressable>
          )}
        </View>
      ))}
      <View style={s.card}>
        <Text style={s.text}>Yeni banka kredisi</Text>
        <TextInput style={[s.input, { fontSize: 14, marginTop: space.sm }]} placeholder="Kredi adı (örn. İhtiyaç kredisi)" placeholderTextColor={c.muted} value={f.name} onChangeText={(v) => setF({ ...f, name: v })} />
        <View style={[s.row, { gap: space.sm, marginVertical: space.sm }]}>
          <TextInput style={[s.input, { flex: 1 }]} keyboardType="decimal-pad" placeholder="Aylık taksit ₺" placeholderTextColor={c.muted} value={f.monthly} onChangeText={(v) => setF({ ...f, monthly: v })} />
          <TextInput style={[s.input, { flex: 1 }]} keyboardType="number-pad" placeholder="Kalan ay" placeholderTextColor={c.muted} value={f.left} onChangeText={(v) => setF({ ...f, left: v })} />
        </View>
        <TextInput style={[s.input, { marginBottom: space.sm }]} keyboardType="number-pad" placeholder="Ödeme günü (ayın kaçı)" placeholderTextColor={c.muted} value={f.day} onChangeText={(v) => setF({ ...f, day: v })} />
        <Pressable style={s.btn} onPress={() => {
          const m = parseFloat(String(f.monthly).replace(/\./g, '').replace(',', '.')) || 0, left = parseInt(f.left, 10) || 0, day = Math.min(28, parseInt(f.day, 10) || 0);
          if (!f.name || !m || !left || !day) return;
          addLoan(f.name, m, left, day); setF({ name: '', monthly: '', left: '', day: '' }); done();
        }}><Text style={s.btnText}>Krediyi ekle</Text></Pressable>
      </View>
    </View>
  );
}
