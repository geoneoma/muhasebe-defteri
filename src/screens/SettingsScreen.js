import React, { useState } from 'react';
import { View, Text, ScrollView, TextInput, Pressable } from 'react-native';
import { useTheme, space } from '../theme';
import { common } from '../ui';
import { getSetting, setSetting, habitsList, addHabit, delRow, templates } from '../db';

export default function SettingsScreen({ onChange }) {
  const { c, mode, setMode } = useTheme(); const s = common(c);
  const [salary, setSalary] = useState(getSetting('salary_day', '15'));
  const [fixed, setFixed] = useState(getSetting('fixed_total', '0'));
  const [goals, setGoals] = useState(getSetting('goals_total', '0'));
  const [saved, setSaved] = useState(false);
  const [habits, setHabits] = useState(habitsList());
  const [tid, setTid] = useState(null);
  const [time, setTime] = useState('09:30');
  const tpls = templates();
  const Field = ({ label, value, set }) => (
    <View style={{ marginBottom: space.lg }}>
      <Text style={[s.caption, { marginBottom: space.sm }]}>{label}</Text>
      <TextInput style={s.input} keyboardType="number-pad" value={value} onChangeText={set} />
    </View>
  );
  return (
    <ScrollView style={s.root} contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
      <Text style={s.title}>Ayarlar</Text>
      <View style={s.card}>
        <Field label="Maaş günü (ayın kaçı)" value={salary} set={setSalary} />
        <Field label="Dönemlik sabit giderler toplamı (₺)" value={fixed} set={setFixed} />
        <Field label="Dönemlik hedef / ayırdığın tutar (₺)" value={goals} set={setGoals} />
        <Pressable style={s.btn} onPress={() => {
          const day = Math.min(28, Math.max(1, parseInt(salary, 10) || 1));
          setSetting('salary_day', day); setSetting('fixed_total', parseFloat(fixed) || 0); setSetting('goals_total', parseFloat(goals) || 0);
          setSalary(String(day)); setSaved(true); onChange(); setTimeout(() => setSaved(false), 1500);
        }}><Text style={s.btnText}>{saved ? 'Kaydedildi ✓' : 'Kaydet'}</Text></Pressable>
      </View>
      <Text style={[s.text, { marginVertical: space.md }]}>Tema</Text>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        {[['system', 'Sistem'], ['dark', 'Karanlık'], ['light', 'Açık']].map(([m, l]) => (
          <Pressable key={m} onPress={() => setMode(m)} style={[s.chip, mode === m && { backgroundColor: c.income }]}>
            <Text style={[s.text, mode === m && { color: '#0F1626' }]}>{l}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={[s.text, { marginTop: space.xl, marginBottom: space.sm }]}>Alışkanlık bildirimleri</Text>
      <View style={s.card}>
        <Text style={s.caption}>Her gün seçtiğin saatte "aldın mı, bütçeden düşeyim mi?" diye sorar; Evet'e basınca işlem eklenir.</Text>
        {habits.map((h) => (
          <View key={h.id} style={[s.row, { marginTop: space.sm }]}>
            <Text style={s.text}>{h.label} · {String(h.hour).padStart(2, '0')}:{String(h.minute).padStart(2, '0')}</Text>
            <Pressable onPress={() => { delRow('habits', h.id); setHabits(habitsList()); onChange(); }}><Text style={s.caption}>Sil</Text></Pressable>
          </View>
        ))}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginVertical: space.md }}>
          {tpls.map((t) => (
            <Pressable key={t.id} onPress={() => setTid(t.id)} style={[s.chip, tid === t.id && { backgroundColor: c.income }]}>
              <Text style={[s.text, tid === t.id && { color: '#0F1626' }]}>{t.label}</Text>
            </Pressable>
          ))}
        </View>
        <TextInput style={s.input} value={time} onChangeText={setTime} placeholder="SS:DD" placeholderTextColor={c.muted} />
        <Pressable style={[s.btn, { marginTop: space.sm }]} onPress={() => {
          const m = time.match(/^(\d{1,2}):(\d{2})$/); if (!tid || !m) return;
          addHabit(tid, Math.min(23, +m[1]), Math.min(59, +m[2])); setHabits(habitsList()); onChange();
        }}><Text style={s.btnText}>Hatırlatıcı ekle</Text></Pressable>
      </View>
    </ScrollView>
  );
}
