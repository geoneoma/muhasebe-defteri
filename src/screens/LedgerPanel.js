import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, Alert } from 'react-native';
import { useTheme, space } from '../theme';
import { common } from '../ui';
import { fmt } from '../finance';
import { ledgerList, ledgerTotals, addLedger, removeLedger, settleLedger } from '../db';

export function LedgerPanel({ tick, onChange }) {
  const { c } = useTheme(); const s = common(c);
  const [list, setList] = useState([]);
  const [tot, setTot] = useState({ receivable: 0, payable: 0 });
  const [f, setF] = useState({ person: '', amount: '', dir: 'in' });
  const load = () => { setList(ledgerList()); setTot(ledgerTotals()); };
  useEffect(load, [tick]);
  const done = () => { load(); onChange(); };
  const WL = [['bank', 'Banka'], ['cash', 'Nakit']];
  return (
    <View>
      <View style={[s.card, s.row]}>
        <View><Text style={s.muted}>Alacaklarım</Text><Text style={[s.amount, { color: c.income }]}>{fmt(tot.receivable)}</Text></View>
        <View style={{ alignItems: 'flex-end' }}><Text style={s.muted}>Borçlarım</Text><Text style={[s.amount, { color: c.expense }]}>{fmt(tot.payable)}</Text></View>
      </View>
      {list.length === 0 && <Text style={s.muted}>Açık alacak veya borç yok.</Text>}
      {list.map((e) => (
        <View key={e.id} style={s.card}>
          <View style={s.row}>
            <View>
              <Text style={s.text}>{e.person}</Text>
              <Text style={s.caption}>{e.dir === 'in' ? 'sana borçlu' : 'ona borçlusun'} · {new Date(e.ts).toLocaleDateString('tr-TR')}{e.note ? ` · ${e.note}` : ''}</Text>
            </View>
            <Text style={[s.amount, { color: e.dir === 'in' ? c.income : c.expense }]}>{fmt(e.amount)}</Text>
          </View>
          <Text style={[s.caption, { marginTop: space.md }]}>{e.dir === 'in' ? 'Tahsil edildi: hangi cüzdana geldi?' : 'Ödedim: hangi cüzdandan çıktı?'}</Text>
          <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
            {WL.map(([id, l]) => (
              <Pressable key={id} style={[s.chip, { flex: 1, alignItems: 'center' }]} onPress={() => { settleLedger(e.id, id); done(); }}>
                <Text style={s.text}>{l}</Text>
              </Pressable>
            ))}
            <Pressable style={[s.chip, { alignItems: 'center' }]} onPress={() => Alert.alert('Kayıt silinsin mi?', 'Para hareketi yapılmaz, sadece defterden kalkar.', [
              { text: 'Vazgeç', style: 'cancel' }, { text: 'Sil', style: 'destructive', onPress: () => { removeLedger(e.id); done(); } }])}>
              <Text style={[s.text, { color: c.expense }]}>Sil</Text>
            </Pressable>
          </View>
        </View>
      ))}
      <View style={s.card}>
        <Text style={s.text}>Elle kayıt ekle</Text>
        <Text style={[s.caption, { marginTop: 4 }]}>Cüzdan bakiyelerine dokunmaz, sadece deftere yazar.</Text>
        <TextInput style={[s.input, { fontSize: 14, marginTop: space.sm }]} placeholder="Kişi" placeholderTextColor={c.muted} value={f.person} onChangeText={(v) => setF({ ...f, person: v })} />
        <TextInput style={[s.input, { marginVertical: space.sm }]} keyboardType="decimal-pad" placeholder="Tutar ₺" placeholderTextColor={c.muted} value={f.amount} onChangeText={(v) => setF({ ...f, amount: v })} />
        <View style={{ flexDirection: 'row', gap: space.sm, marginBottom: space.sm }}>
          {[['in', 'Alacağım var'], ['out', 'Borcum var']].map(([d, l]) => (
            <Pressable key={d} onPress={() => setF({ ...f, dir: d })} style={[s.chip, f.dir === d && { backgroundColor: c.income }]}>
              <Text style={[s.text, f.dir === d && { color: '#0F1626' }]}>{l}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable style={s.btn} onPress={() => {
          const a = parseFloat(String(f.amount).replace(/\./g, '').replace(',', '.')) || 0;
          if (!f.person.trim() || a <= 0) return;
          addLedger(f.person.trim(), a, f.dir); setF({ person: '', amount: '', dir: f.dir }); done();
        }}><Text style={s.btnText}>Deftere yaz</Text></Pressable>
      </View>
    </View>
  );
}
