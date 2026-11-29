import React, { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useTheme, space } from '../theme';
import { common } from '../ui';
import { orderedIds, getLayout, saveLayout } from '../layout';
import { cardsList, loansList } from '../db';

const WN = { bank: 'Banka', cash: 'Nakit', meal: 'Yemek Kartı', saving: 'Birikim' };

export default function LayoutEditor({ onChange }) {
  const { c } = useTheme(); const s = common(c);
  const [ids, setIds] = useState(orderedIds());
  const [hidden, setHidden] = useState(getLayout().hidden);
  const cards = cardsList(), loans = loansList();
  const label = (id) => {
    const [k, key] = id.split(':');
    if (k === 'w') return WN[key];
    if (k === 'c') return `${cards.find((x) => String(x.id) === key)?.name || 'Kart'} (kredi kartı)`;
    return `${loans.find((x) => String(x.id) === key)?.name || 'Kredi'} (kredi)`;
  };
  const commit = (nextIds, nextHidden) => { saveLayout({ order: nextIds, hidden: nextHidden }); setIds(nextIds); setHidden(nextHidden); onChange && onChange(); };
  const move = (i, d) => {
    const j = i + d; if (j < 0 || j >= ids.length) return;
    const a = [...ids]; [a[i], a[j]] = [a[j], a[i]]; commit(a, hidden);
  };
  const toggle = (id) => commit(ids, hidden.includes(id) ? hidden.filter((x) => x !== id) : [...hidden, id]);
  const Btn = ({ t, onPress }) => (
    <Pressable onPress={onPress} hitSlop={6} style={[s.chip, { paddingHorizontal: 14, paddingVertical: 6 }]}><Text style={s.text}>{t}</Text></Pressable>
  );
  return (
    <View style={s.card}>
      <Text style={s.caption}>Sıra soldan sağa, yukarıdan aşağı okunur. Banka, nakit, yemek kartı ve birikim yan yana ikili dizilir; kart ve krediler tam genişlikte görünür.</Text>
      {ids.map((id, i) => (
        <View key={id} style={[s.row, { marginTop: space.md, opacity: hidden.includes(id) ? 0.45 : 1 }]}>
          <Text style={[s.text, { flex: 1 }]}>{label(id)}</Text>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Btn t="↑" onPress={() => move(i, -1)} />
            <Btn t="↓" onPress={() => move(i, 1)} />
            <Btn t={hidden.includes(id) ? 'Göster' : 'Gizle'} onPress={() => toggle(id)} />
          </View>
        </View>
      ))}
    </View>
  );
}
