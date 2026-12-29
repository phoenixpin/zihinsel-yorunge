/* Çalıştırma (macOS): node tools/uydu.js calisma-klasoru
   Yükselince görünen yeryüzü katmanlarını hazırlar. Uydu görüntülerini indirir, atış yerini ortaya
   alan ve uzaklıkları koruyan (eşit uzaklıklı azimutal) bir haritaya çevirir ve assets/textures/uydu
   içine yazar. Üst kuzey, sağ doğudur; sahnede +x doğu, −z kuzeydir.
   Tek bir gezegen için: node tools/uydu.js calisma-klasoru dunya */
const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const work = process.argv[2] || '.', out = path.join(__dirname, '..', 'assets', 'textures', 'uydu');
const EOX = b => `https://tiles.maps.eox.at/wms?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&LAYERS=s2cloudless&STYLES=&SRS=EPSG:4326&FORMAT=image/jpeg&${b}`;
const USGS = (map, layer) => b => `https://planetarymaps.usgs.gov/cgi-bin/mapserv?map=${map}&SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&LAYERS=${layer}&STYLES=&SRS=EPSG:4326&FORMAT=image/jpeg&${b}`;
// levels: [katmanın yarı genişliği (km), piksel]
const YER = {
  dunya: { lat: 50.458575, lon: 16.335374, R: 6371, src: EOX, levels: [[1.6, 512], [8, 1536], [40, 2048], [200, 2048], [1200, 1024]] },
  mars: { lat: -13.9, lon: -71.4, R: 3389.5, src: USGS('/maps/mars/mars_simp_cyl.map', 'MDIM21_color'), levels: [[50, 512], [250, 1024], [900, 1024]] },
  ay: { lat: 20.19, lon: 30.77, R: 1737.4, src: USGS('/maps/earth/moon_simp_cyl.map', 'LROC_WAC'), levels: [[40, 768], [200, 1024], [650, 1024]] }
};
const RAD = Math.PI / 180;
function bmp(file) {
  const b = fs.readFileSync(file), off = b.readUInt32LE(10), w = b.readInt32LE(18), h0 = b.readInt32LE(22), n = b.readUInt16LE(28) / 8, h = Math.abs(h0), row = Math.ceil(w * n / 4) * 4;
  return { w, h, at: (x, y, k) => b[off + (h0 > 0 ? h - 1 - y : y) * row + x * n + 2 - k] };
}
function save(file, n, px) {
  const row = Math.ceil(n * 3 / 4) * 4, b = Buffer.alloc(54 + row * n);
  b.write('BM'); b.writeUInt32LE(b.length, 2); b.writeUInt32LE(54, 10); b.writeUInt32LE(40, 14); b.writeInt32LE(n, 18); b.writeInt32LE(-n, 22); b.writeUInt16LE(1, 26); b.writeUInt16LE(24, 28);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let k = 0; k < 3; k++) b[54 + y * row + x * 3 + 2 - k] = px[(y * n + x) * 3 + k];
  fs.writeFileSync(file, b);
}
fs.mkdirSync(out, { recursive: true });
for (const [name, P] of Object.entries(YER)) if (!process.argv[3] || process.argv[3] === name) P.levels.forEach(([half, n], i) => {
  const f1 = P.lat * RAD, l1 = P.lon * RAD, c = half * 1.4143 / P.R;
  // Kareyi içine alan enlem ve boylam aralığı
  const latMax = Math.min(89, P.lat + c / RAD), latMin = Math.max(-89, P.lat - c / RAD);
  const dl = Math.asin(Math.min(1, Math.sin(c) / Math.cos(Math.max(Math.abs(latMax), Math.abs(latMin)) * RAD * 0.999))) / RAD * 1.02;
  const W = n > 1024 ? 4096 : 2048, H = W, box = `BBOX=${P.lon - dl},${latMin},${P.lon + dl},${latMax}&WIDTH=${W}&HEIGHT=${H}`, base = path.join(work, `${name}${i}`);
  if (!fs.existsSync(base + '.bmp')) {
    execFileSync('curl', ['-s', '-f', '-m', '120', '--retry', '8', '--retry-all-errors', '-A', 'Mozilla/5.0 (generic asset fetch)', '-o', base + '.jpg', P.src(box)]);
    execFileSync('sips', ['-s', 'format', 'bmp', base + '.jpg', '--out', base + '.bmp'], { stdio: 'ignore' });
  }
  const img = bmp(base + '.bmp'), px = new Uint8Array(n * n * 3), SS = 2;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const sum = [0, 0, 0];
    for (let a = 0; a < SS * SS; a++) {
      const e = ((x + (a % SS + 0.5) / SS) / n * 2 - 1) * half, s = (1 - (y + ((a / SS | 0) + 0.5) / SS) / n * 2) * half;
      const r = Math.hypot(e, s) || 1e-9, d = r / P.R, sd = Math.sin(d), cd = Math.cos(d);
      const lat = Math.asin(cd * Math.sin(f1) + s * sd * Math.cos(f1) / r), lon = l1 + Math.atan2(e * sd, r * Math.cos(f1) * cd - s * Math.sin(f1) * sd);
      const u = Math.max(0, Math.min(W - 1.001, (lon / RAD - P.lon + dl) / (2 * dl) * W - 0.5)), v = Math.max(0, Math.min(H - 1.001, (latMax - lat / RAD) / (latMax - latMin) * H - 0.5));
      const ix = u | 0, iy = v | 0, fx = u - ix, fy = v - iy;
      for (let k = 0; k < 3; k++) sum[k] += (img.at(ix, iy, k) * (1 - fx) + img.at(ix + 1, iy, k) * fx) * (1 - fy) + (img.at(ix, iy + 1, k) * (1 - fx) + img.at(ix + 1, iy + 1, k) * fx) * fy;
    }
    for (let k = 0; k < 3; k++) px[(y * n + x) * 3 + k] = Math.round(sum[k] / (SS * SS));
  }
  // Mars mozaiğinde güneşe bakan yamaçlar beyaza patlar, kar gibi durur: parlaklık kısılıp yüzeyin rengine çekilir.
  if (name === 'mars') for (let q = 0; q < px.length; q += 3) {
    const l = (px[q] + px[q + 1] + px[q + 2]) / 3, over = Math.max(0, l - 105);
    if (!over) continue;
    const to = 105 + over * 0.3, k = Math.min(1, over / 45), hue = [1.27, 0.90, 0.83];
    for (let c = 0; c < 3; c++) px[q + c] = Math.round(px[q + c] * to / l * (1 - k) + hue[c] * to * k);
  }
  save(base + '-harita.bmp', n, px);
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', n > 1024 ? '54' : '66', base + '-harita.bmp', '--out', path.join(out, `${name}${i}.jpg`)], { stdio: 'ignore' });
  const mean = [0, 1, 2].map(k => { let t = 0; for (let q = k; q < px.length; q += 3) t += px[q]; return Math.round(t / n / n); });
  console.log(name + i, half + ' km', n, 'ortalama', mean.join(','));
});
