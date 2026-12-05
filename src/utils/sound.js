import { NativeModules, Platform } from 'react-native';
import { Audio, InterruptionModeAndroid, InterruptionModeIOS } from 'expo-av';
import * as Haptics from 'expo-haptics';

const SOUND_ASSETS = {
  success: require('../../assets/sounds/success.wav'),
  transfer: require('../../assets/sounds/transfer.wav'),
  delete: require('../../assets/sounds/delete.wav'),
};

let audioInitialized = false;
const loadedSounds = {};

export async function initAudio() {
  if (audioInitialized) return;
  try {
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      playsInSilentModeIOS: false,
      staysActiveInBackground: false,
      interruptionModeIOS: InterruptionModeIOS.MixWithOthers,
      interruptionModeAndroid: InterruptionModeAndroid.DuckOthers,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    });
    audioInitialized = true;
  } catch {
    // Ses modu başlatılamazsa uygulama sessiz modda devam eder.
  }
}

export async function isDeviceSilent() {
  if (Platform.OS === 'android') {
    const ringerModule = NativeModules.RingerModeModule;
    if (ringerModule && typeof ringerModule.isSilentOrVibrate === 'function') {
      try {
        return Boolean(await ringerModule.isSilentOrVibrate());
      } catch {
        return false;
      }
    }
  }
  // iOS donanım sessiz anahtarına playsInSilentModeIOS: false ile saygı duyar.
  return false;
}

async function getOrCreateSound(type) {
  if (loadedSounds[type]) {
    return loadedSounds[type];
  }
  const asset = SOUND_ASSETS[type];
  if (!asset) return null;

  const { sound } = await Audio.Sound.createAsync(asset, {
    shouldPlay: false,
    volume: 0.45,
  });
  loadedSounds[type] = sound;
  return sound;
}

export async function playFeedbackSound(type = 'success', soundEnabled = true) {
  try {
    if (type === 'delete') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }

    if (!soundEnabled) {
      return;
    }

    const silent = await isDeviceSilent();
    if (silent) {
      return;
    }

    await initAudio();
    const sound = await getOrCreateSound(type);
    if (!sound) return;

    await sound.setPositionAsync(0);
    await sound.playAsync();
  } catch {
    // Ses çalma hatası kullanıcı akışını kesmemelidir.
  }
}
