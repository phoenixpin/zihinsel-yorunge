/* Çalıştırma: node tools/doku.js <kaynak klasörü>
   İndirilen dokuları (kaynakları KAYNAK.md'de) sitenin kullandığı boya ve biçime getirir, assets/textures/ içine yazar:
     tahta.jpg, tahta_n.jpg   iskele kalasları: renk ve normal
     metal.jpg, boya.jpg      galvanizin ton farkı; boyanın sağlam (ak) ve kalkmış (kara) yerleri
     beton.jpg                atış dairesinin betonu (yalnızca ton)
     kaya.jpg, kaya_n.jpg     taranmış dört taş, 2x2 karelik tek görselde: renk (gölgelik payıyla) ve cisim uzayında normal
     kaya.bin                 taşların biçimi: kubbe üzerindeki 33x33 noktanın merkeze uzaklığı (taş başına 1 bayt)
   Sonra: node tools/gorsel-gom.js */
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), { execFileSync } = require('node:child_process');
const from = process.argv[2], out = path.join(__dirname, '..', 'assets', 'textures'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'doku-'));
const mix = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lin = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), srgb = v => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

// JPG'yi okur: at(u, v) çift doğrusal örnek (0-1, kenarda sarar), v = 0 üst satır
function image(file, size) {
  const bmp = path.join(tmp, path.basename(file) + '.bmp');
  execFileSync('sips', [...(size ? ['-Z', String(size)] : []), '-s', 'format', 'bmp', path.join(from, file), '--out', bmp], { stdio: 'ignore' });
  const b = fs.readFileSync(bmp), off = b.readUInt32LE(10), w = b.readInt32LE(18), h0 = b.readInt32LE(22), n = b.readUInt16LE(28) / 8, h = Math.abs(h0), row = Math.ceil(w * n / 4) * 4;
  const px = (x, y) => { const p = off + (h0 > 0 ? h - 1 - y : y) * row + x * n; return [b[p + 2] / 255, b[p + 1] / 255, b[p] / 255]; };
  const at = (u, v) => {
    const x = (u - Math.floor(u)) * w - 0.5, y = (v - Math.floor(v)) * h - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), a = x - x0, c = y - y0, q = (i, j) => px((i + w) % w, (j + h) % h);
    const [p, r, s, t] = [q(x0, y0), q(x0 + 1, y0), q(x0, y0 + 1), q(x0 + 1, y0 + 1)];
    return p.map((_, k) => mix(mix(p[k], r[k], a), mix(s[k], t[k], a), c));
  };
  return { w, h, px, at };
}
function save(name, n, paint, quality) {
  const row = Math.ceil(n * 3 / 4) * 4, b = Buffer.alloc(54 + row * n); // 24 bit BMP, alttan yukarı
  b.write('BM'); b.writeUInt32LE(b.length, 2); b.writeUInt32LE(54, 10); b.writeUInt32LE(40, 14); b.writeInt32LE(n, 18); b.writeInt32LE(n, 22); b.writeUInt16LE(1, 26); b.writeUInt16LE(24, 28);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const c = paint(x, y), p = 54 + (n - 1 - y) * row + x * 3; for (let k = 0; k < 3; k++) b[p + k] = Math.round(clamp(c[2 - k]) * 255); }
  const bmp = path.join(tmp, name + '.bmp'), jpg = path.join(out, name + '.jpg');
  fs.writeFileSync(bmp, b);
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', String(quality), bmp, '--out', jpg], { stdio: 'ignore' });
  console.log(name, n, (fs.statSync(jpg).size / 1024).toFixed(0) + ' KB');
}
const grey = c => c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1;

// ---- ahşap: yağmur ve güneş görmüş kalas; rengi biraz grileştirilir ----
{
  const wood = image('brown_planks_09_diffuse.jpg'), ao = image('brown_planks_09_ao.jpg');
  save('tahta', 1024, (x, y) => { const c = wood.px(x, y), a = ao.px(x, y)[0], g = grey(c); return c.map(v => mix(g * 1.02, v, 0.78) * mix(0.75, 1, a) * 1.06); }, 70);
  const n = image('brown_planks_09_nor_gl.jpg', 512);
  save('tahta_n', 512, (x, y) => n.px(x, y), 78);
}
// ---- metal ve boya ----
{
  const m = image('Metal041A/Metal041A_1K-JPG_Color.jpg', 512), r = image('Metal041A/Metal041A_1K-JPG_Roughness.jpg', 512);
  let a = 0, b = 0; for (let y = 0; y < 512; y += 4) for (let x = 0; x < 512; x += 4) { a += grey(m.px(x, y)) / 16384; b += r.px(x, y)[0] / 16384; }
  // Galvanizin buğulu lekeleri: renk ve pürüz birlikte, ortalaması 0,5
  save('metal', 512, (x, y) => { const v = 0.5 + (grey(m.px(x, y)) - a) * 2.6 - (r.px(x, y)[0] - b) * 2.4; return [v, v, v]; }, 66);
  const chip = image('PaintedMetal004/PaintedMetal004_1K-JPG_Metalness.jpg'), scr = image('PaintedMetal004/PaintedMetal004_1K-JPG_Roughness.jpg');
  // Ak: boya sağlam, gri: çizik, kara: metal çıkmış
  save('boya', 1024, (x, y) => { const v = 1 - Math.max(chip.px(x, y)[0], clamp((scr.px(x, y)[0] - 0.13) * 1.5, 0, 0.55)); return [v, v, v]; }, 52);
  const c = image('concrete_floor_worn_001_diffuse.jpg'), cao = image('concrete_floor_worn_001_ao.jpg');
  let mean = 0; for (let y = 0; y < 1024; y += 8) for (let x = 0; x < 1024; x += 8) mean += grey(c.px(x, y)) / 16384;
  save('beton', 1024, (x, y) => { const v = 0.5 + (grey(c.px(x, y)) - mean) * 2.1 - (1 - cao.px(x, y)[0]) * 0.35; return [v, v, v]; }, 50);
}

// ---- kayalar ----
/* Kubbe: karenin (a, b) noktası (−1..1) yarım küredeki bir yöne karşılık gelir; karenin kenarı ufuk çizgisidir. */
const dome = (a, b) => { const x = (a + b) / 2, z = (a - b) / 2, y = 1 - Math.abs(x) - Math.abs(z), L = Math.hypot(x, y, z); return [x / L, y / L, z / L]; };
const flat = ([x, y, z]) => { const s = Math.abs(x) + Math.abs(y) + Math.abs(z), p = x / s, q = z / s; return [p + q, p - q]; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const TUR = { 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, BOY = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const N = 512, G = 33, TASLAR = ['02', '04', '06', '07'];
const rocks = TASLAR.map(id => {
  const dir = path.join(from, 'moon_rock_' + id), json = JSON.parse(fs.readFileSync(path.join(dir, `moon_rock_${id}.gltf`))), bin = fs.readFileSync(path.join(dir, json.buffers[0].uri));
  const acc = i => { const a = json.accessors[i], v = json.bufferViews[a.bufferView], C = TUR[a.componentType], n = BOY[a.type], at = (v.byteOffset || 0) + (a.byteOffset || 0); return new C(Uint8Array.from(bin.subarray(at, at + a.count * n * C.BYTES_PER_ELEMENT)).buffer); };
  const a = json.meshes[0].primitives[0], P = acc(a.attributes.POSITION), M = acc(a.attributes.NORMAL), U = acc(a.attributes.TEXCOORD_0), I = acc(a.indices);
  const map = k => image(`moon_rock_${id}/textures/moon_rock_${id}_${k}_1k.jpg`), diff = map('diff'), nor = map('nor_gl'), arm = map('arm');
  let lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); }
  const mid = [(lo[0] + hi[0]) / 2, mix(lo[1], hi[1], 0.12), (lo[2] + hi[2]) / 2], span = Math.max(hi[0] - lo[0], hi[2] - lo[2]) / 2, v3 = i => [P[i * 3] - mid[0], P[i * 3 + 1] - mid[1], P[i * 3 + 2] - mid[2]].map(v => v / span);
  const far = new Float32Array(N * N), colour = new Float32Array(N * N * 3), normal = new Float32Array(N * N * 3);
  for (let t = 0; t < I.length; t += 3) {
    const [i, j, k] = [I[t], I[t + 1], I[t + 2]], A = v3(i), B = v3(j), C = v3(k), e1 = sub(B, A), e2 = sub(C, A), n = cross(e1, e2);
    if (Math.max(A[1], B[1], C[1]) < -0.02) continue;
    // Üçgenin karedeki yeri; kubbenin altına taşan köşe ufka çekilir.
    const q = [A, B, C].map(p => flat([p[0], Math.max(p[1], 0), p[2]])), pad = 3, X = q.map(p => (p[0] + 1) / 2 * N), Y = q.map(p => (p[1] + 1) / 2 * N);
    const cut = Math.min(A[1], B[1], C[1]) < 0 ? 40 : pad, x0 = clamp(Math.floor(Math.min(...X)) - cut, 0, N - 1), x1 = clamp(Math.ceil(Math.max(...X)) + cut, 0, N - 1), y0 = clamp(Math.floor(Math.min(...Y)) - cut, 0, N - 1), y1 = clamp(Math.ceil(Math.max(...Y)) + cut, 0, N - 1);
    const du1 = U[j * 2] - U[i * 2], dv1 = U[j * 2 + 1] - U[i * 2 + 1], du2 = U[k * 2] - U[i * 2], dv2 = U[k * 2 + 1] - U[i * 2 + 1], det = du1 * dv2 - du2 * dv1 || 1e-12;
    const T = unit(e1.map((v, m) => (v * dv2 - e2[m] * dv1) / det)), S = unit(e1.map((v, m) => (e2[m] * du1 - v * du2) / det)); // S: v'nin arttığı yön (görselde aşağı)
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const d = dome((x + 0.5) / N * 2 - 1, (y + 0.5) / N * 2 - 1), p = cross(d, e2), D = dot(e1, p);
      if (Math.abs(D) < 1e-12) continue;
      const s = [-A[0], -A[1], -A[2]], u = dot(s, p) / D, r = cross(s, e1), v = dot(d, r) / D, L = dot(e2, r) / D, slack = 0.004;
      if (u < -slack || v < -slack || u + v > 1 + slack || L <= far[y * N + x]) continue;
      const w = 1 - u - v, tu = U[i * 2] * w + U[j * 2] * u + U[k * 2] * v, tv = U[i * 2 + 1] * w + U[j * 2 + 1] * u + U[k * 2 + 1] * v, o = (y * N + x) * 3;
      const c = diff.at(tu, tv), ao = arm.at(tu, tv)[0], m = nor.at(tu, tv).map(q => q * 2 - 1), ns = unit([0, 1, 2].map(q => M[i * 3 + q] * w + M[j * 3 + q] * u + M[k * 3 + q] * v));
      const full = unit([0, 1, 2].map(q => T[q] * m[0] - S[q] * m[1] + ns[q] * m[2])); // GL normalinin yeşili görselde yukarıyı gösterir
      far[y * N + x] = L;
      for (let q = 0; q < 3; q++) { colour[o + q] = lin(c[q]) * mix(0.35, 1, ao); normal[o + q] = full[q]; }
    }
  }
  // Işının hiç değmediği yerler (taranmamış taban) komşularından doldurulur.
  for (let pass = 0; pass < 600; pass++) {
    const fill = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (far[y * N + x]) continue;
      let c = 0, L = 0; const s = [0, 0, 0, 0, 0, 0];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = x + dx, j = y + dy; if (i < 0 || j < 0 || i >= N || j >= N || !far[j * N + i]) continue; c++; L += far[j * N + i]; for (let q = 0; q < 3; q++) { s[q] += colour[(j * N + i) * 3 + q]; s[q + 3] += normal[(j * N + i) * 3 + q]; } }
      if (c) fill.push([y * N + x, L / c, s.map(v => v / c)]);
    }
    if (!fill.length) break;
    for (const [i, L, s] of fill) { far[i] = L; for (let q = 0; q < 3; q++) { colour[i * 3 + q] = s[q]; normal[i * 3 + q] = s[q + 3]; } }
  }
  let mean = 0; for (let i = 0; i < N * N; i++) mean += (colour[i * 3] * 0.3 + colour[i * 3 + 1] * 0.6 + colour[i * 3 + 2] * 0.1) / N / N;
  console.log('kaya', id, 'ortalama', mean.toFixed(3), 'en uzak', Math.max(...far.filter((_, i) => i % 7 === 0)).toFixed(2));
  return { far, colour, normal, mean };
});
const tile = (x, y) => [rocks[(x >= N ? 1 : 0) + (y >= N ? 2 : 0)], (y % N) * N + (x % N)];
// Renk, taşın ortalamasına bölünür (0,5'e yakın); gezegenin tonu sahnede verilir. Doku doğrusal değil, sRGB saklanır.
save('kaya', 1024, (x, y) => { const [r, i] = tile(x, y); return [0, 1, 2].map(q => srgb(clamp(r.colour[i * 3 + q] / r.mean * 0.32))); }, 66);
save('kaya_n', 1024, (x, y) => { const [r, i] = tile(x, y), n = unit([0, 1, 2].map(q => r.normal[i * 3 + q])); return n.map(v => v / 2 + 0.5); }, 68);
const shape = Buffer.alloc(G * G * 4), MOST = 1.6;
rocks.forEach((r, k) => { for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
  let s = 0, c = 0; const x = i / (G - 1) * (N - 1), y = j / (G - 1) * (N - 1);
  for (let b = -5; b <= 5; b++) for (let a = -5; a <= 5; a++) { const p = Math.round(x + a), q = Math.round(y + b); if (p >= 0 && q >= 0 && p < N && q < N) { s += r.far[q * N + p]; c++; } }
  shape[(k * G * G) + j * G + i] = Math.round(clamp(s / c / MOST) * 255);
} });
fs.writeFileSync(path.join(out, 'kaya.bin'), shape);
fs.rmSync(tmp, { recursive: true });
