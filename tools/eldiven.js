/* Çalıştırma: node tools/eldiven.js
   VR'daki ellerin eldiven dokularını üretir (assets/vr/eldiven-*.jpg). Doku, el modelinin (el-sag.glb)
   açılımına boyanır: her noktanın hangi parmağın neresinde olduğu iskeletten hesaplanır.
     arazi: Dünya'daki çalışma eldiveni; sırtı örgü, avucu ve parmak uçları lateks kaplı
     uzay: Mars ve Ay'daki uzay eldiveni; eklemleri körüklü, parmak uçları silikon
   Çıktı: renk, yüzey eğimi (-n) ve pürüzlülük (-p). */
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib'), { execFileSync } = require('node:child_process');
const dir = path.join(__dirname, '..', 'assets', 'vr'), W = 1024;
const { json, acc } = require('./glb.js')(path.join(dir, 'el-sag.glb'));
const prim = json.meshes[0].primitives[0], P = acc(prim.attributes.POSITION), N = acc(prim.attributes.NORMAL), UV = acc(prim.attributes.TEXCOORD_0), I = acc(prim.indices);
const JO = acc(prim.attributes.JOINTS_0), WE = acc(prim.attributes.WEIGHTS_0), skin = json.skins[0], IB = acc(skin.inverseBindMatrices), names = skin.joints.map(k => json.nodes[k].name);

// ---- küçük yardımcılar ----
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, ramp = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(...a), unit = a => { const l = len(a) || 1; return a.map(x => x / l); };
const hash = (x, y, z) => { let h = (Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483629)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k);
  const c = (a, b, d) => hash(i + a, j + b, k + d);
  return mix(mix(mix(c(0, 0, 0), c(1, 0, 0), u), mix(c(0, 1, 0), c(1, 1, 0), u), v), mix(mix(c(0, 0, 1), c(1, 0, 1), u), mix(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
const fbm = (p, s, n = 3) => { let a = 0, k = 0.5, t = 0; for (let i = 0; i < n; i++) { a += k * noise(p[0] * s + i * 17, p[1] * s, p[2] * s + i * 7); t += k; k *= 0.5; s *= 2.03; } return a / t; };

// ---- iskelet: eklemlerin yeri ve eksenleri (ters bağlama matrisinin tersi; döndürme + öteleme) ----
const bone = {};
names.forEach((n, k) => {
  const m = IB.subarray(k * 16, k * 16 + 16), X = [m[0], m[4], m[8]], Y = [m[1], m[5], m[9]], Z = [m[2], m[6], m[10]], t = [m[12], m[13], m[14]], s2 = dot(X, X);
  bone[n] = { x: unit(X), y: unit(Y), z: unit(Z), p: [0, 1, 2].map(i => -(X[i] * t[0] + Y[i] * t[1] + Z[i] * t[2]) / s2) };
});
const F = ['thumb', 'index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
const parts = f => (f === 'thumb' ? ['metacarpal', 'phalanx-proximal', 'phalanx-distal', 'tip'] : ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip']).map(p => bone[f + '-' + p]);
const chain = F.map(parts), wrist = bone.wrist;
const fingerOf = names.map(n => F.findIndex(f => n.startsWith(f)));

// ---- açılımın her noktası: yer, normal, parmak, ışık alma payı ----
const cell = new Int32Array(W * W).fill(-1), pos = new Float32Array(W * W * 3), nor = new Float32Array(W * W * 3), fin = new Int8Array(W * W).fill(-1), scale = new Float32Array(W * W), shade = new Float32Array(W * W).fill(1);
const vAO = new Float32Array(P.length / 3), v3 = (A, i) => [A[3 * i], A[3 * i + 1], A[3 * i + 2]];
{ // köşelerde çevre karartması: yarım küreye 48 ışın
  const T = []; for (let t = 0; t < I.length; t += 3) { const a = v3(P, I[t]), b = v3(P, I[t + 1]), c = v3(P, I[t + 2]); T.push([a, sub(b, a), sub(c, a)]); }
  const rays = []; for (let i = 0; i < 48; i++) { const y = 1 - 2 * (i + 0.5) / 48, r = Math.sqrt(1 - y * y), a = i * 2.39996; rays.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
  for (let i = 0; i < vAO.length; i++) {
    const o = v3(P, i), n = v3(N, i), s = o.map((x, k) => x + n[k] * 0.0012); let open = 0, all = 0;
    for (const d of rays) {
      const w = dot(d, n); if (w <= 0.05) continue; all += w; let hit = false;
      for (const [a, e, g] of T) {
        const h = [d[1] * g[2] - d[2] * g[1], d[2] * g[0] - d[0] * g[2], d[0] * g[1] - d[1] * g[0]], det = dot(e, h); if (Math.abs(det) < 1e-14) continue;
        const q = sub(s, a), u = dot(q, h) / det; if (u < 0 || u > 1) continue;
        const c = [q[1] * e[2] - q[2] * e[1], q[2] * e[0] - q[0] * e[2], q[0] * e[1] - q[1] * e[0]], v = dot(d, c) / det; if (v < 0 || u + v > 1) continue;
        const t = dot(g, c) / det; if (t > 1e-5 && t < 0.03) { hit = true; break; }
      }
      if (!hit) open += w;
    }
    vAO[i] = open / all;
  }
}
for (let t = 0; t < I.length; t += 3) {
  const q = [I[t], I[t + 1], I[t + 2]], [a, b, c] = q.map(i => [UV[2 * i] * W, UV[2 * i + 1] * W]), A = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
  if (!A) continue;
  const p = q.map(i => v3(P, i)), n = q.map(i => v3(N, i)), area = len([0, 1, 2].map(k => { const e = sub(p[1], p[0]), g = sub(p[2], p[0]); return e[(k + 1) % 3] * g[(k + 2) % 3] - e[(k + 2) % 3] * g[(k + 1) % 3]; }));
  const per = Math.sqrt(area / Math.abs(A)), votes = [0, 0, 0, 0, 0];
  for (const i of q) for (let k = 0; k < 4; k++) { const f = fingerOf[JO[4 * i + k]]; if (f >= 0) votes[f] += WE[4 * i + k]; }
  const best = votes.indexOf(Math.max(...votes)), f = votes[best] > 0.6 ? best : -1;
  for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); y <= Math.min(W - 1, Math.max(a[1], b[1], c[1])); y++) for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))); x <= Math.min(W - 1, Math.max(a[0], b[0], c[0])); x++) {
    const X = x + 0.5, Y = y + 0.5, u = ((b[0] - X) * (c[1] - Y) - (c[0] - X) * (b[1] - Y)) / A, v = ((c[0] - X) * (a[1] - Y) - (a[0] - X) * (c[1] - Y)) / A, w = 1 - u - v;
    if (u < -0.02 || v < -0.02 || w < -0.02) continue;
    const o = y * W + x; cell[o] = t; fin[o] = f; scale[o] = per;
    for (let k = 0; k < 3; k++) { pos[3 * o + k] = u * p[0][k] + v * p[1][k] + w * p[2][k]; nor[3 * o + k] = u * n[0][k] + v * n[1][k] + w * n[2][k]; }
    shade[o] = u * vAO[q[0]] + v * vAO[q[1]] + w * vAO[q[2]];
  }
}

/* Noktanın eldivendeki yeri. s: boyuna uzaklık (m; parmakta kök eklemden uca), e: yanlamasına uzaklık,
   up: sırta bakma payı (-1 avuç, 1 sırt), joints: parmak eklemlerinin s değerleri, end: parmağın boyu */
function place(o) {
  const p = [pos[3 * o], pos[3 * o + 1], pos[3 * o + 2]], n = unit([nor[3 * o], nor[3 * o + 1], nor[3 * o + 2]]), f = fin[o];
  const hand = { s: -dot(sub(p, wrist.p), wrist.z), e: dot(sub(p, wrist.p), wrist.x) };
  if (f < 0) return { p, n, f, ...hand, hand, up: dot(n, wrist.y), joints: [], end: 1 };
  const c = chain[f]; let s = 0, best = null;
  const joints = [];
  for (let k = 0; k + 1 < c.length; k++) {
    const d = sub(c[k + 1].p, c[k].p), L = len(d), t = dot(sub(p, c[k].p), d) / (L * L), q = clamp(t, k ? 0 : -9, k + 2 < c.length ? 1 : 9), far = len(sub(p, c[k].p.map((x, i) => x + d[i] * q)));
    if (!best || far < best.far) best = { far, s: s + q * L, b: c[k] };
    s += L; joints.push(s);
  }
  return { p, n, f, s: best.s, e: dot(sub(p, best.b.p), best.b.x), hand, up: dot(n, best.b.y), joints: joints.slice(0, -1), end: s + 0.006 };
}
const lin = h => [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
const blend = (a, b, k) => a.map((x, i) => mix(x, b[i], k));
const tau = Math.PI * 2;

// ---- eldivenler: { h: yükseklik (m), c: renk (doğrusal), r: pürüzlülük } ----
const STYLE = {
  arazi(q) {
    const { p, s, e, up, f, joints, end, hand } = q, wavy = fbm(p, 260) - 0.5;
    // Örgü: 2,1 mm aralıklı sıralar, her sırada V biçimli ilmekler
    const row = e / 0.0021, side = Math.abs(row - Math.round(row)) * 2, loop = 0.5 + 0.5 * Math.cos(tau * (s / 0.0016 + side * 0.55));
    const knit = (1 - side ** 2.2) * (0.62 + 0.38 * loop);
    let tip = 0, crease = 0;
    if (f >= 0) {
      tip = ramp(-0.004, 0.0015, s - (mix(joints[joints.length - 1], end, 0.34) + wavy * 0.007));
      joints.slice(f ? 1 : 0).forEach(j => { const d = s - j; crease += Math.exp(-((d / 0.0062) ** 2)) * (0.5 + 0.5 * Math.cos(tau * d / 0.0034 + wavy * 5)); });
    }
    const palm = ramp(0.16, -0.06, up + wavy * 0.5), wristEnd = ramp(-0.004, 0.004, hand.s - 0.012 + wavy * 0.006);
    const dip = Math.max(tip, palm) * wristEnd;
    // Kırışık lateks: kıvrılmış sırtlar
    const q1 = fbm(p, 420, 2), w = [p[0] + q1 * 0.004, p[1] + q1 * 0.004, p[2] - q1 * 0.004], ridge = 1 - Math.abs(2 * fbm(w, 520, 2) - 1) ** 0.8;
    const latex = ridge * 0.00042 + 0.0006, cloth = knit * 0.00048 - crease * 0.0006 * ramp(-0.2, 0.4, up);
    const cuff = 1 - ramp(-0.02, -0.0175, hand.s), rib = 0.5 + 0.5 * Math.cos(tau * hand.e / 0.0032);
    let c = blend(lin('#5d625e'), lin('#b9bbb2'), clamp(knit * 0.85 + 0.25 * (fbm(p, 900, 2) - 0.5) + 0.1));
    c = blend(c, lin('#75736a'), 0.35 * ramp(0.5, 0.75, fbm(p, 90)));                     // kullanım kiri
    c = blend(c, c.map(x => x * 0.42), clamp(crease * 0.55 * ramp(-0.2, 0.4, up)));
    c = blend(c, lin('#d9a514').map(x => x * (0.55 + 0.45 * knit)), cuff);                 // bilekteki sarı kenar
    let g = blend(lin('#1b2226'), lin('#46535b'), ridge ** 2 * 0.75);
    g = blend(g, lin('#6d675a'), 0.4 * ramp(0.52, 0.8, fbm(p, 150)) + 0.18 * (f >= 0 ? ramp(end - 0.022, end, s) : 0)); // toz
    if (f >= 0 && palm > 0.5) joints.forEach(j => { g = g.map(x => x * (1 - 0.5 * Math.exp(-(((s - j) / 0.0011) ** 2)))); });
    return { h: mix(cloth + (hand.s < 0.012 ? rib * 0.0004 : 0), latex, dip), c: blend(c, g, dip), r: mix(0.95, 0.62 + 0.2 * (1 - ridge), dip) };
  },
  uzay(q) {
    const { p, s, e, up, f, joints, end, hand } = q, back = ramp(-0.25, 0.25, up);
    // Sık dokuma beta kumaşı
    const weave = 0.5 + 0.25 * Math.sin(tau * e / 0.0011) * Math.cos(tau * s / 0.0022) + 0.25 * Math.sin(tau * s / 0.0011) * Math.cos(tau * e / 0.0022);
    const fold = fbm([p[0] + 0.002 * fbm(p, 300, 1), p[1], p[2]], 95, 3);
    let h = weave * 0.00007 + (fold - 0.5) * 0.0016, c = blend(lin('#b7b4ab'), lin('#e4e2da'), clamp(0.35 + 0.35 * weave + 0.6 * (fold - 0.35))), r = 0.9;
    const seam = (d, w = 0.0011) => { const k = Math.exp(-((d / w) ** 2)); h -= k * 0.0005; c = c.map(x => x * (1 - 0.42 * k)); };
    const stitch = (d, along) => { const k = Math.exp(-((d / 0.0005) ** 2)) * ramp(-0.1, 0.35, Math.cos(tau * along / 0.0034)); h += k * 0.00035; c = blend(c, lin('#8f8c84'), 0.75 * k); };
    if (f >= 0) {
      // Körük: bükülen eklemlerde çevreyi dolanan kat kat kumaş
      joints.slice(f ? 1 : 0).forEach(j => {
        const d = s - j, on = ramp(0.0098, 0.0075, Math.abs(d)), wave = 0.5 + 0.5 * Math.cos(tau * d / 0.0043);
        h += on * (wave ** 0.7 * 0.0011 - 0.0003); c = c.map(x => x * (1 - on * 0.42 * (1 - wave) ** 1.6));
        for (const g of [-0.0105, 0.0105]) { seam(d - g, 0.0008); stitch(d - g - Math.sign(g) * 0.0016, e * 1.0); }
      });
      // Silikon parmak ucu
      const from = mix(joints[joints.length - 1], end, 0.4), cap = ramp(-0.0009, 0.0009, s - from), lip = Math.exp(-(((s - from - 0.0012) / 0.0011) ** 2)), grip = 0.5 + 0.5 * Math.cos(tau * (s - from) / 0.0024);
      const pad = cap * ramp(0.25, -0.2, up);
      h = mix(h, 0.0009 + lip * 0.0006 + pad * grip * 0.00035, cap);
      c = blend(c, blend(lin('#5b6c7c'), lin('#8b9aa6'), 0.35 * fold + 0.35 * lip + 0.25 * pad * grip), cap); r = mix(r, 0.5, cap);
    }
    // Avuç: kaymaz silikon noktalar
    const px = 0.0036, qx = hand.e / px, qy = hand.s / (px * 0.87), ry = Math.round(qy), rx = Math.round(qx - (ry & 1) * 0.5) + (ry & 1) * 0.5, dots = ramp(0.36, 0.27, Math.hypot(qx - rx, (qy - ry) * 0.87));
    const pad = (1 - back) * ramp(0.018, 0.026, hand.s) * (f >= 0 ? 1 - ramp(-0.003, 0, s - mix(joints[joints.length - 1], end, 0.4)) : 1);
    h += pad * dots * 0.0005; c = blend(c, blend(lin('#8d9196'), lin('#6f757c'), 1 - dots), pad * (0.35 + 0.65 * dots)); r = mix(r, 0.62, pad * dots);
    // Elin sırtı: dikişli ısı yastığı
    const bx = Math.abs(hand.e + 0.002) - 0.0245, by = Math.abs(hand.s - 0.05) - 0.021, box = Math.hypot(Math.max(bx + 0.006, 0), Math.max(by + 0.006, 0)) + Math.min(Math.max(bx, by) + 0.006, 0) - 0.006;
    if (up > 0.2 && f !== 0) { const on = ramp(0.2, 0.5, up); h += on * ramp(0.0004, -0.004, box) * 0.0017; if (Math.abs(box) < 0.006) { seam(box, 0.0009); stitch(box + 0.0024, hand.e + hand.s); } }
    // Bilek kemeri
    const strap = ramp(0.0009, 0, Math.abs(hand.s + 0.001) - 0.0085); h += strap * 0.0011; c = blend(c, lin('#9b9c9a').map(x => x * (0.8 + 0.3 * weave)), strap); for (const g of [-0.0062, 0.0042]) if (strap > 0.5) stitch(hand.s - g, hand.e);
    // Kullanım tozu
    c = blend(c, lin('#8a867d'), 0.3 * ramp(0.45, 0.8, fbm(p, 130)) + (f >= 0 ? 0.25 * ramp(end - 0.03, end, s) : 0) + 0.12 * (1 - back));
    return { h, c, r };
  }
};

function png(file, rgb) {
  const crc = b => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1)); } return ~c >>> 0; };
  const part = (t, d) => { const h = Buffer.alloc(8), e = Buffer.alloc(4), b = Buffer.concat([Buffer.from(t), d]); h.writeUInt32BE(d.length, 0); h.write(t, 4); e.writeUInt32BE(crc(b), 0); return Buffer.concat([h, d, e]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(W, 0); head.writeUInt32BE(W, 4); head[8] = 8; head[9] = 2;
  const raw = Buffer.alloc(W * (W * 3 + 1)); for (let y = 0; y < W; y++) rgb.copy(raw, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3);
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', zlib.deflateSync(raw, { level: 6 })), part('IEND', Buffer.alloc(0))]));
}
// Ada kenarlarını dışa taşırır; yoksa dikiş yerinde arka plan rengi görünür.
function bleed(rgb, on) {
  let now = on;
  for (let k = 0; k < 10; k++) {
    const next = Uint8Array.from(now);
    for (let y = 1; y < W - 1; y++) for (let x = 1; x < W - 1; x++) {
      const o = y * W + x; if (now[o]) continue;
      let n = 0, s = [0, 0, 0]; for (const d of [-1, 1, -W, W, -W - 1, -W + 1, W - 1, W + 1]) if (now[o + d]) { n++; for (let i = 0; i < 3; i++) s[i] += rgb[3 * (o + d) + i]; }
      if (n) { for (let i = 0; i < 3; i++) rgb[3 * o + i] = s[i] / n; next[o] = 1; }
    }
    now = next;
  }
}
for (const [name, paint] of Object.entries(STYLE)) {
  const H = new Float32Array(W * W), col = Buffer.alloc(W * W * 3, 128), nrm = Buffer.alloc(W * W * 3), rough = Buffer.alloc(W * W * 3, 220), on = new Uint8Array(W * W);
  for (let o = 0; o < W * W; o++) {
    nrm[3 * o] = nrm[3 * o + 1] = 128; nrm[3 * o + 2] = 255;
    if (cell[o] < 0) continue;
    const at = place(o), m = paint(at), ao = mix(0.45, 1, clamp(shade[o]));
    if (dot(at.n, wrist.z) > 0.75 && at.hand.s < -0.012) Object.assign(m, { h: 0, c: lin('#101314'), r: 1 }); // bileğin içi on[o] = 1; H[o] = m.h;
    m.c.forEach((v, i) => { v = clamp(v * ao); col[3 * o + i] = 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055); });
    rough[3 * o] = rough[3 * o + 1] = rough[3 * o + 2] = 255 * clamp(m.r);
  }
  for (let y = 1; y < W - 1; y++) for (let x = 1; x < W - 1; x++) {
    const o = y * W + x; if (!on[o]) continue;
    const g = (a, b) => (on[a] && on[b] ? (H[b] - H[a]) / 2 : on[b] ? H[b] - H[o] : on[a] ? H[o] - H[a] : 0) / scale[o];
    const n = unit([-g(o - 1, o + 1), g(o - W, o + W), 1]); // görselde aşağı, v ekseninde eksi yöndür
    for (let i = 0; i < 3; i++) nrm[3 * o + i] = 127.5 + 127.5 * n[i];
  }
  for (const b of [col, nrm, rough]) bleed(b, on);
  for (const [suffix, data, size, q] of [['', col, 1024, 80], ['-n', nrm, 1024, 78], ['-p', rough, 256, 70]]) {
    const to = path.join(dir, `eldiven-${name}${suffix}`); png(to + '.png', data);
    execFileSync('sips', ['-Z', String(size), '-s', 'format', 'jpeg', '-s', 'formatOptions', String(q), to + '.png', '--out', to + '.jpg'], { stdio: 'ignore' }); fs.unlinkSync(to + '.png');
  }
}
