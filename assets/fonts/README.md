# Gömülü Fontlar (`assets/fonts`)

Bu klasör, `app.json` içindeki `expo-font` eklentisi aracılığıyla Android APK dosyasına doğrudan gömülen `.ttf` font dosyalarını barındırır:

- `PlusJakartaSans-Regular.ttf`
- `PlusJakartaSans-Medium.ttf`
- `PlusJakartaSans-SemiBold.ttf`
- `PlusJakartaSans-Bold.ttf`
- `PlusJakartaSans-ExtraBold.ttf`
- `MaterialCommunityIcons.ttf`

`npm install` çalıştırıldığında (`postinstall`) ve GitHub Actions derleme adımlarında `node scripts/sync-fonts.js` otomatik olarak çalışarak bu dosyaları `node_modules` içinden buraya kopyalar.
