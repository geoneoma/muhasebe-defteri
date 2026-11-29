import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, Alert } from 'react-native';
import { useTheme, space, radius } from '../theme';
import { common } from '../ui';
import { fmt, fmtDate, cardsSummary } from '../finance';
import { addCard, addCardExpense, delRow } from '../db';

const n = (v) => parseFloat(String(v).replace(/\./g, '').replace(',', '.')) || 0;

export function CardsPanel({ tick, onChange, onAdd }) {
  const { c } = useTheme(); const s = common(c);
  const [list, setList] = useState([]);
  const [f, setF] = useState({ name: '', cut: '', due: '', limit: '' });
  const [buy, setBuy] = useState({});
  const load = () => setList(cardsSummary());
  useEffect(load, [tick]);
  const done = () => { load(); onChange(); };
  const get = (id) => buy[id] || { title: '', total: '', months: 1 };
  const set = (id, patch) => setBuy({ ...buy, [id]: { ...get(id), ...patch } });
  return (
    <View>
      {list.map((k) => {
        const b = get(k.id);
        return (
          <View key={k.id} style={s.card}>
            <View style={s.row}>
              <Text style={s.amount}>{k.name}</Text>
              <Pressable onPress={() => Alert.alert('Kart silinsin mi?', 'Kartın taksit kayıtları da silinir.', [
                { text: 'Vazgeç', style: 'cancel' },
                { text: 'Sil', style: 'destructive', onPress: () => { k.inst.forEach((x) => delRow('installments', x.id)); delRow('cards', k.id); done(); } }])}>
                <Text style={s.caption}>Sil</Text>
              </Pressable>
            </View>
            <Text style={s.caption}>Kesim: ayın {k.cut_day}'i · Son ödeme: ayın {k.due_day}'i</Text>
            <Text style={[s.text, { marginTop: space.sm }]}>
              Kullanılan: {fmt(k.debt || 0)}{k.limit_amt > 0 ? ` / ${fmt(k.limit_amt)}` : ''}
            </Text>
            {k.limit_amt > 0 && (
              <View style={{ height: 6, backgroundColor: c.surface2, borderRadius: radius.pill, marginVertical: space.sm }}>
                <View style={{ height: 6, width: `${Math.min(100, ((k.debt || 0) / k.limit_amt) * 100)}%`, backgroundColor: c.expense, borderRadius: radius.pill }} />
              </View>
            )}
            <Text style={s.text}>Sonraki ekstre ({fmtDate(k.stmt)}): ≈ {fmt(k.est)}</Text>
            {k.due && <Text style={s.caption}>Sıradaki son ödeme: {fmtDate(k.due)} (2 gün önce bildirim)</Text>}
            {k.inst.map((x) => (
              <Text key={x.id} style={[s.caption, { marginTop: 4 }]}>• {x.title} · {fmt(x.total)} / {x.months} taksit (aylık {fmt(x.total / x.months)})</Text>
            ))}
            <View style={[s.row, { gap: space.sm, marginTop: space.md }]}>
              <Pressable style={[s.chip, { flex: 1, alignItems: 'center' }]} onPress={() => onAdd({ kind: 'transfer', from: 'bank', to: `card:${k.id}` })}>
                <Text style={s.text}>Borç öde</Text>
              </Pressable>
              <Pressable style={[s.chip, { flex: 1, alignItems: 'center' }]} onPress={() => onAdd({ kind: 'adjust', from: `card:${k.id}` })}>
                <Text style={s.text}>Borcu düzelt</Text>
              </Pressable>
            </View>
            <Text style={[s.caption, { marginTop: space.md }]}>Karttan harcama ekle (taksitliyse ayları seç)</Text>
            <TextInput style={[s.input, { fontSize: 14, marginTop: space.sm }]} placeholder="Ne aldın?" placeholderTextColor={c.muted} value={b.title} onChangeText={(v) => set(k.id, { title: v })} />
            <View style={[s.row, { gap: space.sm, marginTop: space.sm }]}>
              <TextInput style={[s.input, { flex: 1 }]} keyboardType="decimal-pad" placeholder="Toplam ₺" placeholderTextColor={c.muted} value={b.total} onChangeText={(v) => set(k.id, { total: v })} />
              {[1, 3, 6, 12].map((m) => (
                <Pressable key={m} onPress={() => set(k.id, { months: m })} style={[s.chip, b.months === m && { backgroundColor: c.income }]}>
                  <Text style={[s.text, b.months === m && { color: '#0F1626' }]}>{m === 1 ? 'Peşin' : m}</Text>
                </Pressable>
              ))}
            </View>
            <Pressable style={[s.btn, { marginTop: space.sm }]} onPress={() => {
              if (n(b.total) <= 0) return;
              addCardExpense({ cardId: k.id, amount: n(b.total), months: b.months, category: 'Kart', note: b.title });
              set(k.id, { title: '', total: '' }); done();
            }}><Text style={s.btnText}>Harcamayı ekle</Text></Pressable>
          </View>
        );
      })}
      <View style={s.card}>
        <Text style={s.text}>Yeni kredi kartı</Text>
        <TextInput style={[s.input, { fontSize: 14, marginTop: space.sm }]} placeholder="Kart adı" placeholderTextColor={c.muted} value={f.name} onChangeText={(v) => setF({ ...f, name: v })} />
        <View style={[s.row, { gap: space.sm, marginVertical: space.sm }]}>
          <TextInput style={[s.input, { flex: 1 }]} keyboardType="number-pad" placeholder="Kesim günü" placeholderTextColor={c.muted} value={f.cut} onChangeText={(v) => setF({ ...f, cut: v })} />
          <TextInput style={[s.input, { flex: 1 }]} keyboardType="number-pad" placeholder="Son ödeme günü" placeholderTextColor={c.muted} value={f.due} onChangeText={(v) => setF({ ...f, due: v })} />
        </View>
        <TextInput style={[s.input, { marginBottom: space.sm }]} keyboardType="decimal-pad" placeholder="Limit ₺ (isteğe bağlı)" placeholderTextColor={c.muted} value={f.limit} onChangeText={(v) => setF({ ...f, limit: v })} />
        <Pressable style={s.btn} onPress={() => {
          const cut = Math.min(28, parseInt(f.cut, 10) || 0), due = Math.min(28, parseInt(f.due, 10) || 0);
          if (!f.name || !cut || !due) return;
          addCard(f.name, cut, due, n(f.limit)); setF({ name: '', cut: '', due: '', limit: '' }); done();
        }}><Text style={s.btnText}>Kartı ekle</Text></Pressable>
      </View>
    </View>
  );
}
