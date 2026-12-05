const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.resolve(__dirname, '..');
const ASSETS_DIR = path.join(ROOT, 'assets');
const SOUNDS_DIR = path.join(ASSETS_DIR, 'sounds');

fs.mkdirSync(ASSETS_DIR, { recursive: true });
fs.mkdirSync(SOUNDS_DIR, { recursive: true });

// CRC32 table for PNG chunks
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([lenBuf, combined, crcBuf]);
}

function encodePngRgba(width, height, pixelCallback) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0; // filter type 0
    for (let x = 0; x < width; x += 1) {
      const [r, g, b, a] = pixelCallback(x, y, width, height);
      const offset = rowStart + 1 + x * 4;
      raw[offset] = r;
      raw[offset + 1] = g;
      raw[offset + 2] = b;
      raw[offset + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw, { level: 6 });
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  return Buffer.concat([
    signature,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', compressed),
    makePngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function blendPixel(bg, fg) {
  const alpha = fg[3] / 255;
  const inv = 1 - alpha;
  const outA = fg[3] + bg[3] * inv;
  if (outA <= 0) {
    return [0, 0, 0, 0];
  }
  const r = Math.round((fg[0] * alpha + bg[0] * (bg[3] / 255) * inv) / (outA / 255));
  const g = Math.round((fg[1] * alpha + bg[1] * (bg[3] / 255) * inv) / (outA / 255));
  const b = Math.round((fg[2] * alpha + bg[2] * (bg[3] / 255) * inv) / (outA / 255));
  return [r, g, b, Math.round(outA)];
}

function insideRoundedRect(x, y, cx, cy, halfW, halfH, radius) {
  const dx = Math.abs(x - cx) - (halfW - radius);
  const dy = Math.abs(y - cy) - (halfH - radius);
  if (dx <= 0 && dy <= 0) return true;
  if (dx > 0 && dy <= 0) return dx <= radius;
  if (dy > 0 && dx <= 0) return dy <= radius;
  return dx * dx + dy * dy <= radius * radius;
}

function renderEmblemPixel(nx, ny, transparentBg) {
  // nx, ny normalized to [-1, 1]
  let color = transparentBg ? [0, 0, 0, 0] : [11, 16, 27, 255];

  if (!transparentBg) {
    // Subtle dark-navy radial depth
    const dist = Math.min(1, Math.hypot(nx, ny));
    const glow = Math.max(0, 1 - dist * 1.15);
    color = [
      Math.round(11 + glow * 14),
      Math.round(16 + glow * 22),
      Math.round(27 + glow * 34),
      255,
    ];
  }

  // Outer card frame (ledger cover)
  const inCard = insideRoundedRect(nx, ny, 0, 0, 0.56, 0.44, 0.12);
  if (inCard) {
    const borderDist = !insideRoundedRect(nx, ny, 0, 0, 0.525, 0.405, 0.095);
    if (borderDist) {
      color = blendPixel(color, [42, 62, 92, 255]);
    } else {
      color = blendPixel(color, [21, 31, 49, 255]);
    }
  }

  // Left gold ledger spine stripe
  if (insideRoundedRect(nx, ny, -0.39, 0, 0.045, 0.30, 0.025)) {
    color = blendPixel(color, [245, 183, 49, 255]);
  }

  // Top emerald balance bar
  if (insideRoundedRect(nx, ny, 0.05, -0.14, 0.31, 0.055, 0.03)) {
    color = blendPixel(color, [16, 185, 129, 255]);
  }

  // Middle subtle ledger line
  if (insideRoundedRect(nx, ny, -0.02, 0.03, 0.24, 0.032, 0.016)) {
    color = blendPixel(color, [148, 163, 184, 210]);
  }

  // Bottom orange/coral accent line
  if (insideRoundedRect(nx, ny, -0.08, 0.17, 0.18, 0.032, 0.016)) {
    color = blendPixel(color, [249, 115, 22, 235]);
  }

  // Gold coin / badge on bottom-right corner
  const coinDist = Math.hypot(nx - 0.31, ny - 0.16);
  if (coinDist <= 0.115) {
    if (coinDist >= 0.082) {
      color = blendPixel(color, [245, 183, 49, 255]);
    } else {
      color = blendPixel(color, [27, 38, 59, 255]);
    }
    if (coinDist <= 0.042) {
      color = blendPixel(color, [16, 185, 129, 255]);
    }
  }

  return color;
}

function renderMonochromeNotificationPixel(nx, ny) {
  // White-on-transparent monochrome ledger glyph for Android notification bar
  const inFrame = insideRoundedRect(nx, ny, 0, 0, 0.56, 0.52, 0.14);
  if (!inFrame) return [0, 0, 0, 0];

  const isInnerCutout =
    insideRoundedRect(nx, ny, 0.06, -0.16, 0.30, 0.065, 0.03) ||
    insideRoundedRect(nx, ny, 0.06, 0.04, 0.30, 0.045, 0.02) ||
    insideRoundedRect(nx, ny, -0.02, 0.22, 0.22, 0.045, 0.02) ||
    insideRoundedRect(nx, ny, -0.37, 0, 0.04, 0.32, 0.02);

  return isInnerCutout ? [0, 0, 0, 0] : [255, 255, 255, 255];
}

function writePngAsset(filePath, size, scale, transparentBg, renderer = renderEmblemPixel) {
  const png = encodePngRgba(size, size, (x, y, w, h) => {
    const nx = ((x / (w - 1)) * 2 - 1) / scale;
    const ny = ((y / (h - 1)) * 2 - 1) / scale;
    return renderer(nx, ny, transparentBg);
  });
  fs.writeFileSync(filePath, png);
}

function writeWavFile(filePath, durationMs, buildSample) {
  const sampleRate = 44100;
  const numSamples = Math.floor((sampleRate * durationMs) / 1000);
  const dataSize = numSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20); // PCM format
  buffer.writeUInt16LE(1, 22); // mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28); // byte rate
  buffer.writeUInt16LE(2, 32); // block align
  buffer.writeUInt16LE(16, 34); // bits per sample
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i += 1) {
    const t = i / sampleRate;
    const progress = i / numSamples;
    const sample = Math.max(-1, Math.min(1, buildSample(t, progress)));
    buffer.writeInt16LE(Math.round(sample * 32767), 44 + i * 2);
  }

  fs.writeFileSync(filePath, buffer);
}

writePngAsset(path.join(ASSETS_DIR, 'icon.png'), 1024, 0.92, false);
writePngAsset(path.join(ASSETS_DIR, 'adaptive-icon.png'), 1024, 0.68, true);
writePngAsset(path.join(ASSETS_DIR, 'splash-icon.png'), 512, 0.85, true);
writePngAsset(
  path.join(ASSETS_DIR, 'notification-icon.png'),
  96,
  0.86,
  true,
  renderMonochromeNotificationPixel
);

// Gentle emerald two-note chime (C6 -> E6)
writeWavFile(path.join(SOUNDS_DIR, 'success.wav'), 150, (t, p) => {
  const env = Math.sin(Math.PI * Math.min(1, p / 0.08)) * Math.exp(-p * 5.2);
  const freq = p < 0.45 ? 1046.5 : 1318.5;
  return (Math.sin(2 * Math.PI * freq * t) * 0.7 + Math.sin(2 * Math.PI * freq * 2 * t) * 0.15) * env * 0.25;
});

// Subtle ascending transfer whoosh-blip (A5 -> D6)
writeWavFile(path.join(SOUNDS_DIR, 'transfer.wav'), 155, (t, p) => {
  const env = Math.sin(Math.PI * Math.min(1, p / 0.1)) * Math.exp(-p * 4.5);
  const freq = 880 + (1174.66 - 880) * p;
  return Math.sin(2 * Math.PI * freq * t) * env * 0.22;
});

// Soft low muted delete tick (E4 -> C4)
writeWavFile(path.join(SOUNDS_DIR, 'delete.wav'), 105, (t, p) => {
  const env = Math.sin(Math.PI * Math.min(1, p / 0.08)) * Math.exp(-p * 6.5);
  const freq = 330 - 70 * p;
  return Math.sin(2 * Math.PI * freq * t) * env * 0.24;
});

console.log('Generated PNG icons and WAV sound effects in assets/.');
