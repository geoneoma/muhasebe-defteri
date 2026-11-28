import React, { useState } from 'react';
import { Modal, View, Text, TextInput, Pressable } from 'react-native';
import { useTheme, space, radius } from '../theme';
import { common } from '../ui';
import { canIBuy, fmt, safeToSpend } from '../finance';

export default function SimModal({ visible, onClose }) {
  const { c } = useTheme(); const s = common(c);
  const [amount, setAmount] = useState('');
  const [months, setMonths] = useState(1);
  const a = parseFloat(String(amount).replace(/\./g, '').replace(',', '.')) || 0;
  const r = a > 0 ? canIBuy(a, months) : null;
  const now = safeToSpend();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#000A', justifyContent: 'flex-end' }}>
        <View style={{ backgroundColor: c.bg, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: space.lg }}>
          <Text style={s.title}>Bunu alabilir miyim?</Text>
          <TextInput style={s.input} value={amount} onChangeText={setAmount} keyboardType="decimal-pad"
            placeholder="Tutar (₺)" placeholderTextColor={c.muted} autoFocus />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginVertical: space.lg }}>
            {[1, 3, 6, 9, 12].map((m) => (
              <Pressable key={m} onPress={() => setMonths(m)} style={[s.chip, months === m && { backgroundColor: c.income }]}>
                <Text style={[s.text, months === m && { color: '#0F1626' }]}>{m === 1 ? 'Peşin' : `${m} taksit`}</Text>
              </Pressable>
            ))}
          </View>
          {r && (
            <View style={s.card}>
              <Text style={[s.amount, { color: r.ok ? c.income : c.expense }]}>{r.ok ? 'Alabilirsin ✓' : 'Bütçeyi aşar ✗'}</Text>
              <Text style={[s.muted, { marginTop: space.sm }]}>Bu dönemki etkisi: {fmt(a / months)}{months > 1 ? ` (toplam ${fmt(a)})` : ''}</Text>
              <Text style={s.muted}>Dönem sonu serbest tutar: {fmt(now.free)} → {fmt(r.after)}</Text>
              <Text style={s.muted}>Günlük limit: {fmt(now.perDay)} → {fmt(r.newPerDay)}</Text>
            </View>
          )}
          <Pressable style={s.btn} onPress={onClose}><Text style={s.btnText}>Kapat</Text></Pressable>
        </View>
      </View>
    </Modal>
  );
}
