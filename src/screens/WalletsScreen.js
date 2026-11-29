import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TextInput, Pressable } from 'react-native';
import { useTheme, space } from '../theme';
import { common } from '../ui';
import { balances, fmt, netWorth, liabilities } from '../finance';
import { assetsList, updateAssetValue } from '../db';
import { CardsPanel } from './CardsPanel';
import { SubsPanel } from './SubsPanel';
import { LoansPanel } from './LoansPanel';
import { LedgerPanel } from './LedgerPanel';

const ICON = { bank: 'Banka', cash: 'Nakit', meal: 'Yemek Kartı', saving: 'Birikim' };

function WalletsPanel({ tick, onAdd, onChange }) {
  const { c } = useTheme(); const s = common(c);
  const [d, setD] = useState(null);
  const [vals, setVals] = useState({});
  useEffect(() => setD({ bal: balances(), assets: assetsList(), nw: netWorth(), debt: liabilities() }), [tick]);
  if (!d) return null;
  const toNum = (v) => parseFloat(String(v).replace(/\./g, '').replace(',', '.')) || 0;
  return (
    <View>
      <View style={s.card}><Text style={s.muted}>Toplam Net Varlık</Text><Text style={[s.amount, { fontSize: 28 }]}>{fmt(d.nw)}</Text>{d.debt > 0 && <Text style={s.caption}>Borçlar düşüldü: {fmt(d.debt)}</Text>}</View>
      {['bank', 'cash', 'meal'].map((id) => (
        <View key={id} style={[s.card, s.row]}>
          <View><Text style={s.muted}>{ICON[id]}</Text><Text style={s.amount}>{fmt(d.bal[id].balance)}</Text></View>
          <Pressable style={s.chip} onPress={() => onAdd({ kind: 'adjust', from: id })}><Text style={s.text}>Bakiye düzelt</Text></Pressable>
        </View>
      ))}
      <Text style={[s.text, { marginVertical: space.md }]}>Birikim · {fmt(d.bal.saving.balance)}</Text>
      {d.assets.length === 0 && <Text style={s.muted}>Henüz birikim yok. "+" → Virman → Birikim ile bankadan aktar.</Text>}
      {d.assets.map((a) => (
        <View key={a.id} style={s.card}>
          <View style={s.row}>
            <View>
              <Text style={s.text}>{a.name} · {a.qty} {a.unit}</Text>
              <Text style={s.amount}>{fmt(a.try_value)}</Text>
            </View>
            {a.change != null && (
              <Text style={[s.amount, { color: a.change >= 0 ? c.income : c.expense, fontSize: 15 }]}>
                {a.change >= 0 ? '▲' : '▼'} %{Math.abs(a.change).toFixed(1)}
              </Text>
            )}
          </View>
          <View style={[s.row, { marginTop: space.md, gap: space.sm }]}>
            <TextInput style={[s.input, { flex: 1 }]} keyboardType="decimal-pad" placeholder="Güncel TL değeri"
              placeholderTextColor={c.muted} value={vals[a.id] || ''} onChangeText={(v) => setVals({ ...vals, [a.id]: v })} />
            <Pressable style={[s.btn, { paddingHorizontal: space.lg }]} onPress={() => {
              const v = toNum(vals[a.id]); if (v <= 0) return;
              updateAssetValue(a.id, v); setVals({ ...vals, [a.id]: '' }); onChange();
            }}><Text style={s.btnText}>Güncelle</Text></Pressable>
          </View>
        </View>
      ))}
    </View>
  );
}

export default function WalletsScreen(props) {
  const { c } = useTheme(); const s = common(c);
  const [sub, setSub] = useState('wallets');
  return (
    <ScrollView style={s.root} contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
      <Text style={s.title}>Cüzdanlar</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.lg }}>
        {[['wallets', 'Cüzdanlar'], ['cards', 'Kartlar'], ['loans', 'Krediler'], ['ledger', 'Alacak/Borç'], ['subs', 'Abonelikler']].map(([id, l]) => (
          <Pressable key={id} onPress={() => setSub(id)} style={[s.chip, sub === id && { backgroundColor: c.income }]}>
            <Text style={[s.text, sub === id && { color: '#0F1626' }]}>{l}</Text>
          </Pressable>
        ))}
      </View>
      {sub === 'wallets' && <WalletsPanel {...props} />}
      {sub === 'cards' && <CardsPanel tick={props.tick} onChange={props.onChange} onAdd={props.onAdd} />}
      {sub === 'ledger' && <LedgerPanel tick={props.tick} onChange={props.onChange} />}
      {sub === 'loans' && <LoansPanel tick={props.tick} onChange={props.onChange} />}
      {sub === 'subs' && <SubsPanel tick={props.tick} onChange={props.onChange} />}
    </ScrollView>
  );
}
