/**
 * Generates the app icon and splash mark.
 *
 *   node tools/generate-brand-assets.mjs
 *
 * The assets are committed, so this only needs re-running when the mark or the
 * palette changes. It exists so those PNGs have a provenance: a binary blob in
 * a repository that nobody can regenerate is a liability, and this project had
 * no icon at all until an EAS build failed on the missing drawable.
 *
 * The mark is a QR finder pattern — the three corner squares every scanner
 * looks for first. It is the app's whole premise in one shape: one animal, one
 * ear tag, one digital identity.
 *
 * Written against `zlib` rather than an image library on purpose. Adding a
 * native image dependency to generate three static files would cost more than
 * the ~80 lines of PNG encoding below.
 */

import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(HERE, '..', 'apps', 'mobile', 'assets');

/** Tana Savanna green. */
const GREEN = [0x14, 0x66, 0x3f, 0xff];
const WHITE = [0xff, 0xff, 0xff, 0xff];
const CLEAR = [0x00, 0x00, 0x00, 0x00];

/* ------------------------------------------------------------------ *
 * PNG encoding
 * ------------------------------------------------------------------ */

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typeAndData));
  return Buffer.concat([length, typeAndData, crc]);
}

/** Encode an RGBA pixel buffer as a PNG. */
function encodePng(width, height, rgba) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bit depth
  header[9] = 6; // colour type: RGBA
  header[10] = 0; // deflate
  header[11] = 0; // adaptive filtering
  header[12] = 0; // no interlace

  // Each scanline is prefixed with its filter type. 0 (None) keeps this simple
  // and still compresses well, because the image is large flat colour.
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/* ------------------------------------------------------------------ *
 * The mark
 * ------------------------------------------------------------------ */

/** A 21x21 module grid — the size of a version-1 QR symbol. */
const GRID = 21;

/** The 7x7 finder pattern: ring, gap, solid centre. */
function isFinderModule(x, y) {
  const edge = x === 0 || x === 6 || y === 0 || y === 6;
  const centre = x >= 2 && x <= 4 && y >= 2 && y <= 4;
  return edge || centre;
}

/**
 * Which modules are filled.
 *
 * Three finders plus a fixed scatter that reads as data. The scatter is
 * hand-listed rather than random so the mark is identical on every run.
 */
function isFilled(col, row) {
  const finders = [
    [0, 0],
    [GRID - 7, 0],
    [0, GRID - 7],
  ];
  for (const [ox, oy] of finders) {
    const x = col - ox;
    const y = row - oy;
    if (x >= 0 && x < 7 && y >= 0 && y < 7) return isFinderModule(x, y);
  }

  const scatter = new Set([
    '9,9', '10,9', '12,9', '9,10', '11,10', '13,10',
    '10,11', '12,11', '14,11', '9,12', '11,12', '13,12',
    '15,13', '13,14', '16,14', '14,15', '12,16', '15,16',
    '17,15', '16,17', '18,16', '14,18', '17,19', '19,17',
    '9,15', '10,17', '11,19', '15,9', '17,10', '19,11',
  ]);
  return scatter.has(`${col},${row}`);
}

/**
 * Paint the mark.
 *
 * `inset` is the fraction of the canvas left as margin on each side — Android
 * adaptive icons crop aggressively, so their foreground needs a wide one.
 */
function render(size, background, foreground, inset) {
  const rgba = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i += 1) {
    rgba[i * 4] = background[0];
    rgba[i * 4 + 1] = background[1];
    rgba[i * 4 + 2] = background[2];
    rgba[i * 4 + 3] = background[3];
  }

  const drawable = size * (1 - inset * 2);
  const module = drawable / GRID;
  const origin = size * inset;

  for (let row = 0; row < GRID; row += 1) {
    for (let col = 0; col < GRID; col += 1) {
      if (!isFilled(col, row)) continue;

      const x0 = Math.round(origin + col * module);
      const y0 = Math.round(origin + row * module);
      const x1 = Math.round(origin + (col + 1) * module);
      const y1 = Math.round(origin + (row + 1) * module);

      for (let y = y0; y < y1; y += 1) {
        for (let x = x0; x < x1; x += 1) {
          if (x < 0 || y < 0 || x >= size || y >= size) continue;
          const i = (y * size + x) * 4;
          rgba[i] = foreground[0];
          rgba[i + 1] = foreground[1];
          rgba[i + 2] = foreground[2];
          rgba[i + 3] = foreground[3];
        }
      }
    }
  }

  return encodePng(size, size, rgba);
}

mkdirSync(OUT, { recursive: true });

const assets = [
  // Home-screen icon: full bleed, so the mark sits close to the edge.
  ['icon.png', render(1024, GREEN, WHITE, 0.14)],
  // Adaptive foreground: Android may crop to a circle, so keep well inside.
  ['adaptive-icon.png', render(1024, CLEAR, WHITE, 0.26)],
  // Splash mark: drawn on the green splash background, so transparent here.
  ['splash-icon.png', render(512, CLEAR, WHITE, 0.08)],
  // Favicon for the web build.
  ['favicon.png', render(64, GREEN, WHITE, 0.1)],
];

for (const [name, png] of assets) {
  writeFileSync(resolve(OUT, name), png);
  console.log(`${name.padEnd(20)} ${png.length} bytes`);
}
