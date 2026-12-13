// Genererar appikonerna (PNG) utan externa beroenden.
// Kör: npm run icons
// Ritar en enkel skivstång på mörk bakgrund. Ändra färger/former nedan om du vill.
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const BG = [15, 17, 21];
const BAR = [201, 206, 214];
const PLATE = [229, 72, 77];
const PLATE_SMALL = [240, 160, 60];

// Former i ett 512×512-koordinatsystem: [x1, y1, x2, y2, hörnradie, färg]
const SHAPES = [
  [88, 246, 424, 266, 6, BAR],
  [142, 150, 182, 362, 10, PLATE],
  [330, 150, 370, 362, 10, PLATE],
  [186, 190, 210, 322, 8, PLATE_SMALL],
  [302, 190, 326, 322, 8, PLATE_SMALL],
  [214, 236, 226, 276, 3, BAR],
  [286, 236, 298, 276, 3, BAR],
];

function inRoundRect(x, y, [x1, y1, x2, y2, r]) {
  if (x < x1 || x > x2 || y < y1 || y > y2) return false;
  const cx = Math.min(Math.max(x, x1 + r), x2 - r);
  const cy = Math.min(Math.max(y, y1 + r), y2 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

function colorAt(x, y) {
  for (let i = SHAPES.length - 1; i >= 0; i--) {
    const s = SHAPES[i];
    if (inRoundRect(x, y, s)) return s[5];
  }
  return BG;
}

function render(size) {
  const SS = 4; // supersampling för mjuka kanter
  const scale = 512 / size;
  const rows = [];
  for (let py = 0; py < size; py++) {
    const row = Buffer.alloc(1 + size * 4); // första byten = PNG-filtertyp 0
    for (let px = 0; px < size; px++) {
      const acc = [0, 0, 0];
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const c = colorAt((px + (sx + 0.5) / SS) * scale, (py + (sy + 0.5) / SS) * scale);
          acc[0] += c[0]; acc[1] += c[1]; acc[2] += c[2];
        }
      }
      const o = 1 + px * 4;
      row[o] = Math.round(acc[0] / (SS * SS));
      row[o + 1] = Math.round(acc[1] / (SS * SS));
      row[o + 2] = Math.round(acc[2] / (SS * SS));
      row[o + 3] = 255;
    }
    rows.push(row);
  }
  return encodePng(size, size, Buffer.concat(rows));
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePng(w, h, raw) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bitdjup
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">` +
  `<rect width="512" height="512" rx="96" fill="${hex(BG)}"/>` +
  SHAPES.map(([x1, y1, x2, y2, r, c]) => `<rect x="${x1}" y="${y1}" width="${x2 - x1}" height="${y2 - y1}" rx="${r}" fill="${hex(c)}"/>`).join('') +
  `</svg>`;

writeFileSync('public/icon-192.png', render(192));
writeFileSync('public/icon-512.png', render(512));
writeFileSync('public/apple-touch-icon.png', render(180));
writeFileSync('public/favicon.svg', svg);
console.log('Ikoner skapade i public/');
