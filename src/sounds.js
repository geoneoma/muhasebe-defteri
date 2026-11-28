// Sesler dosya olarak değil, kodla üretilir (APK'ya ses dosyası gömmeye gerek yok).
import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system';

const SR = 22050;
const cache = {};

function synth(notes, seconds) {
  const buf = new Float32Array(Math.floor(SR * seconds));
  notes.forEach(({ at, f, dur, amp, decay }) => {
    const s0 = Math.floor(at * SR), n = Math.floor(dur * SR);
    for (let i = 0; i < n && s0 + i < buf.length; i++) {
      const t = i / SR;
      const env = Math.exp(-decay * t) * Math.min(1, t / 0.004);
      const w = Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(4 * Math.PI * f * t) + 0.12 * Math.sin(6 * Math.PI * f * t);
      buf[s0 + i] += amp * env * w;
    }
  });
  const fade = Math.floor(SR * 0.15);
  const bytes = new Uint8Array(44 + buf.length * 2);
  const dv = new DataView(bytes.buffer);
  const str = (o, s) => [...s].forEach((ch, i) => dv.setUint8(o + i, ch.charCodeAt(0)));
  str(0, 'RIFF'); dv.setUint32(4, 36 + buf.length * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, SR, true); dv.setUint32(28, SR * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
  str(36, 'data'); dv.setUint32(40, buf.length * 2, true);
  for (let i = 0; i < buf.length; i++) {
    let v = buf[i];
    const left = buf.length - i;
    if (left < fade) v *= left / fade;
    dv.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true);
  }
  let bin = '';
  for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
  return btoa(bin);
}

// Para geldi: yukarı doğru üç parlak çınlama notası
const IN = [
  { at: 0.00, f: 1318.5, dur: 1.7, amp: 0.22, decay: 3.0 },
  { at: 0.13, f: 1568.0, dur: 1.6, amp: 0.22, decay: 3.0 },
  { at: 0.26, f: 2093.0, dur: 1.7, amp: 0.20, decay: 2.8 },
];
// Para gitti: aşağı inen üç yumuşak nota + küçük metalik tık
const OUT = [
  { at: 0.00, f: 3000, dur: 0.12, amp: 0.10, decay: 35 },
  { at: 0.00, f: 1046.5, dur: 1.4, amp: 0.22, decay: 3.6 },
  { at: 0.15, f: 880.0, dur: 1.3, amp: 0.22, decay: 3.6 },
  { at: 0.30, f: 698.5, dur: 1.5, amp: 0.22, decay: 3.2 },
];

async function play(key, notes) {
  try {
    if (!cache[key]) {
      const uri = FileSystem.cacheDirectory + `snd_${key}.wav`;
      await FileSystem.writeAsStringAsync(uri, synth(notes, 2.0), { encoding: FileSystem.EncodingType.Base64 });
      cache[key] = uri;
    }
    // Medya sesi kapalıysa (veya kısıksa) duyulmaz.
    await Audio.setAudioModeAsync({ playsInSilentModeIOS: false, shouldDuckAndroid: true });
    const { sound } = await Audio.Sound.createAsync({ uri: cache[key] }, { shouldPlay: true, volume: 1 });
    sound.setOnPlaybackStatusUpdate((s) => { if (s.didJustFinish) sound.unloadAsync(); });
  } catch (e) { /* ses çalmazsa uygulamayı bozma */ }
}
export const playIncome = () => play('in', IN);
export const playExpense = () => play('out', OUT);
