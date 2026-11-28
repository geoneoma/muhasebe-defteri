import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { useTheme, space, radius } from '../theme';
import { common } from '../ui';
import { fmt, periodStart, periodInfo } from '../finance';
import { categoryTotals, periodSum, noSpendStreak } from '../db';

export default function ReportsScreen({ tick }) {
  const { c } = useTheme(); const s = common(c);
  const [d, setD] = useState(null);
  useEffect(() => {
    const since = periodStart();
    setD({ cats: categoryTotals(since), exp: periodSum('expense', since), inc: periodSum('income', since),
      streak: noSpendStreak(), end: periodInfo().end });
  }, [tick]);
  if (!d) return null;
  const max = Math.max(1, ...d.cats.map((x) => x.total));
  return (
    <ScrollView style={s.root} contentContainerStyle={s.pad}>
      <Text style={s.title}>Raporlar</Text>
      <View style={s.card}>
        <Text style={s.caption}>Bu dönem (maaş gününe göre)</Text>
        <View style={[s.row, { marginTop: space.md }]}>
          <View><Text style={s.muted}>Gelir</Text><Text style={[s.amount, { color: c.income }]}>{fmt(d.inc)}</Text></View>
          <View><Text style={s.muted}>Gider</Text><Text style={[s.amount, { color: c.expense }]}>{fmt(d.exp)}</Text></View>
          <View><Text style={s.muted}>Fark</Text><Text style={s.amount}>{fmt(d.inc - d.exp)}</Text></View>
        </View>
      </View>
      <View style={s.card}>
        <Text style={s.muted}>Harcamasız gün serisi</Text>
        <Text style={[s.amount, { color: c.saving, fontSize: 32 }]}>{d.streak} gün</Text>
      </View>
      <Text style={[s.text, { marginVertical: space.md }]}>Kategoriye göre giderler</Text>
      {d.cats.length === 0 && <Text style={s.muted}>Bu dönemde gider yok.</Text>}
      {d.cats.map((x) => (
        <View key={x.category} style={s.card}>
          <View style={s.row}><Text style={s.text}>{x.category || 'Diğer'}</Text><Text style={s.amount}>{fmt(x.total)}</Text></View>
          <View style={{ height: 8, backgroundColor: c.surface2, borderRadius: radius.pill, marginTop: space.sm }}>
            <View style={{ height: 8, width: `${(x.total / max) * 100}%`, backgroundColor: c.expense, borderRadius: radius.pill }} />
          </View>
        </View>
      ))}
    </ScrollView>
  );
}
