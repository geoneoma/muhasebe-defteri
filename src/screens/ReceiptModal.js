import React, { useEffect, useState } from 'react';
import { Modal, View, Text, TextInput, Pressable, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import TextRecognition from '@react-native-ml-kit/text-recognition';
import { useTheme, fonts, space, radius, size, num } from '../theme';
import { addReceipt, cardsList } from '../db';
import { fmt, walletLabel } from '../finance';
import { parseReceipt, fmtDateInput, parseDateInput } from '../receipt';
import { playExpense } from '../sounds';

const CATS = ['Yemek', 'Market', 'Kahve', 'Ulaşım', 'Fatura', 'Eğlence', 'Diğer'];
const MONTHS = [1, 3, 6, 9, 12];
const toNum = (v) => parseFloat(String(v).replace(/\./g, '').replace(',', '.')) || 0;

export default function ReceiptModal({ visible, onClose, onSaved }) {
  const { c } = useTheme();
  const s = st(c);
  const [step, setStep] = useState('pick'); // pick | reading | form
  const [err, setErr] = useState('');
  const [raw, setRaw] = useState('');
  const [showRaw, setShowRaw] = useState(false);
  const [cands, setCands] = useState([]);
  const [total, setTotal] = useState('');
  const [merchant, setMerchant] = useState('');
  const [cat, setCat] = useState('Diğer');
  const [dateText, setDateText] = useState(fmtDateInput(new Date()));
  const [method, setMethod] = useState('bank');
  const [months, setMonths] = useState(1);
  const [partial, setPartial] = useState(false);
  const [unit, setUnit] = useState('tl'); // tl | pct
  const [shareVal, setShareVal] = useState('');
  const [remMode, setRemMode] = useState('ignore');
  const [person, setPerson] = useState('');

  const cards = cardsList();
  const methods = ['bank', 'cash', 'meal', ...cards.map((k) => `card:${k.id}`)];
  const isCard = String(method).startsWith('card:');

  useEffect(() => {
    if (!visible) return;
    setStep('pick'); setErr(''); setRaw(''); setShowRaw(false); setCands([]); setTotal(''); setMerchant(''); setCat('Diğer');
    setDateText(fmtDateInput(new Date())); setMethod('bank'); setMonths(1); setPartial(false); setUnit('tl'); setShareVal('');
    setRemMode('ignore'); setPerson('');
  }, [visible]);

  const scan = async (camera) => {
    setErr('');
    try {
      let res;
      if (camera) {
        const p = await ImagePicker.requestCameraPermissionsAsync();
        if (!p.granted) { setErr('Kamera izni verilmedi. Galeriden seçebilir veya elle girebilirsin.'); return; }
        res = await ImagePicker.launchCameraAsync({ quality: 0.8 });
      } else res = await ImagePicker.launchImageLibraryAsync({ quality: 0.8 });
      if (res.canceled || !res.assets?.length) return;
      setStep('reading');
      let text = '';
      try { text = (await TextRecognition.recognize(res.assets[0].uri)).text || ''; }
      catch (e) { setErr('Fiş okunamadı; bilgileri elle girebilirsin.'); }
      const r = parseReceipt(text);
      setRaw(text); setCands(r.candidates);
      if (r.total != null) setTotal(String(r.total).replace('.', ','));
      setMerchant(r.merchant); setCat(r.category);
      if (r.date) setDateText(fmtDateInput(r.date));
      if (!text) setErr('Fişten metin okunamadı; bilgileri elle girebilirsin.');
      setStep('form');
    } catch (e) { setErr('Bir sorun oluştu: ' + String(e?.message || e)); setStep('pick'); }
  };

  const T = toNum(total);
  let S = !partial ? T : unit === 'pct' ? (T * toNum(shareVal)) / 100 : toNum(shareVal);
  S = Math.max(0, Math.min(T, S));
  const R = Math.max(0, T - S);
  const debit = remMode === 'in' ? T : S;

  const setPeople = (n) => { setPartial(true); setUnit('pct'); setShareVal(String(Math.round((10000 / n)) / 100).replace('.', ',')); };

  const save = () => {
    if (T <= 0) { setErr('Fiş toplamını yaz.'); return; }
    if (S <= 0 && R <= 0) return;
    const d = parseDateInput(dateText) || new Date();
    addReceipt({
      share: S, total: T, walletId: method, months: isCard ? months : 1, category: cat,
      note: merchant || 'Fiş', ts: d.getTime(), remMode: R > 0 ? remMode : 'ignore', person: person.trim(),
    });
    playExpense(); onSaved(); onClose();
  };

  const Chips = ({ items, value, onPick, label }) => (
    <View style={s.chips}>
      {items.map((i) => (
        <Pressable key={String(i)} onPress={() => onPick(i)} style={[s.chip, value === i && { backgroundColor: c.income }]}>
          <Text style={[s.chipText, value === i && { color: '#0F1626' }]}>{label ? label(i) : i}</Text>
        </Pressable>
      ))}
    </View>
  );

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={s.sheet}>
          {step === 'pick' && (
            <View>
              <Text style={s.title}>Fiş tara</Text>
              <Text style={s.hint}>Fotoğraf telefonda okunur, internete gönderilmez. Okunan her değeri sonra düzeltebilirsin.</Text>
              {!!err && <Text style={[s.hint, { color: c.expense }]}>{err}</Text>}
              <Pressable style={s.big} onPress={() => scan(true)}><Text style={s.bigText}>Fotoğraf çek</Text></Pressable>
              <Pressable style={[s.big, { backgroundColor: c.surface2 }]} onPress={() => scan(false)}><Text style={[s.bigText, { color: c.text }]}>Galeriden seç</Text></Pressable>
              <Pressable style={[s.big, { backgroundColor: c.surface }]} onPress={() => { setStep('form'); }}><Text style={[s.bigText, { color: c.text }]}>Elle gir</Text></Pressable>
              <Pressable onPress={onClose} style={{ alignItems: 'center', padding: space.md }}><Text style={{ color: c.muted, fontFamily: fonts.medium }}>Vazgeç</Text></Pressable>
            </View>
          )}
          {step === 'reading' && (
            <View style={{ alignItems: 'center', padding: space.xl }}>
              <ActivityIndicator size="large" color={c.income} />
              <Text style={[s.hint, { marginTop: space.lg }]}>Fiş okunuyor…</Text>
            </View>
          )}
          {step === 'form' && (
            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={s.title}>Fişi onayla</Text>
              {!!err && <Text style={[s.hint, { color: c.expense }]}>{err}</Text>}
              {!!raw && (
                <Pressable onPress={() => setShowRaw(!showRaw)}>
                  <Text style={[s.hint, { color: c.income }]}>{showRaw ? 'Okunan metni gizle' : 'Okunan metni göster'}</Text>
                </Pressable>
              )}
              {showRaw && <Text style={[s.hint, { backgroundColor: c.surface, padding: space.md, borderRadius: radius.md }]} selectable>{raw}</Text>}

              <Text style={s.label}>Fiş toplamı (₺)</Text>
              <TextInput style={s.input} value={total} onChangeText={setTotal} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={c.muted} />
              {cands.length > 1 && (<>
                <Text style={[s.label, { marginTop: space.sm }]}>Okunan tutarlar, doğrusuna dokun</Text>
                <Chips items={cands} value={T} onPick={(v) => setTotal(String(v).replace('.', ','))} label={(v) => fmt(v)} />
              </>)}

              <Text style={s.label}>İşletme</Text>
              <TextInput style={[s.input, { fontSize: size.body }]} value={merchant} onChangeText={setMerchant} placeholder="örn. Migros" placeholderTextColor={c.muted} />
              <Text style={s.label}>Kategori</Text>
              <Chips items={CATS} value={cat} onPick={setCat} />
              <Text style={s.label}>Tarih (GG.AA.YYYY)</Text>
              <TextInput style={[s.input, { fontSize: size.body }]} value={dateText} onChangeText={setDateText} keyboardType="numbers-and-punctuation" />

              <Text style={s.label}>Nasıl ödedin?</Text>
              <Chips items={methods} value={method} onPick={setMethod} label={(i) => walletLabel(i, cards)} />
              {isCard && (<>
                <Text style={s.label}>Taksit (sadece payına uygulanır)</Text>
                <Chips items={MONTHS} value={months} onPick={setMonths} label={(m) => (m === 1 ? 'Peşin' : `${m} taksit`)} />
              </>)}

              <Text style={s.label}>Fişin ne kadarı senin?</Text>
              <Chips items={[false, true]} value={partial} onPick={setPartial} label={(v) => (v ? 'Sadece payım' : 'Tamamı benim')} />
              {partial && (<>
                <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.md }}>
                  <TextInput style={[s.input, { flex: 1 }]} value={shareVal} onChangeText={setShareVal} keyboardType="decimal-pad"
                    placeholder={unit === 'pct' ? 'Yüzde' : 'Tutar ₺'} placeholderTextColor={c.muted} />
                  <Chips items={['tl', 'pct']} value={unit} onPick={setUnit} label={(u) => (u === 'tl' ? '₺' : '%')} />
                </View>
                <Text style={[s.label, { marginTop: space.md }]}>Eşit bölüş</Text>
                <View style={s.chips}>
                  {[2, 3, 4, 5].map((n) => (
                    <Pressable key={n} onPress={() => setPeople(n)} style={s.chip}><Text style={s.chipText}>{n} kişi</Text></Pressable>
                  ))}
                </View>
                <Text style={[s.hint, { marginTop: space.md }]}>Payım: {fmt(S)} · Kalan: {fmt(R)}</Text>
              </>)}

              {R > 0 && (<>
                <Text style={s.label}>Kalan kısım ({fmt(R)})</Text>
                <Chips items={['ignore', 'in', 'out']} value={remMode} onPick={setRemMode}
                  label={(m) => ({ ignore: 'Yok say', in: 'Alacak yaz', out: 'Borç yaz' }[m])} />
                <Text style={s.hint}>
                  {remMode === 'ignore' && 'Sadece payın kaydedilir, kalanla ilgilenilmez.'}
                  {remMode === 'in' && 'Hesabı sen ödedin: cüzdandan fişin tamamı düşer, kalan tutar "alacak" olarak yazılır (kişi sana borçlu).'}
                  {remMode === 'out' && 'Kalanı başkası ödedi: cüzdandan sadece payın düşer, kalan tutar "borç" olarak yazılır (ona borçlusun).'}
                </Text>
                {remMode !== 'ignore' && (
                  <TextInput style={[s.input, { fontSize: size.body, marginTop: space.sm }]} value={person} onChangeText={setPerson}
                    placeholder={remMode === 'in' ? 'Kim sana borçlu?' : 'Kime borçlusun?'} placeholderTextColor={c.muted} />
                )}
              </>)}

              <View style={[s.sum]}>
                <Text style={s.hint}>Gider olarak yazılacak: {fmt(S)}</Text>
                <Text style={s.hint}>Cüzdandan/karttan çıkacak: {remMode === 'out' || remMode === 'ignore' || R === 0 ? fmt(S) : fmt(T)}</Text>
              </View>
              <Pressable style={s.save} onPress={save}><Text style={s.saveText}>Kaydet</Text></Pressable>
              <Pressable onPress={onClose} style={{ alignItems: 'center', padding: space.md }}><Text style={{ color: c.muted, fontFamily: fonts.medium }}>Vazgeç</Text></Pressable>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const st = (c) => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#000A', justifyContent: 'flex-end' },
  sheet: { backgroundColor: c.bg, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: space.lg, maxHeight: '92%' },
  title: { color: c.text, fontFamily: fonts.extra, fontSize: 22, marginBottom: space.sm },
  hint: { color: c.muted, fontFamily: fonts.regular, fontSize: size.caption, marginTop: space.xs },
  label: { color: c.muted, fontFamily: fonts.medium, fontSize: size.caption, marginTop: space.lg, marginBottom: space.sm },
  input: { backgroundColor: c.surface, color: c.text, borderRadius: radius.md, padding: space.md, fontFamily: fonts.bold, fontSize: 26, ...num },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { backgroundColor: c.surface2, borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: space.lg },
  chipText: { color: c.text, fontFamily: fonts.medium, fontSize: size.body },
  big: { backgroundColor: c.income, borderRadius: radius.md, padding: space.lg, alignItems: 'center', marginTop: space.md },
  bigText: { color: '#0F1626', fontFamily: fonts.bold, fontSize: size.title },
  sum: { backgroundColor: c.surface, borderRadius: radius.md, padding: space.md, marginTop: space.lg },
  save: { backgroundColor: c.income, borderRadius: radius.md, padding: space.lg, alignItems: 'center', marginTop: space.lg },
  saveText: { color: '#0F1626', fontFamily: fonts.bold, fontSize: size.title },
});
