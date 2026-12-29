/* Çalıştırma: node tools/gezegen-gok.js ay|mars cikti.bmp
   Ay ve Mars için ufuk panoraması üretir (gok.jpg ile aynı açıklık ve yön: 4096 × 1156 piksel).
   Yapay bir arazi hesaplanır; her sütunda yakından uzağa gidilerek görünen yamaçlar güneşe göre
   gölgelenir. Çıktı BMP'dir; JPG'ye çevirmek için: sips -s format jpeg cikti.bmp --out ay_gok.jpg */
const fs = require('node:fs');
const [, , kind = 'ay', out = kind + '.bmp'] = process.argv;
const W = 4096, H = 1156, SS = 2;                    // SS: kenar yumuşatma için örnek çarpanı
const TURN = 0.6 * 2 * Math.PI - Math.PI / 2;        // ortam.js ile aynı: güneş +z yönünde
const K = {
  ay: { sun: 32, relief: 1500, from: 1800, to: 9000, eye: 2, haze: 0, ground: [0.235, 0.228, 0.215], crater: 1 },
  mars: { sun: 48, relief: 620, from: 1500, to: 8000, eye: 2, haze: 1 / 9000, ground: [0.42, 0.205, 0.105], crater: 0.25 }
}[kind];
const E = K.sun * Math.PI / 180, SUN = [0, Math.sin(E), Math.cos(E)];
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const hash = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * f * (f * (f * 6 - 15) + 10), v = g * g * g * (g * (g * 6 - 15) + 10);
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v) * 2 - 1;
}
function fbm(x, y, n, gain = 0.5) { let s = 0, a = 0.5; for (let k = 0; k < n; k++) { s += a * noise(x, y); const t = x * 1.62 + y * 1.18; y = y * 1.62 - x * 1.18; x = t; a *= gain; } return s; }
function craters(x, y, a, chance) {
  const i = Math.floor(x / a), j = Math.floor(y / a); let h = 0;
  for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) {
    const c = i + p, d = j + q;
    if (hash(c + 71, d) > chance) continue;
    const R = a * (0.1 + 0.32 * hash(c, d + 19)), L = Math.hypot(x - (c + 0.2 + 0.6 * hash(c + 5, d)) * a, y - (d + 0.2 + 0.6 * hash(c, d + 5)) * a) / R;
    if (L < 3) h += R * 0.2 * (L < 1 ? L * L * 1.25 - 1 : 0.25 * Math.exp(-(L - 1) * 3));
  }
  return h;
}
function height(x, y, n) {
  const r = Math.hypot(x, y), rise = smooth(K.from, K.to, r);
  let h = fbm(x / 900, y / 900, n) * mix(3, 40, smooth(200, 3000, r));
  if (rise > 0) {
    const m = fbm(x / 5200 + 7.3, y / 5200 - 2.1, n + 2, kind === 'ay' ? 0.4 : 0.5) + 0.16; // Ay'ın dağları yuvarlak hatlıdır
    h += kind === 'ay' ? K.relief * rise * Math.max(0, m) * 1.5
      // Mars: üstü düz, yamacı dik masa dağları
      : K.relief * rise * (smooth(0.02, 0.17, m) * 0.62 + smooth(0.24, 0.34, m) * 0.38 + fbm(x / 420, y / 420, 5) * 0.09);
  }
  if (K.crater) h += K.crater * (craters(x, y, 90, 0.5) + craters(x, y, 420, 0.45) + (r > 900 ? craters(x, y, 1700, 0.35) : 0)) * smooth(30, 160, r);
  return h;
}
const sky = e => {                                   // e: ufuktan yükseklik (radyan)
  if (kind === 'ay') return [0, 0, 0];
  const t = Math.pow(Math.max(0, e) / (Math.PI / 2), 0.55);
  return [mix(0.63, 0.245, t), mix(0.40, 0.135, t), mix(0.225, 0.072, t)];
};
const w = W * SS, h = H * SS, buf = new Float32Array(W * H * 3), rowOf = e => (0.5 - e / Math.PI) * 2048 * SS;
for (let cx = 0; cx < w; cx++) {
  const b = (cx + 0.5) / w * 2 * Math.PI - TURN, dx = Math.cos(b), dz = Math.sin(b), col = cx / SS | 0;
  let low = h;                                       // bu satırın altı doldu
  const put = (row, c) => { const o = ((row / SS | 0) * W + col) * 3; for (let k = 0; k < 3; k++) buf[o + k] += c[k] / (SS * SS); };
  for (let r = 7; r < 15000 && low > 0; r *= 1.0035) {
    const x = dx * r, z = dz * r, n = r < 400 ? 4 : 7, y = height(x, z, n);
    const row = Math.max(0, Math.ceil(rowOf(Math.atan2(y - K.eye, r))));
    if (row >= low) continue;
    const d = Math.max(0.6, r * 0.004), nx = (y - height(x + d, z, n)) / d, nz = (y - height(x, z + d, n)) / d, L = Math.hypot(nx, 1, nz);
    let light = Math.max(0, (nx * SUN[0] + SUN[1] + nz * SUN[2]) / L) / SUN[1];
    light = Math.pow(light, 0.8) * (0.9 + 0.22 * fbm(x / 37, z / 37, 5) + 0.12 * fbm(x / 600, z / 600, 4));
    const far = 1 - Math.exp(-r * K.haze), s = sky(0);
    const c = K.ground.map((g, k) => mix(g * light, s[k], far));
    for (let k = row; k < low; k++) put(k, c);
    low = row;
  }
  for (let k = 0; k < low; k++) {
    const e = (0.5 - (k + 0.5) / (2048 * SS)) * Math.PI, c = sky(e).slice();
    const cos = Math.cos(e) * dz * SUN[2] + Math.sin(e) * SUN[1], a = Math.acos(Math.min(1, cos)) * 180 / Math.PI;
    const disc = a < 0.35 ? 8 : 0;
    const glow = kind === 'ay' ? 0.9 * Math.exp(-a * 1.6) + 0.05 * Math.exp(-a / 5) : 0.8 * Math.exp(-a / 1.6) + 0.2 * Math.exp(-a / 11);
    const tint = kind === 'ay' ? [1, 0.98, 0.94] : [0.95, 0.97, 1];
    put(k, c.map((v, q) => v + tint[q] * (glow + disc)));
  }
}
const row = W * 3, img = Buffer.alloc(54 + row * H);
img.write('BM'); img.writeUInt32LE(img.length, 2); img.writeUInt32LE(54, 10); img.writeUInt32LE(40, 14);
img.writeInt32LE(W, 18); img.writeInt32LE(-H, 22); img.writeUInt16LE(1, 26); img.writeUInt16LE(24, 28);
const srgb = v => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(Math.min(1, v), 1 / 2.4) - 0.055));
for (let i = 0; i < W * H; i++) for (let k = 0; k < 3; k++) img[54 + i * 3 + 2 - k] = srgb(buf[i * 3 + k] * (1 + 0.012 * (hash(i, k) - 0.5))); // hafif kumlanma, gökte bant oluşmasın
fs.writeFileSync(out, img);
