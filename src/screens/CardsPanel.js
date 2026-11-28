import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable } from 'react-native';
import { useTheme, space } from '../theme';
import { common } from '../ui';
import { fmt, fmtDate, nextStatement, statementEstimate, upcomingDues } from '../finance';
import { cardsList, addCard, installmentsOf, addInstallment, delRow } from '../db';

const n = (v) => parseFloat(String(v).replace(/\./g, '').replace(',', '.')) || 0;

export function CardsPanel({ tick, onChange }) {
  const { c } = useTheme(); const s = common(c);
  const [list, setList] = useState([]);
  const [f, setF] = useState({ name: '', cut: '', due: '' });
  const [inst, setInst] = useState({});
  const load = () => setList(cardsList().map((k) => ({ ...k, inst: installmentsOf(k.id) })));
  useEffect(load, [tick]);
  const done = () => { load(); onChange(); };
  const get = (id) => inst[id] || { title: '', total: '', months: 3 };
  const set = (id, patch) => setInst({ ...inst, [id]: { ...get(id), ...patch } });
  return (
    <View>
      {list.map((k) => {
        const due = upcomingDues(k, 1)[0];
        const i = get(k.id);
        return (
          <View key={k.id} style={s.card}>
            <View style={s.row}>
              <Text style={s.amount}>{k.name}</Text>
              <Pressable onPress={() => { delRow('installments', null); list.length; k.inst.forEach((x) => delRow('installments', x.id)); delRow('cards', k.id); done(); }}>
                <Text style={s.caption}>Sil</Text>
              </Pressable>
            </View>
            <Text style={s.caption}>Kesim: ayın {k.cut_day}'i · Son ödeme: ayın {k.due_day}'i</Text>
            <Text style={[s.text, { marginTop: space.sm }]}>Sonraki ekstre ({fmtDate(nextStatement(k))}): ≈ {fmt(statementEstimate(k, k.inst))}</Text>
            {due && <Text style={s.caption}>Sıradaki son ödeme: {fmtDate(due.due)} (2 gün önce bildirim)</Text>}
            {k.inst.map((x) => (
              <View key={x.id} style={[s.row, { marginTop: space.sm }]}>
                <Text style={s.caption}>{x.title} · {fmt(x.total)} / {x.months} taksit</Text>
                <Pressable onPress={() => { delRow('installments', x.id); done(); }}><Text style={s.caption}>×</Text></Pressable>
              </View>
            ))}
            <View style={{ marginTop: space.md, gap: space.sm }}>
              <TextInput style={[s.input, { fontSize: 14 }]} placeholder="Harcama adı" placeholderTextColor={c.muted} value={i.title} onChangeText={(v) => set(k.id, { title: v })} />
              <View style={[s.row, { gap: space.sm }]}>
                <TextInput style={[s.input, { flex: 1 }]} keyboardType="decimal-pad" placeholder="Toplam ₺" placeholderTextColor={c.muted} value={i.total} onChangeText={(v) => set(k.id, { total: v })} />
                {[1, 3, 6, 12].map((m) => (
                  <Pressable key={m} onPress={() => set(k.id, { months: m })} style={[s.chip, i.months === m && { backgroundColor: c.income }]}>
                    <Text style={[s.text, i.months === m && { color: '#0F1626' }]}>{m}</Text>
                  </Pressable>
                ))}
              </View>
              <Pressable style={s.btn} onPress={() => { if (n(i.total) <= 0) return; addInstallment(k.id, i.title || 'Harcama', n(i.total), i.months); set(k.id, { title: '', total: '' }); done(); }}>
                <Text style={s.btnText}>Kart harcaması / taksit ekle</Text>
              </Pressable>
            </View>
          </View>
        );
      })}
      <View style={s.card}>
        <Text style={s.text}>Yeni kart</Text>
        <TextInput style={[s.input, { fontSize: 14, marginTop: space.sm }]} placeholder="Kart adı" placeholderTextColor={c.muted} value={f.name} onChangeText={(v) => setF({ ...f, name: v })} />
        <View style={[s.row, { gap: space.sm, marginVertical: space.sm }]}>
          <TextInput style={[s.input, { flex: 1 }]} keyboardType="number-pad" placeholder="Kesim günü" placeholderTextColor={c.muted} value={f.cut} onChangeText={(v) => setF({ ...f, cut: v })} />
          <TextInput style={[s.input, { flex: 1 }]} keyboardType="number-pad" placeholder="Son ödeme günü" placeholderTextColor={c.muted} value={f.due} onChangeText={(v) => setF({ ...f, due: v })} />
        </View>
        <Pressable style={s.btn} onPress={() => {
          const cut = Math.min(28, parseInt(f.cut, 10) || 0), due = Math.min(28, parseInt(f.due, 10) || 0);
          if (!f.name || !cut || !due) return;
          addCard(f.name, cut, due); setF({ name: '', cut: '', due: '' }); done();
        }}><Text style={s.btnText}>Kartı ekle</Text></Pressable>
      </View>
    </View>
  );
}

export { n as toNum };
