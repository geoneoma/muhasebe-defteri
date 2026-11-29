import React, { useEffect, useState } from 'react';
import { Modal, View, Text, TextInput, Pressable } from 'react-native';
import { useTheme, space, radius } from '../theme';
import { common } from '../ui';
import { fmt } from '../finance';
import { addTx, addCardExpense, cardsList } from '../db';
import { playExpense } from '../sounds';

const num = (v) => parseFloat(String(v).replace(/\./g, '').replace(',', '.')) || 0;

// Hızlı butona basınca "nereden ödedin?" diye sorar; yöntemlerden birine dokununca ekler.
export default function PayModal({ tpl, visible, onClose, onDone }) {
  const { c } = useTheme(); const s = common(c);
  const [amount, setAmount] = useState('');
  useEffect(() => { if (visible && tpl) setAmount(String(tpl.amount).replace('.', ',')); }, [visible, tpl]);
  if (!tpl) return null;
  const methods = [['bank', 'Banka kartı'], ['cash', 'Nakit'], ['meal', 'Yemek kartı'],
    ...cardsList().map((k) => [`card:${k.id}`, `${k.name} (kredi kartı)`])];
  const pay = (id) => {
    const a = num(amount); if (a <= 0) return;
    if (id.startsWith('card:')) addCardExpense({ cardId: parseInt(id.slice(5), 10), amount: a, category: tpl.category, note: tpl.label });
    else addTx({ kind: 'expense', amount: a, wallet_id: id, category: tpl.category, note: tpl.label });
    playExpense(); onDone(); onClose();
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#000A', justifyContent: 'flex-end' }}>
        <View style={{ backgroundColor: c.bg, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: space.lg }}>
          <Text style={s.title}>{tpl.label}</Text>
          <Text style={[s.caption, { marginBottom: space.sm }]}>Tutar (değiştirebilirsin)</Text>
          <TextInput style={s.input} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
          <Text style={[s.caption, { marginTop: space.lg, marginBottom: space.sm }]}>Nasıl ödedin? Dokununca eklenir.</Text>
          <View style={{ gap: space.sm }}>
            {methods.map(([id, label]) => (
              <Pressable key={id} onPress={() => pay(id)}
                style={[s.card, { marginBottom: 0, borderWidth: 1, borderColor: id === tpl.wallet_id ? c.income : 'transparent' }]}>
                <View style={s.row}><Text style={s.text}>{label}</Text><Text style={s.amount}>{fmt(num(amount))}</Text></View>
              </Pressable>
            ))}
          </View>
          <Pressable onPress={onClose} style={{ alignItems: 'center', padding: space.lg }}><Text style={s.muted}>Vazgeç</Text></Pressable>
        </View>
      </View>
    </Modal>
  );
}
