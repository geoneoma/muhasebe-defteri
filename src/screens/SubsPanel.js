import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable } from 'react-native';
import { useTheme, space } from '../theme';
import { common } from '../ui';
import { fmt } from '../finance';
import { subsList, addSub, delRow } from '../db';

export function SubsPanel({ tick, onChange }) {
  const { c } = useTheme(); const s = common(c);
  const [list, setList] = useState([]);
  const [f, setF] = useState({ name: '', amount: '', day: '' });
  const load = () => setList(subsList());
  useEffect(load, [tick]);
  const total = list.reduce((t, x) => t + x.amount, 0);
  return (
    <View>
      <View style={s.card}><Text style={s.muted}>Aylık abonelik toplamı</Text><Text style={s.amount}>{fmt(total)}</Text></View>
      {list.map((x) => (
        <View key={x.id} style={[s.card, s.row]}>
          <View><Text style={s.text}>{x.name}</Text><Text style={s.caption}>Her ayın {x.day}'i · 1 gün önce bildirim</Text></View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={s.amount}>{fmt(x.amount)}</Text>
            <Pressable onPress={() => { delRow('subscriptions', x.id); load(); onChange(); }}><Text style={s.caption}>Sil</Text></Pressable>
          </View>
        </View>
      ))}
      <View style={s.card}>
        <TextInput style={[s.input, { fontSize: 14 }]} placeholder="Abonelik adı (örn. Netflix)" placeholderTextColor={c.muted} value={f.name} onChangeText={(v) => setF({ ...f, name: v })} />
        <View style={[s.row, { gap: space.sm, marginVertical: space.sm }]}>
          <TextInput style={[s.input, { flex: 1 }]} keyboardType="decimal-pad" placeholder="Tutar ₺" placeholderTextColor={c.muted} value={f.amount} onChangeText={(v) => setF({ ...f, amount: v })} />
          <TextInput style={[s.input, { flex: 1 }]} keyboardType="number-pad" placeholder="Ayın günü" placeholderTextColor={c.muted} value={f.day} onChangeText={(v) => setF({ ...f, day: v })} />
        </View>
        <Pressable style={s.btn} onPress={() => {
          const amt = parseFloat(String(f.amount).replace(',', '.')) || 0, day = Math.min(28, parseInt(f.day, 10) || 0);
          if (!f.name || !amt || !day) return;
          addSub(f.name, amt, day); setF({ name: '', amount: '', day: '' }); load(); onChange();
        }}><Text style={s.btnText}>Abonelik ekle</Text></Pressable>
      </View>
    </View>
  );
}
