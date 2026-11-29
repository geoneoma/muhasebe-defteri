import React, { useState } from 'react';
import { View, Text, ScrollView, TextInput, Pressable, Alert } from 'react-native';
import Icon from '../Icon';
import { useTheme, space } from '../theme';
import { common } from '../ui';
import { getSetting, setSetting, habitsList, addHabit, delRow, templates, addTemplate, updateTemplate, moveTemplate, resetAll } from '../db';
import LayoutEditor from './LayoutEditor';

const ICONS = ['coffee', 'bus', 'silverware-fork-knife', 'cart', 'taxi', 'gas-station', 'cellphone', 'movie', 'shopping', 'food', 'beer', 'pill'];
const WALLETS = [['bank', 'Banka'], ['cash', 'Nakit'], ['meal', 'Yemek kartı']];
const toNum = (v) => parseFloat(String(v).replace(/\./g, '').replace(',', '.')) || 0;

function TemplateRow({ t, onSaved }) {
  const { c } = useTheme(); const s = common(c);
  const [label, setLabel] = useState(t ? t.label : '');
  const [amount, setAmount] = useState(t ? String(t.amount).replace('.', ',') : '');
  const [wallet, setWallet] = useState(t ? t.wallet_id : 'bank');
  const [icon, setIcon] = useState(t ? t.icon || 'tag-outline' : 'coffee');
  const [ok, setOk] = useState(false);
  const save = () => {
    if (!label.trim() || toNum(amount) <= 0) return;
    if (t) updateTemplate(t.id, label.trim(), toNum(amount), wallet, icon);
    else { addTemplate(label.trim(), toNum(amount), wallet, icon); setLabel(''); setAmount(''); }
    setOk(true); setTimeout(() => setOk(false), 1200); onSaved();
  };
  return (
    <View style={s.card}>
      <View style={[s.row, { gap: space.sm }]}>
        <TextInput style={[s.input, { flex: 2, fontSize: 15 }]} value={label} onChangeText={setLabel} placeholder="Ad" placeholderTextColor={c.muted} />
        <TextInput style={[s.input, { flex: 1 }]} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="₺" placeholderTextColor={c.muted} />
      </View>
      <Text style={[s.caption, { marginTop: space.sm }]}>Varsayılan ödeme yöntemi (her seferinde yine sorulur)</Text>
      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.xs }}>
        {WALLETS.map(([id, l]) => (
          <Pressable key={id} onPress={() => setWallet(id)} style={[s.chip, wallet === id && { backgroundColor: c.income }]}>
            <Text style={[s.text, wallet === id && { color: '#0F1626' }]}>{l}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.md }}>
        {ICONS.map((i) => (
          <Pressable key={i} onPress={() => setIcon(i)} style={[s.chip, { paddingHorizontal: 10 }, icon === i && { backgroundColor: c.income }]}>
            <Icon name={i} size={20} color={icon === i ? '#0F1626' : c.text} />
          </Pressable>
        ))}
      </View>
      <View style={[s.row, { gap: space.sm, marginTop: space.md }]}>
        <Pressable style={[s.btn, { flex: 1 }]} onPress={save}><Text style={s.btnText}>{ok ? 'Kaydedildi ✓' : t ? 'Kaydet' : 'Ekle'}</Text></Pressable>
        {t && (<>
          <Pressable style={[s.chip, { justifyContent: 'center', paddingHorizontal: 14 }]} onPress={() => { moveTemplate(t.id, -1); onSaved(); }}><Text style={s.text}>↑</Text></Pressable>
          <Pressable style={[s.chip, { justifyContent: 'center', paddingHorizontal: 14 }]} onPress={() => { moveTemplate(t.id, 1); onSaved(); }}><Text style={s.text}>↓</Text></Pressable>
        </>)}
        {t && (
          <Pressable style={[s.chip, { justifyContent: 'center' }]} onPress={() => Alert.alert('Buton silinsin mi?', t.label, [
            { text: 'Vazgeç', style: 'cancel' }, { text: 'Sil', style: 'destructive', onPress: () => { delRow('templates', t.id); onSaved(); } }])}>
            <Text style={[s.text, { color: c.expense }]}>Sil</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

export default function SettingsScreen({ onChange, onReset }) {
  const { c, mode, setMode } = useTheme(); const s = common(c);
  const [salary, setSalary] = useState(getSetting('salary_day', '15'));
  const [fixed, setFixed] = useState(getSetting('fixed_total', '0'));
  const [goals, setGoals] = useState(getSetting('goals_total', '0'));
  const [saved, setSaved] = useState(false);
  const [habits, setHabits] = useState(habitsList());
  const [tid, setTid] = useState(null);
  const [time, setTime] = useState('09:30');
  const [tplTick, setTplTick] = useState(0);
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

      <Text style={[s.text, { marginTop: space.xl, marginBottom: space.sm }]}>Ana sayfa kutucukları</Text>
      <LayoutEditor onChange={onChange} />

      <Text style={[s.text, { marginTop: space.xl, marginBottom: space.sm }]}>Hızlı ekle butonları</Text>
      <Text style={[s.caption, { marginBottom: space.md }]}>Ad, tutar ve simgeyi değiştir, ↑ ↓ ile sırasını ayarla; yeni buton ekle veya sil.</Text>
      {tpls.map((t) => <TemplateRow key={`${t.id}-${tplTick}`} t={t} onSaved={() => { setTplTick((x) => x + 1); onChange(); }} />)}
      <Text style={[s.caption, { marginBottom: space.sm }]}>Yeni buton</Text>
      <TemplateRow key={`new-${tplTick}`} t={null} onSaved={() => { setTplTick((x) => x + 1); onChange(); }} />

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

      <Text style={[s.text, { marginTop: space.xl, marginBottom: space.sm, color: c.expense }]}>Tehlikeli bölge</Text>
      <Pressable style={[s.card, { borderWidth: 1, borderColor: c.expense, alignItems: 'center' }]} onPress={() => Alert.alert(
        'Emin misin?',
        'Tüm işlemler, cüzdanlar, birikimler, kartlar, krediler, abonelikler ve ayarlar kalıcı olarak silinir. Bu işlem geri alınamaz.',
        [{ text: 'Vazgeç', style: 'cancel' },
          { text: 'Evet, her şeyi sıfırla', style: 'destructive', onPress: () => { resetAll(); setMode('system'); onReset(); } }])}>
        <Text style={[s.text, { color: c.expense }]}>Her şeyi sıfırla</Text>
      </Pressable>
    </ScrollView>
  );
}
