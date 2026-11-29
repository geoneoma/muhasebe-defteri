import React, { useEffect, useState } from 'react';
import { Modal, View, Text, TextInput, Pressable, ScrollView, StyleSheet } from 'react-native';
import { useTheme, fonts, space, radius, size, num } from '../theme';
import { playIncome, playExpense } from '../sounds';
import { addTx, addCardExpense, setBalance, moveToSavings, cardsList } from '../db';
import { parseEntry } from '../parse';
import { walletLabel } from '../finance';

const KINDS = [['income', 'Gelir'], ['expense', 'Gider'], ['transfer', 'Virman'], ['adjust', 'Bakiye']];
const CATS = {
  income: ['Maaş', 'Yemek kartı', 'Geri ödeme', 'Diğer'],
  expense: ['Yemek', 'Market', 'Kahve', 'Ulaşım', 'Fatura', 'Eğlence', 'Diğer'],
};
const UNITS = ['TRY', 'USD', 'EUR', 'GRAM_ALTIN', 'FON'];
const DAYS = ['Bugün', 'Dün', '2 gün önce'];
const MONTHS = [1, 3, 6, 9, 12];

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
  const [months, setMonths] = useState(1);
  const [aName, setAName] = useState('');
  const [aUnit, setAUnit] = useState('USD');
  const [aQty, setAQty] = useState('');
  const [text, setText] = useState('');
  const [hint, setHint] = useState('');

  const cards = cardsList();
  const cardIds = cards.map((k) => `card:${k.id}`);
  const lbl = (id) => walletLabel(id, cards);

  useEffect(() => {
    if (!visible) return;
    setKind(preset?.kind || 'income'); setFrom(preset?.from || 'bank'); setTo(preset?.to || 'cash'); setCat('');
    setText(''); setHint(''); setMonths(1);
  }, [visible]);

  const num_ = (v) => parseFloat(String(v).replace(/\./g, '').replace(',', '.')) || 0;
  const fromList = kind === 'expense' ? ['bank', 'cash', 'meal', ...cardIds]
    : kind === 'adjust' ? ['bank', 'cash', 'meal', ...cardIds] : ['bank', 'cash', 'meal'];
  const toList = ['bank', 'cash', 'meal', 'saving', ...cardIds].filter((i) => i !== from);
  const isCard = String(from).startsWith('card:');
  const reset = () => { setAmount(''); setCat(''); setNote(''); setAName(''); setAQty(''); setDayOffset(0); setMonths(1); };

  const understand = () => {
    const p = parseEntry(text);
    setKind(p.kind); setFrom(p.card && cardIds.length ? cardIds[0] : p.from); setTo(p.to);
    setCat(p.category === 'Diğer' && p.kind === 'transfer' ? '' : p.category);
    setDayOffset(p.dayOffset); setMonths(p.months || 1);
    setAmount(p.amount != null ? String(p.amount).replace('.', ',') : '');
    if (p.unit) setAUnit(p.unit);
    if (p.qty != null) setAQty(String(p.qty));
    setNote(text);
    setHint(p.card && !cardIds.length ? 'Kredi kartı kayıtlı değil: Cüzdanlar → Kartlar bölümünden ekle.'
      : p.amount == null && !(p.kind === 'transfer' && p.to === 'saving' && p.unit !== 'TRY') ? 'Tutarı anlayamadım, aşağıya yaz.'
      : p.to === 'saving' && p.unit && p.unit !== 'TRY' ? 'TL karşılığını yukarıdaki tutara yaz.' : 'Anladım. Kontrol edip Kaydet.');
  };

  const save = () => {
    const a = num_(amount);
    if (kind !== 'adjust' && a <= 0) return;
    const ts = Date.now() - dayOffset * 86400000;
    if (kind === 'adjust') setBalance(from, a);
    else if (kind === 'transfer' && to === 'saving') {
      moveToSavings({ name: aName || aUnit, unit: aUnit, qty: aUnit === 'TRY' ? a : num_(aQty), tryValue: a });
    } else if (kind === 'transfer') addTx({ kind, amount: a, wallet_id: from, to_wallet_id: to, category: String(to).startsWith('card:') ? 'Kart borcu ödeme' : 'Virman', note, ts });
    else if (kind === 'expense' && isCard) {
      addCardExpense({ cardId: parseInt(from.slice(5), 10), amount: a, months, category: cat || 'Diğer', note, ts });
      playExpense();
    } else {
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
                placeholder="Dün akşam kredi kartıyla 850 TL yemek" placeholderTextColor={c.muted} multiline />
              <Pressable style={[s.chip, { backgroundColor: c.income, justifyContent: 'center' }]} onPress={understand}>
                <Text style={[s.chipText, { color: '#0F1626' }]}>Anla</Text>
              </Pressable>
            </View>
            {!!hint && <Text style={{ color: c.muted, fontFamily: fonts.regular, marginTop: space.sm }}>{hint}</Text>}

            <View style={{ height: space.lg }} />
            <Chips items={KINDS.map((k) => k[0])} value={kind}
              onPick={(k) => { setKind(k); setCat(''); if (k !== 'expense' && k !== 'adjust' && String(from).startsWith('card:')) setFrom('bank'); }}
              label={(k) => KINDS.find((x) => x[0] === k)[1]} />

            <Text style={s.label}>{kind === 'adjust' ? (isCard ? 'Yeni borç (₺)' : 'Yeni bakiye (₺)') : 'Tutar (₺)'}</Text>
            <TextInput style={s.input} value={amount} onChangeText={setAmount} keyboardType="decimal-pad"
              placeholder="0" placeholderTextColor={c.muted} />

            <Text style={s.label}>
              {kind === 'income' ? 'Hangi cüzdana geldi?' : kind === 'expense' ? 'Nasıl ödedin?'
                : kind === 'transfer' ? 'Nereden?' : 'Hangi cüzdan?'}
            </Text>
            <Chips items={fromList} value={from} onPick={setFrom} label={lbl} />

            {kind === 'expense' && isCard && (<>
              <Text style={s.label}>Taksit</Text>
              <Chips items={MONTHS} value={months} onPick={setMonths} label={(m) => (m === 1 ? 'Peşin' : `${m} taksit`)} />
            </>)}

            {kind === 'transfer' && (<>
              <Text style={s.label}>Nereye?</Text>
              <Chips items={toList} value={to} onPick={setTo} label={lbl} />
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
