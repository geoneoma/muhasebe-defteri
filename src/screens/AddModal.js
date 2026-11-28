import React, { useEffect, useState } from 'react';
import { Modal, View, Text, TextInput, Pressable, ScrollView, StyleSheet } from 'react-native';
import { useTheme, fonts, space, radius, size, num } from '../theme';
import { playIncome, playExpense } from '../sounds';
import { addTx, setBalance, moveToSavings, wallets } from '../db';
import { parseEntry } from '../parse';

const KINDS = [['income', 'Gelir'], ['expense', 'Gider'], ['transfer', 'Virman'], ['adjust', 'Bakiye']];
const CATS = {
  income: ['Maaş', 'Yemek kartı', 'Geri ödeme', 'Diğer'],
  expense: ['Yemek', 'Market', 'Kahve', 'Ulaşım', 'Fatura', 'Eğlence', 'Diğer'],
};
const WNAME = { bank: 'Banka', cash: 'Nakit', meal: 'Yemek Kartı', saving: 'Birikim' };
const UNITS = ['TRY', 'USD', 'EUR', 'GRAM_ALTIN', 'FON'];
const DAYS = ['Bugün', 'Dün', '2 gün önce'];

export default function AddModal({ visible, onClose, onSaved, preset }) {
  const { c } = useTheme();
  const s = st(c);
  const [kind, setKind] = useState('income');
  const [amount, setAmount] = useState('');
  const [from, setFrom] = useState('bank');
  const [to, setTo] = useState('cash');
  const [cat, setCat] = useState('');
  const [note, setNote] = useState('');
  const [dayOffset, setDayOffset] = useState(0);
  const [aName, setAName] = useState('');
  const [aUnit, setAUnit] = useState('USD');
  const [aQty, setAQty] = useState('');
  const [text, setText] = useState('');
  const [hint, setHint] = useState('');

  useEffect(() => {
    if (!visible) return;
    setKind(preset?.kind || 'income'); setFrom(preset?.from || 'bank'); setTo(preset?.to || 'cash'); setCat('');
    setText(''); setHint('');
  }, [visible]);

  const num_ = (v) => parseFloat(String(v).replace(/\./g, '').replace(',', '.')) || 0;
  const W = wallets().map((w) => w.id).filter((id) => id !== 'saving');
  const toList = [...W, 'saving'];
  const reset = () => { setAmount(''); setCat(''); setNote(''); setAName(''); setAQty(''); setDayOffset(0); };

  const understand = () => {
    const p = parseEntry(text);
    setKind(p.kind); setFrom(p.from); setTo(p.to); setCat(p.category === 'Diğer' && p.kind === 'transfer' ? '' : p.category);
    setDayOffset(p.dayOffset); setAmount(p.amount != null ? String(p.amount).replace('.', ',') : '');
    if (p.unit) setAUnit(p.unit);
    if (p.qty != null) setAQty(String(p.qty));
    setNote(text);
    setHint(p.amount == null && !(p.kind === 'transfer' && p.to === 'saving' && p.unit !== 'TRY')
      ? 'Tutarı anlayamadım, aşağıya yaz.' : p.to === 'saving' && p.unit && p.unit !== 'TRY' ? 'TL karşılığını yukarıdaki tutara yaz.' : 'Anladım. Kontrol edip Kaydet.');
  };

  const save = () => {
    const a = num_(amount);
    if (kind !== 'adjust' && a <= 0) return;
    const ts = Date.now() - dayOffset * 86400000;
    if (kind === 'adjust') setBalance(from, a);
    else if (kind === 'transfer' && to === 'saving') {
      moveToSavings({ name: aName || aUnit, unit: aUnit, qty: aUnit === 'TRY' ? a : num_(aQty), tryValue: a });
    } else if (kind === 'transfer') addTx({ kind, amount: a, wallet_id: from, to_wallet_id: to, category: 'Virman', note, ts });
    else {
      addTx({ kind, amount: a, wallet_id: from, category: cat || 'Diğer', note, ts });
      if (kind === 'income') playIncome(); else playExpense();
    }
    reset(); onSaved(); onClose();
  };

  const Chips = ({ items, value, onPick, label }) => (
    <View style={s.chips}>
      {items.map((i) => (
        <Pressable key={i} onPress={() => onPick(i)} style={[s.chip, value === i && { backgroundColor: c.income }]}>
          <Text style={[s.chipText, value === i && { color: '#0F1626' }]}>{label ? label(i) : i}</Text>
        </Pressable>
      ))}
    </View>
  );

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={s.sheet}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={s.label}>Yazarak ekle (sesle: klavyedeki mikrofon)</Text>
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <TextInput style={[s.input, { flex: 1, fontSize: size.body }]} value={text} onChangeText={setText}
                placeholder="Dün akşam yemekte 850 TL ödedim" placeholderTextColor={c.muted} multiline />
              <Pressable style={[s.chip, { backgroundColor: c.income, justifyContent: 'center' }]} onPress={understand}>
                <Text style={[s.chipText, { color: '#0F1626' }]}>Anla</Text>
              </Pressable>
            </View>
            {!!hint && <Text style={{ color: c.muted, fontFamily: fonts.regular, marginTop: space.sm }}>{hint}</Text>}

            <View style={{ height: space.lg }} />
            <Chips items={KINDS.map((k) => k[0])} value={kind} onPick={(k) => { setKind(k); setCat(''); }}
              label={(k) => KINDS.find((x) => x[0] === k)[1]} />

            <Text style={s.label}>{kind === 'adjust' ? 'Yeni bakiye (₺)' : 'Tutar (₺)'}</Text>
            <TextInput style={s.input} value={amount} onChangeText={setAmount} keyboardType="decimal-pad"
              placeholder="0" placeholderTextColor={c.muted} />

            <Text style={s.label}>
              {kind === 'income' ? 'Hangi cüzdana geldi?' : kind === 'expense' ? 'Hangi cüzdandan çıktı?'
                : kind === 'transfer' ? 'Nereden?' : 'Hangi cüzdan?'}
            </Text>
            <Chips items={W} value={from} onPick={setFrom} label={(i) => WNAME[i]} />

            {kind === 'transfer' && (<>
              <Text style={s.label}>Nereye?</Text>
              <Chips items={toList.filter((i) => i !== from)} value={to} onPick={setTo} label={(i) => WNAME[i]} />
            </>)}

            {kind === 'transfer' && to === 'saving' && (<>
              <Text style={s.label}>Birikim türü</Text>
              <Chips items={UNITS} value={aUnit} onPick={setAUnit} />
              {aUnit !== 'TRY' && (<>
                <Text style={s.label}>Miktar ({aUnit}) · üstteki tutar = TL karşılığı</Text>
                <TextInput style={s.input} value={aQty} onChangeText={setAQty} keyboardType="decimal-pad"
                  placeholder="örn. 100" placeholderTextColor={c.muted} />
                <TextInput style={[s.input, { fontSize: size.body, marginTop: space.sm }]} value={aName} onChangeText={setAName}
                  placeholder="Ad (isteğe bağlı, örn. Dolar)" placeholderTextColor={c.muted} />
              </>)}
            </>)}

            {(kind === 'income' || kind === 'expense') && (<>
              <Text style={s.label}>Kategori</Text>
              <Chips items={CATS[kind]} value={cat} onPick={setCat} />
              <TextInput style={[s.input, { fontSize: size.body, marginTop: space.md }]} value={note} onChangeText={setNote}
                placeholder="Not (isteğe bağlı)" placeholderTextColor={c.muted} />
            </>)}

            {kind !== 'adjust' && (<>
              <Text style={s.label}>Tarih</Text>
              <Chips items={DAYS} value={DAYS[dayOffset]} onPick={(v) => setDayOffset(DAYS.indexOf(v))} />
            </>)}

            <Pressable style={s.save} onPress={save}><Text style={s.saveText}>Kaydet</Text></Pressable>
            <Pressable onPress={onClose} style={{ alignItems: 'center', padding: space.md }}>
              <Text style={{ color: c.muted, fontFamily: fonts.medium }}>Vazgeç</Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const st = (c) => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#000A', justifyContent: 'flex-end' },
  sheet: { backgroundColor: c.bg, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: space.lg, maxHeight: '90%' },
  label: { color: c.muted, fontFamily: fonts.medium, fontSize: size.caption, marginTop: space.lg, marginBottom: space.sm },
  input: { backgroundColor: c.surface, color: c.text, borderRadius: radius.md, padding: space.md, fontFamily: fonts.bold, fontSize: 28, ...num },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { backgroundColor: c.surface2, borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: space.lg },
  chipText: { color: c.text, fontFamily: fonts.medium, fontSize: size.body },
  save: { backgroundColor: c.income, borderRadius: radius.md, padding: space.lg, alignItems: 'center', marginTop: space.xl },
  saveText: { color: '#0F1626', fontFamily: fonts.bold, fontSize: size.title },
});
