const fs = require('fs');
const path = require('path');
const {
  withDangerousMod,
  withGradleProperties,
  withMainApplication,
} = require('@expo/config-plugins');

function createRingerModeModuleKotlin(packageName) {
  return `package ${packageName}

import android.content.Context
import android.media.AudioManager
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class RingerModeModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "RingerModeModule"

  @ReactMethod
  fun isSilentOrVibrate(promise: Promise) {
    try {
      val audioManager =
        reactApplicationContext.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
      if (audioManager == null) {
        promise.resolve(false)
        return
      }
      val ringerSilent = audioManager.ringerMode != AudioManager.RINGER_MODE_NORMAL
      val mediaMuted = audioManager.getStreamVolume(AudioManager.STREAM_MUSIC) == 0
      promise.resolve(ringerSilent || mediaMuted)
    } catch (e: Exception) {
      promise.resolve(false)
    }
  }
}
`;
}

function createRingerModePackageKotlin(packageName) {
  return `package ${packageName}

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class RingerModePackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> {
    return listOf(RingerModeModule(reactContext))
  }

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> {
    return emptyList()
  }
}
`;
}

const withArm64GradleProperty = (config) =>
  withGradleProperties(config, (modConfig) => {
    const existing = modConfig.modResults.find(
      (item) => item.type === 'property' && item.key === 'reactNativeArchitectures'
    );
    if (existing) {
      existing.value = 'arm64-v8a';
    } else {
      modConfig.modResults.push({
        type: 'property',
        key: 'reactNativeArchitectures',
        value: 'arm64-v8a',
      });
    }
    return modConfig;
  });

const withRingerModeKotlinFiles = (config) =>
  withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const packageName =
        modConfig.android?.package || 'com.muhasebedefteri.app';
      const packagePath = packageName.replace(/\./g, path.sep);
      const targetDir = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'java',
        packagePath
      );

      fs.mkdirSync(targetDir, { recursive: true });
      fs.writeFileSync(
        path.join(targetDir, 'RingerModeModule.kt'),
        createRingerModeModuleKotlin(packageName),
        'utf8'
      );
      fs.writeFileSync(
        path.join(targetDir, 'RingerModePackage.kt'),
        createRingerModePackageKotlin(packageName),
        'utf8'
      );

      return modConfig;
    },
  ]);

const withRingerModeMainApplication = (config) =>
  withMainApplication(config, (modConfig) => {
    if (modConfig.modResults.language !== 'kt') {
      return modConfig;
    }

    let contents = modConfig.modResults.contents;
    if (contents.includes('RingerModePackage()')) {
      return modConfig;
    }

    const applyPattern = /(PackageList\(this\)\.packages\.apply\s*\{)/;
    if (applyPattern.test(contents)) {
      contents = contents.replace(
        applyPattern,
        '$1\n              add(RingerModePackage())'
      );
    } else {
      const valPackagesPattern = /(val\s+packages\s*=\s*PackageList\(this\)\.packages)/;
      if (valPackagesPattern.test(contents)) {
        contents = contents.replace(
          valPackagesPattern,
          '$1.apply {\n              add(RingerModePackage())\n            }'
        );
      }
    }

    modConfig.modResults.contents = contents;
    return modConfig;
  });

module.exports = function withAndroidRingerMode(config) {
  let nextConfig = withArm64GradleProperty(config);
  nextConfig = withRingerModeKotlinFiles(nextConfig);
  nextConfig = withRingerModeMainApplication(nextConfig);
  return nextConfig;
};
