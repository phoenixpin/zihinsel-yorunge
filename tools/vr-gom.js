/* Çalıştırma: node tools/vr-gom.js   (önce gerekiyorsa node tools/eldiven.js)
   VR'daki el ve kumanda modellerini (assets/vr/*.glb) ve eldiven dokularını tek dosyada toplar: assets/vr/vr.js.
   Yalnızca VR gözlük takılıyken yüklenir (eller.js). Köşeler küçük tam sayılara çevrilir. */
const fs = require('node:fs'), path = require('node:path'), glb = require('./glb.js');
const dir = path.join(__dirname, '..', 'assets', 'vr'), read = f => glb(path.join(dir, f));
const b64 = list => Buffer.concat(list.map(a => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); return Buffer.concat([b, Buffer.alloc((4 - b.length % 4) % 4)]); })).toString('base64');
const SPAN = 0.25; // köşe konumlarının sığdığı aralık (m): ±SPAN
const small = (a, C, k) => C.from(a, v => Math.max(-k, Math.min(k, Math.round(v * k))));
// Yer, normal, doku koordinatı ve üçgenler; eller.js aynı sırayla okur.
const shape = (p, n, uv, idx) => [small(p.map(v => v / SPAN), Int16Array, 32767), small(n, Int8Array, 127), Uint16Array.from(uv, v => Math.max(0, Math.min(65535, Math.round(v * 65535)))), Uint16Array.from(idx)];
const num = a => Array.from(a, v => +v.toFixed(5));

// ---- eller: 25 eklemli iskelete bağlı yüzey ----
const hand = file => {
  const { json, acc } = read(file), a = json.meshes[0].primitives[0], at = a.attributes, skin = json.skins[0], W = acc(at.WEIGHTS_0);
  const p = Float32Array.from(acc(at.POSITION)), w = new Uint8Array(W.length);
  for (let i = 0; i < W.length; i += 4) { const s = W[i] + W[i + 1] + W[i + 2] + W[i + 3]; let left = 255; for (let k = 0; k < 4; k++) { w[i + k] = k === 3 ? left : Math.min(left, Math.round(W[i + k] / s * 255)); left -= w[i + k]; } }
  return { n: p.length / 3, t: acc(a.indices).length, ek: skin.joints.map(k => json.nodes[k].name), ters: num(acc(skin.inverseBindMatrices)),
    veri: b64([...shape(p, acc(at.NORMAL), acc(at.TEXCOORD_0), acc(a.indices)), Uint8Array.from(acc(at.JOINTS_0)), w]) };
};

// ---- kumandalar: gövde ile oynayan parçalar (tetik, yan tuş, çubuk, düğmeler) ----
const rotate = ([x, y, z, w], [a, b, c]) => { const t = [2 * (y * c - z * b), 2 * (z * a - x * c), 2 * (x * b - y * a)]; return [a + w * t[0] + y * t[2] - z * t[1], b + w * t[1] + z * t[0] - x * t[2], c + w * t[2] + x * t[1] - y * t[0]]; };
const PARCA = [['govde', /^controller_mesh$/, null], ['tetik', /^trigger$/, 'xr_standard_trigger_pressed'], ['yan', /^squeeze$/, 'xr_standard_squeeze_pressed'], ['cubuk', /^thumbstick$/, 'xr_standard_thumbstick_pressed'],
  ['alt', /^[ax]_button$/, /^[ax]_button_pressed/], ['ust', /^[by]_button$/, /^[by]_button_pressed/]];
const pad = side => {
  const { json, acc, image } = read(`kumanda-${side}.glb`), N = json.nodes, find = (q, end) => N.find(n => (q instanceof RegExp ? q.test(n.name) : n.name.startsWith(q)) && n.name.endsWith(end));
  fs.writeFileSync(path.join(dir, `kumanda-${side}.png`), image(0));
  return PARCA.map(([ad, mesh, move]) => {
    const node = N.find(n => mesh.test(n.name)), a = json.meshes[node.mesh].primitives[0], at = a.attributes, P = acc(at.POSITION), M = acc(at.NORMAL), p = new Float32Array(P.length), n = new Float32Array(P.length), s = node.scale || [1, 1, 1], t = node.translation || [0, 0, 0], r = node.rotation || [0, 0, 0, 1];
    for (let i = 0; i < P.length; i += 3) { p.set(rotate(r, [P[i] * s[0], P[i + 1] * s[1], P[i + 2] * s[2]]).map((v, k) => v + t[k]), i); n.set(rotate(r, [M[i], M[i + 1], M[i + 2]]), i); }
    const from = move && find(move, '_min'), to = move && find(move, '_max');
    return { ad, n: P.length / 3, t: acc(a.indices).length, ...(move && { p0: num(from.translation), r0: num(from.rotation), p1: num(to.translation), r1: num(to.rotation) }), veri: b64(shape(p, n, acc(at.TEXCOORD_0), acc(a.indices))) };
  });
};

const model = { aralik: SPAN, el: { left: hand('el-sol.glb'), right: hand('el-sag.glb') }, kumanda: { left: pad('sol'), right: pad('sag') } };
const maps = [...['arazi', 'uzay'].flatMap(n => ['', '-n', '-p'].map(k => `eldiven-${n}${k}.jpg`)), 'kumanda-sol.png', 'kumanda-sag.png'];
fs.writeFileSync(path.join(dir, 'vr.js'), '/* tools/vr-gom.js ile üretildi; elle değiştirme. Kaynaklar: assets/textures/KAYNAK.md */\n' +
  `self.VrModel = ${JSON.stringify(model)};\nself.Gorseller = Object.assign(self.Gorseller || {}, {\n` +
  maps.map(f => `  '${f.slice(0, -4)}': 'data:image/${f.endsWith('png') ? 'png' : 'jpeg'};base64,${fs.readFileSync(path.join(dir, f)).toString('base64')}'`).join(',\n') + `\n});\ndocument.dispatchEvent(new Event('vrmodel'));\n`);
console.log('vr.js', (fs.statSync(path.join(dir, 'vr.js')).size / 1024).toFixed(0), 'KB');
