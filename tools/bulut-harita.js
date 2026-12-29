/* Çalıştırma (macOS): node tools/bulut-harita.js calisma-klasoru
   Gerçek bulut dağılımını hazırlar: NASA'nın VIIRS uydu görüntüsünden (19 Ağustos 2023) yalnızca
   bulutları ayırır, atış yerini ortaya alan haritaya çevirir ve assets/textures/uydu/bulut0-1.jpg
   dosyalarına yazar. Koyu yer bulutsuz, beyaz yer en kalın buluttur. Üst kuzey, sağ doğudur. */
const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const work = process.argv[2] || '.', out = path.join(__dirname, '..', 'assets', 'textures', 'uydu');
const LAT = 50.458575, LON = 16.335374, R = 6371, RAD = Math.PI / 180, GUN = '2023-08-19';
const src = (b, w, h) => `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&LAYERS=VIIRS_SNPP_CorrectedReflectance_TrueColor&STYLES=&SRS=EPSG:4326&BBOX=${b}&WIDTH=${w}&HEIGHT=${h}&FORMAT=image/jpeg&TIME=${GUN}`;
const get = (url, file) => {
  if (!fs.existsSync(file + '.bmp')) {
    execFileSync('curl', ['-s', '-f', '-m', '60', '--retry', '4', '--retry-all-errors', '-A', 'Mozilla/5.0 (generic asset fetch)', '-o', file + '.jpg', url]);
    execFileSync('sips', ['-s', 'format', 'bmp', file + '.jpg', '--out', file + '.bmp'], { stdio: 'ignore' });
  }
  const b = fs.readFileSync(file + '.bmp'), off = b.readUInt32LE(10), w = b.readInt32LE(18), h0 = b.readInt32LE(22), n = b.readUInt16LE(28) / 8, h = Math.abs(h0), row = Math.ceil(w * n / 4) * 4;
  // Bulut beyazdır: en koyu kanalı bile parlaktır. Orman, tarla ve denizin en koyu kanalı koyudur.
  const v = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = off + (h0 > 0 ? h - 1 - y : y) * row + x * n; v[y * w + x] = Math.max(0, Math.min(1, (Math.min(b[q], b[q + 1], b[q + 2]) - 78) / 150)); }
  return { w, h, v };
};
for (const [i, half, n, W] of [[0, 160, 1024, 2048], [1, 1200, 1536, 3072]]) {
  const f1 = LAT * RAD, l1 = LON * RAD, c = half * 1.4143 / R, latMax = LAT + c / RAD, latMin = LAT - c / RAD;
  const dl = Math.asin(Math.sin(c) / Math.cos(latMax * RAD)) / RAD * 1.02, H = Math.round(W * (latMax - latMin) / (2 * dl));
  const img = get(src([LON - dl, latMin, LON + dl, latMax].map(x => x.toFixed(4)).join(','), W, H), path.join(work, 'bulut' + i));
  const row = Math.ceil(n * 3 / 4) * 4, b = Buffer.alloc(54 + row * n); let sum = 0;
  b.write('BM'); b.writeUInt32LE(b.length, 2); b.writeUInt32LE(54, 10); b.writeUInt32LE(40, 14); b.writeInt32LE(n, 18); b.writeInt32LE(-n, 22); b.writeUInt16LE(1, 26); b.writeUInt16LE(24, 28);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const e = ((x + 0.5) / n * 2 - 1) * half, s = (1 - (y + 0.5) / n * 2) * half, r = Math.hypot(e, s) || 1e-9, d = r / R, sd = Math.sin(d), cd = Math.cos(d);
    const lat = Math.asin(cd * Math.sin(f1) + s * sd * Math.cos(f1) / r) / RAD, lon = (l1 + Math.atan2(e * sd, r * Math.cos(f1) * cd - s * Math.sin(f1) * sd)) / RAD;
    const u = Math.max(0, Math.min(img.w - 1.001, (lon - LON + dl) / (2 * dl) * img.w - 0.5)), v = Math.max(0, Math.min(img.h - 1.001, (latMax - lat) / (latMax - latMin) * img.h - 0.5));
    const ix = u | 0, iy = v | 0, fx = u - ix, fy = v - iy, at = (a, k) => img.v[(iy + k) * img.w + ix + a];
    const g = (at(0, 0) * (1 - fx) + at(1, 0) * fx) * (1 - fy) + (at(0, 1) * (1 - fx) + at(1, 1) * fx) * fy;
    sum += g; b.fill(Math.round(g * 255), 54 + y * row + x * 3, 54 + y * row + x * 3 + 3);
  }
  const bmp = path.join(work, `bulut${i}-harita.bmp`); fs.writeFileSync(bmp, b);
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '55', bmp, '--out', path.join(out, `bulut${i}.jpg`)], { stdio: 'ignore' });
  console.log('bulut' + i, half + ' km', n, 'ortalama', (sum / n / n).toFixed(2));
}
