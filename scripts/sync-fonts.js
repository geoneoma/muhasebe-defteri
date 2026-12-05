const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const NODE_MODULES = path.join(ROOT, 'node_modules');
const TARGET_FONTS_DIR = path.join(ROOT, 'assets', 'fonts');
const STRICT = process.argv.includes('--strict');

const FONT_TARGETS = [
  {
    packageDir: path.join(NODE_MODULES, '@expo-google-fonts', 'plus-jakarta-sans'),
    sourceName: 'PlusJakartaSans_400Regular.ttf',
    destName: 'PlusJakartaSans-Regular.ttf',
  },
  {
    packageDir: path.join(NODE_MODULES, '@expo-google-fonts', 'plus-jakarta-sans'),
    sourceName: 'PlusJakartaSans_500Medium.ttf',
    destName: 'PlusJakartaSans-Medium.ttf',
  },
  {
    packageDir: path.join(NODE_MODULES, '@expo-google-fonts', 'plus-jakarta-sans'),
    sourceName: 'PlusJakartaSans_600SemiBold.ttf',
    destName: 'PlusJakartaSans-SemiBold.ttf',
  },
  {
    packageDir: path.join(NODE_MODULES, '@expo-google-fonts', 'plus-jakarta-sans'),
    sourceName: 'PlusJakartaSans_700Bold.ttf',
    destName: 'PlusJakartaSans-Bold.ttf',
  },
  {
    packageDir: path.join(NODE_MODULES, '@expo-google-fonts', 'plus-jakarta-sans'),
    sourceName: 'PlusJakartaSans_800ExtraBold.ttf',
    destName: 'PlusJakartaSans-ExtraBold.ttf',
  },
  {
    packageDir: path.join(NODE_MODULES, '@expo', 'vector-icons'),
    sourceName: 'MaterialCommunityIcons.ttf',
    destName: 'MaterialCommunityIcons.ttf',
  },
];

function findFileRecursively(dir, targetFileName) {
  if (!fs.existsSync(dir)) return null;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findFileRecursively(fullPath, targetFileName);
      if (found) return found;
    } else if (entry.isFile() && entry.name === targetFileName) {
      return fullPath;
    }
  }
  return null;
}

fs.mkdirSync(TARGET_FONTS_DIR, { recursive: true });

if (!fs.existsSync(NODE_MODULES)) {
  const msg = 'node_modules not found yet; skipping font copy until npm install completes.';
  if (STRICT) {
    console.error(msg);
    process.exit(1);
  }
  console.log(msg);
  process.exit(0);
}

let missingCount = 0;

for (const item of FONT_TARGETS) {
  const sourcePath = findFileRecursively(item.packageDir, item.sourceName);
  const destPath = path.join(TARGET_FONTS_DIR, item.destName);
  if (!sourcePath) {
    missingCount += 1;
    console.warn(`Could not locate ${item.sourceName} inside ${item.packageDir}`);
    continue;
  }
  fs.copyFileSync(sourcePath, destPath);
  console.log(`Synced ${item.destName}`);
}

if (missingCount > 0 && STRICT) {
  console.error(`Missing ${missingCount} required font file(s).`);
  process.exit(1);
}
