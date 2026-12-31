/* Çalıştırma: node tests/physics-tests.js
   Kapalı formüller, aynı formülle değil, ivmeden yola çıkan bağımsız bir sayısal
   çözümle (küçük zaman adımlarıyla toplama) ve rehberdeki değerlerle karşılaştırılır. */
const assert = require('node:assert');
const { calculateMotion, flightTime, ironRadius, speedFor, gravityRatio, LIMIT, RADIUS, GRAVITY } = require('../js/physics.js');
const { Deney } = require('../js/simulation.js');

// Yalnızca "ivme = -g" bilgisini kullanır.
function numericFall(v0, angle, h, g, dt = 1e-5) {
  const a = angle * Math.PI / 180;
  let x = 0, y = h, vx = v0 * Math.cos(a), vy = v0 * Math.sin(a), t = 0, top = h;
  for (;;) {
    const vNew = vy - g * dt, yNew = y + (vy + vNew) / 2 * dt;
    if (yNew <= 0 && vNew < 0) { const f = y / (y - yNew); return { t: t + f * dt, x: x + f * vx * dt, vy: vy - g * f * dt, top }; }
    y = yNew; vy = vNew; x += vx * dt; t += dt; top = Math.max(top, y);
  }
}
let n = 0;
const near = (name, got, want, tol) => {
  assert.ok(Math.abs(got - want) <= tol, `${name}: ${got}, beklenen ${want}`);
  n++;
};

for (const [name, g] of Object.entries(GRAVITY)) for (const h of [1, 5, 12, 20]) {
  const num = numericFall(0, 0, h, g), T = flightTime(0, 0, h, g);
  near(`süre ${name} ${h} m`, T, num.t, 1e-4);
  near(`hız ${name} ${h} m`, calculateMotion(T, 0, 0, h, g).vy, num.vy, 1e-3);
}
// Rehber, bölüm 9: 20 m'den düşüş tablosu
for (const [t, y, v] of [[0, 20, 0], [0.25, 19.693, -2.453], [0.5, 18.774, -4.905], [0.75, 17.241, -7.357], [1, 15.095, -9.81],
  [1.25, 12.336, -12.263], [1.5, 8.964, -14.715], [1.75, 4.978, -17.168], [2, 0.38, -19.62]]) {
  const m = calculateMotion(t, 0, 0, 20);
  near(`tablo y(${t})`, m.y, y, 0.00051); near(`tablo v(${t})`, m.vy, v, 0.00051);
}
// Rehber, bölüm 11: ortak modülün diğer atışlarda da kullanılacak değerleri
near('serbest düşme süresi', flightTime(0, 0, 20), 2.019, 0.0005);
near('yatay atış menzili', calculateMotion(flightTime(10, 0, 20), 10, 0, 20).x, 20.193, 0.001);
near('eğik atış menzili', calculateMotion(flightTime(20, 45, 0), 20, 45, 0).x, 40.775, 0.001);
near('eğik atış sayısal menzil', numericFall(20, 45, 0, 9.81).x, 40.775, 0.001);
near('düşey atış yüksekliği', numericFall(20, 90, 0, 9.81).top, 20.387, 0.001);

// Üç atışın bütün değişken aralığı, bağımsız sayısal çözümle
for (const g of ['dunya', 'mars', 'ay']) for (const [tur, params] of [
  ['dusey', { v0: 5, h: 0 }], ['dusey', { v0: 15, h: 0 }], ['dusey', { v0: 30, h: 20 }],
  ['yatay', { v0: 5, h: 1 }], ['yatay', { v0: 10, h: 20 }], ['yatay', { v0: 30, h: 12 }],
  ['egik', { v0: 5, angle: 5, h: 0 }], ['egik', { v0: 20, angle: 60, h: 0 }], ['egik', { v0: 30, angle: 45, h: 20 }], ['egik', { v0: 20, angle: 90, h: 7 }]]) {
  const e = new Deney({ tur, gravity: g, ...params }), p = e.params, name = `${tur} ${g} ${JSON.stringify(params)}`;
  const num = numericFall(p.v0, p.angle, p.h, e.g, 1e-4);
  near(name + ' süre', e.T, num.t, 1e-3); near(name + ' menzil', e.range(), num.x, 0.02);
  near(name + ' yükseklik', e.top(), num.top, 1e-3); near(name + ' son düşey hız', e.at(e.T).vy, num.vy, 1e-2);
}
// Rehber, bölüm 11: eğik atış süresi ve yüksekliği, düşey atış yüksekliği
const egik = new Deney({ tur: 'egik' });
near('eğik atış süresi', egik.T, 2.883, 0.0005); near('eğik atış yüksekliği', egik.top(), 10.194, 0.0005);
near('düşey atış 20 m/s', new Deney({ tur: 'dusey', v0: 20 }).top(), 20.387, 0.0005);
// Demir topun boyu: kütle = yoğunluk × hacim sağlanmalı; 1 kg'lık topun çapı 6,2 cm
for (const m of [1, 4, 10]) near(`demir top ${m} kg`, 7870 * 4 / 3 * Math.PI * ironRadius(m) ** 3, m, 1e-9);
near('1 kg demir topun çapı', 2 * ironRadius(1), 0.0624, 0.0001);
// Karşılaştırmalar
const yatay = new Deney({ tur: 'yatay', compare: true });
near('atılan ve bırakılan aynı anda düşer', yatay.duration(0), yatay.duration(1), 0);
near('bırakılan yatayda ilerlemez', yatay.range(1), 0, 0);
const iki = new Deney({ tur: 'egik', angle: 30, angleB: 60, compare: true });
near('30° ve 60° aynı menzil', iki.range(0), iki.range(1), 1e-9);
// Eğik atışta iki topun hızı ayrı değişkendir: birini değiştirmek ötekini değiştirmez
{
  const e = new Deney({ tur: 'egik' }); e.set('compare', true); e.set('v0', 33); near('ikinci topun hızı yerinde', e.launch(1).v0, 20, 0);
  e.set('v0b', 12); near('birinci topun hızı yerinde', e.launch(0).v0, 33, 0); near('ikinci topun menzili kendi hızıyla', e.range(1), 12 * 12 * Math.sin(120 * Math.PI / 180) / 9.81, 1e-9);
  e.set('compare', false); e.set('v0', 25); e.set('compare', true); near('ayarlanan hız top çıkıp girince kalır', e.launch(1).v0, 12, 0);
  e.set('v0', 1400); e.set('v0b', 5000); e.set('gravity', 'ay'); near('ikinci topun hız sınırı', e.params.v0b, 569, 0); e.restore(); assert.equal(e.changed, false); assert.equal(e.params.v0b, 20);
  // Top henüz eklenmemişken aynı hızda bekler; hiz2 yazmayan eski bağlantı da aynı deneyi açar
  e.set('v0', 30); e.set('compare', true); near('eklenince aynı hızda başlar', e.launch(1).v0, 30, 0);
  const eski = new Deney({ tur: 'egik' }); eski.fromQuery('?yer=dunya&hiz=25&aci=5&yukseklik=0&ikinci=1&aci2=85&kutle2=1'); near('eski bağlantı', eski.launch(1).v0, 25, 0); eski.set('v0', 40); near('eski bağlantıda da ayrı', eski.launch(1).v0, 25, 0);
}
near('erken düşen cisim yerde kalır', iki.at(iki.T, 0).y, 0, 1e-9);
// Tepe noktasında durma: düşey hız sıfır, ivme −g; sonra devam edilebilir
const tepe = new Deney({ tur: 'dusey', stopTop: true });
tepe.toggle(); for (let i = 0; i < 300; i++) tepe.step(1 / 60);
assert.equal(tepe.state, 'durakladi'); near('tepede hız', tepe.now.vy, 0, 1e-9); near('tepede ivme', tepe.now.ay, -9.81, 0);
tepe.toggle(); for (let i = 0; i < 300; i++) tepe.step(1 / 60);
assert.equal(tepe.state, 'bitti');

// Deneme listesi, önceki atış ve zaman çizelgesi
const k = new Deney({ tur: 'egik' }), run = e => { e.toggle(); for (let i = 0; i < 400; i++) e.step(1 / 60); };
run(k); assert.equal(k.records.length, 1); near('kayıttaki menzil', k.records[0].range, 40.775, 0.001); assert.equal(k.ghost, null);
run(k); assert.equal(k.records.length, 1); // aynı atış listeye bir kez yazılır
k.set('angle', 60); near('önceki atış', k.ghost.range(), 40.775, 0.001);
run(k); assert.equal(k.records.length, 2); near('atış bitince de önceki görünür', k.ghost.range(), 40.775, 0.001);
k.set('compare', true); assert.equal(k.ghost, null); k.set('compare', false);
k.seek(1); assert.equal(k.state, 'durakladi'); near('zaman çizelgesi', k.now.x, 10, 1e-9);
k.seek(0); assert.equal(k.state, 'hazir'); k.seek(99); assert.equal(k.state, 'bitti'); near('sona sarınca yerde', k.now.y, 0, 1e-9);
assert.equal(k.records.length, 2); // çubuğu sona çekmek deneme sayılmaz

// İki toplu atışta birinci yere değince ölçümler ikinciye geçer; aynı anda düşenlerde geçmez
const c2 = new Deney({ tur: 'dusey', v0: 20, v0b: 60, compare: true }); assert.equal(c2.focus, 0);
c2.seek(8); assert.equal(c2.focus, 1); near('izlenen 2. top', c2.watched.y, 60 * 8 - 0.5 * 9.81 * 64, 1e-9); c2.seek(1); assert.equal(c2.focus, 0);
yatay.seek(99); assert.equal(yatay.focus, 0);

// Kutuya yazılan ondalıklı değerler ve başlangıç değerlerine dönüş
const o = new Deney({ tur: 'egik' }); o.set('v0', 12.5); o.set('h', 0.3); o.set('gravity', 'mars');
const sayisal = numericFall(12.5, 45, 0.3, 3.71, 1e-4); near('ondalıklı süre', o.T, sayisal.t, 1e-3); near('ondalıklı menzil', o.range(), sayisal.x, 0.02);
assert.equal(o.changed, true); o.restore(); assert.equal(o.changed, false); near('ilk değerlere dönüş', o.range(), 40.775, 0.001);

// Grafik: geri sarınca o âna kadar görülen kısım kalır, yeni atışta sıfırlanır
const w = new Deney({ tur: 'egik' }); w.seek(2); w.seek(0.5); near('görülen en ileri an', w.reach, 2, 0);
w.toggle(); w.step(0.1); near('sürerken de korunur', w.reach, 2, 0); w.set('v0', 21); near('değer değişince sıfırlanır', w.reach, 0, 0);
run(w); near('atış sonunda', w.reach, w.T, 1e-9); w.toggle(); near('yeniden atınca sıfırlanır', w.reach, 0, 0);

// Atmosfer sınırı: büyük değerlerde de formüller bağımsız sayısal çözümle aynı kalır
for (const [tur, params] of [['serbest', { h: 100000 }], ['dusey', { v0: 1400, h: 0 }], ['egik', { v0: 1400, angle: 45, h: 0 }], ['yatay', { v0: 1000, h: 40000 }]]) for (const g of ['dunya', 'mars', 'ay']) {
  const e = new Deney({ tur, ...params }); e.set('gravity', g);
  const p = e.params, num = numericFall(p.v0, p.angle, p.h, e.g, 1e-3), name = `büyük ${tur} ${g}`;
  near(name + ' süre', e.T, num.t, 0.01); near(name + ' menzil', e.range(), num.x, 10); near(name + ' yükseklik', e.top(), num.top, 0.1);
  assert.ok(e.top() <= LIMIT + 1e-6 || p.h > 0); n++; // yerden atılan top sınırı aşamaz
}
const asiri = new Deney({ tur: 'yatay' }); asiri.set('h', 120000); near('yükseklik sınırı', asiri.params.h, LIMIT, 0); asiri.set('v0', 5000); near('hız sınırı', asiri.params.v0, 1400, 0);
near('sınıra çıkaran hız', speedFor(LIMIT, 9.81), 1400.71, 0.01);
const ayda = new Deney({ tur: 'dusey', v0: 1400 }); ayda.set('gravity', 'ay'); near('Ay\'da hız sınırı', ayda.params.v0, 569, 0);
near('100 km\'de gerçek g oranı', gravityRatio(LIMIT, RADIUS.dunya), 0.9693, 0.0001);

// Deney: durdurma zamanı dondurur, cisim zeminin altına geçmez, kütle sonucu değiştirmez
const d = new Deney({ h: 20 });
d.toggle(); for (let i = 0; i < 30; i++) d.step(1 / 60);
near('0,5 s', d.t, 0.5, 1e-9);
d.toggle(); d.step(1); near('durdurulmuş', d.t, 0.5, 1e-9);
d.toggle(); d.set('rate', 0.25); d.step(1); near('ağır çekim', d.t, 0.75, 1e-9);
d.set('rate', 1); for (let i = 0; i < 200; i++) d.step(1 / 60);
assert.equal(d.state, 'bitti'); near('yerde', d.now.y, 0, 1e-9);
d.set('m1', 10); assert.equal(d.state, 'hazir'); near('kütle süreyi değiştirmez', d.T, 2.019, 0.0005);
// Ortak sürgü: iki yönde aynı değeri verir, uçlarda sınırdadır
const c3 = new Deney({ tur: 'dusey' });
for (const [key, list] of [['h', [0, 3, 20, 40, 500, 7000, 60000, 100000]], ['v0', [5, 12, 30, 60, 400, 1400]], ['m1', [1, 4, 10]]]) for (const x of list) near('sürgü ' + key + ' ' + x, c3.fromLine(key, c3.toLine(key, x)), x, x < 100 ? 0 : 0.05 * x);
near('sürgü en alt', c3.fromLine('h', -50), 0, 0); near('sürgü en üst', c3.fromLine('v0', 1200), 1400, 0); near('elle ince ayar', c3.fromLine('h', 101, true), 5.1, 1e-9);
near('ok düğmesi', c3.nudge('h', 1), c3.params.h + 1, 0); c3.set('h', 5000); near('ok düğmesi büyükte', c3.nudge('h', -1), 4900, 0); near('en az yükseklik', new Deney({ tur: 'yatay' }).min('h'), 1, 0);
// VR'da atış türü değiştirme: sonuç, o türün sayfasını açmakla aynıdır
for (const tur of ['serbest', 'dusey', 'yatay', 'egik', 'dort']) {
  const s = new Deney({ tur: 'egik' }); s.set('gravity', 'mars'); s.set('m1', 3); s.set('compare', true); s.seek(1); s.switchTo(tur);
  const o = new Deney({ tur }); o.set('gravity', 'mars'); o.set('m1', 3);
  assert.deepEqual(s.params, o.params, 'tür değiştirme ' + tur); near('süre ' + tur, s.T, o.T, 1e-12); assert.equal(s.state, 'hazir'); assert.equal(s.changed, false);
}
// Gözlükte "Yeni öğrenci": önceki öğrenciden hiçbir değer kalmaz, sayfa bir bağlantıyla açıldıysa onun değerleri kalır
for (const tur of ['serbest', 'dusey', 'yatay', 'egik', 'dort']) {
  const s = new Deney({ tur: 'egik' }), o = new Deney({ tur });
  s.set('gravity', 'mars'); s.set('m1', 3); s.set('rate', 5); s.switchTo(tur); s.set('h', 900); s.set('rate', 0.25); s.seek(1); s.records.push({}); s.fresh();
  assert.deepEqual(s.params, o.params, 'yeni öğrenci ' + tur); assert.equal(s.state, 'hazir'); assert.equal(s.changed, false); assert.equal(s.records.length + s.runs.length, 0);
}
{
  const s = new Deney({ tur: 'egik' }); s.fromQuery('yer=ay&hiz=25&oynatma=0.5');
  s.set('v0', 12); s.fresh(); assert.equal(s.params.v0, 25); assert.equal(s.params.gravity, 'ay');
  s.set('gravity', 'mars'); s.switchTo('dort'); s.fresh(); assert.equal(s.params.gravity, 'ay'); assert.equal(s.params.rate, 0.5); assert.equal(s.params.v0, 15);
}
// Paylaşılan bağlantı: gidip gelen deney aynıdır, bozuk adres deneyi bozamaz
const PAYLAS = [['serbest', { gravity: 'ay', h: 12.5, m1: 3, compare: true, m2: 7 }], ['dusey', { gravity: 'mars', v0: 862, h: 40000, stopTop: true, rate: 20 }],
  ['dusey', { v0: 33.5, compare: true, v0b: 60, m2: 4 }], ['yatay', { v0: 1400, h: 100000, compare: true }], ['egik', { v0: 25, angle: 5, h: 0, compare: true, angleB: 85, rate: 0.25 }], ['egik', { v0: 40, compare: true, v0b: 12.5, angleB: 45, m2: 3 }], ['egik', {}], ['dort', { gravity: 'ay', v0: 22, angle: 30, h: 40, m1: 2 }]];
for (const [tur, params] of PAYLAS) {
  const a = new Deney({ tur }); a.set('gravity', params.gravity || 'dunya'); for (const k in params) a.set(k, params[k]);
  const b = new Deney({ tur, gravity: 'mars' }), q = a.toQuery(); b.fromQuery('?' + q);
  assert.deepEqual(b.params, a.params, 'bağlantı ' + q); near('bağlantıdaki süre', b.T, a.T, 0); assert.equal(b.changed, false);
  b.set('h', 77); b.restore(); assert.equal(b.toQuery(), q); // başlangıç değeri, paylaşılan deneydir
}
const sinir = new Deney({ tur: 'egik' }); sinir.fromQuery('?yer=ay&hiz=99999&aci=-40&yukseklik=1e9&kutle=0&oynatma=1000');
assert.deepEqual([sinir.params.v0, sinir.params.angle, sinir.params.h, sinir.params.m1, sinir.params.rate], [569, 5, LIMIT, 1, 1]);
const bozuk = new Deney({ tur: 'yatay' }); assert.equal(bozuk.fromQuery('?yer=constructor&hiz=<b>&yukseklik=&kutle=Infinity&ikinci=evet&hiz2=50&tepe=1&bilinmeyen=3'), false);
assert.deepEqual(bozuk.params, new Deney({ tur: 'yatay' }).params); n += 9;
const virgul = new Deney({ tur: 'serbest' }); virgul.fromQuery('?yukseklik=0'); near('en az yükseklik bağlantıda', virgul.params.h, 1, 0); virgul.fromQuery('?yukseklik=12,5'); near('virgüllü sayı', virgul.params.h, 12.5, 0);
// Etkinlik kâğıtlarındaki anlar: B tepededir, A ile C aynı yükseklikte ve aynı süratte; düşen topta aralıklar eşittir
for (const [tur, params] of [['dusey', {}], ['dusey', { v0: 30, h: 20 }], ['egik', {}], ['egik', { v0: 12, angle: 80, h: 15 }]]) for (const g of ['dunya', 'mars', 'ay']) {
  const e = new Deney({ tur, gravity: g, ...params }), [a, b, c] = e.moments.map(m => e.at(m.t)), ad = `anlar ${tur} ${g}`;
  near(ad + ' B düşey hız', b.vy, 0, 1e-9); near(ad + ' A ile C yüksekliği', a.y, c.y, 1e-9); near(ad + ' A ile C sürati', a.speed, c.speed, 1e-9); near(ad + ' A ile C düşey hızı', a.vy, -c.vy, 1e-9);
  assert.ok(e.moments.every((m, i, l) => m.t <= e.duration(0) && (!i || m.t > l[i - 1].t))); n++;
}
for (const tur of ['serbest', 'yatay']) { const e = new Deney({ tur }), t = e.moments.map(m => m.t); assert.equal(t.length, 4); near('A başlangıçtır ' + tur, t[0], 0, 0); near('eşit aralık ' + tur, t[2] - t[1], t[1], 1e-12); assert.ok(t[3] < e.T); n += 2; }
assert.deepEqual(new Deney({ tur: 'egik', h: 1000 }).moments.map(m => m.ad).join(''), 'ABCD'); n++;
// Dört atış bir arada: her cisim, kendi sayfasındaki atışla aynıdır
for (const g of ['dunya', 'mars', 'ay']) {
  const e = new Deney({ tur: 'dort', gravity: g, v0: 18, angle: 35, h: 25 }), tek = [['egik', { v0: 18, angle: 35 }], ['yatay', { v0: 18 }], ['dusey', { v0: 18 }], ['serbest', {}]].map(([tur, p]) => new Deney({ tur, gravity: g, h: 25, ...p }));
  assert.deepEqual(e.bodies, [0, 1, 2, 3]);
  tek.forEach((o, i) => { near(`dört atış ${g} ${i} süre`, e.duration(i), o.T, 1e-12); near(`dört atış ${g} ${i} menzil`, e.range(i), o.range(), 1e-9); near(`dört atış ${g} ${i} tepe`, e.top(i), o.top(), 1e-9); });
  near('yatay atılan ile bırakılan aynı anda düşer ' + g, e.duration(1), e.duration(3), 0);
  // Hepsi aynı ivmeyle düştüğü için atılanlar, bırakılan topun çevresinde yarıçapı v₀t olan bir çemberin üstündedir.
  for (const t of [0.3, 0.9, 1.6]) for (const i of [0, 1, 2]) { const a = e.at(t, i), o = e.at(t, 3); near(`çember ${g} ${t} ${i}`, Math.hypot(a.x - o.x, a.y - o.y), 18 * t, 1e-9); }
  assert.equal(e.focus, 0); e.seek((e.duration(0) + e.T) / 2); assert.equal(e.focus, 2); e.seek(1e9); assert.equal(e.focus, 2); assert.equal(e.state, 'bitti'); n += 5;
}
const dort = new Deney({ tur: 'dort' }); dort.toggle(); for (let i = 0; i < 400; i++) dort.step(1 / 60);
assert.equal(dort.state, 'bitti'); assert.equal(dort.records.length, 4); assert.equal(dort.ghost, null); near('dört atışta en az yükseklik', dort.min('h'), 1, 0); n += 3;
// Tarayıcı dosyaları, sahte bir ortamda
const vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const browser = (file, world) => { world.self = world; vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../js', file), 'utf8'), world); return world; };
{ // Gözlükte geçen süre: 5 saniyeden kısası sayılmaz, tarayıcı kapanırsa yitirilmez, ertesi gün liste boştur
  const store = {}, KEY = 'gozlukSureleri'; let now = new Date(2027, 0, 5, 10, 0).getTime();
  class Saat extends Date { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } }
  const o = browser('oturum.js', { Date: Saat, localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } } }).Oturum;
  const wear = (s, end = true) => { o.start(); for (let i = 0; i < s; i++) { now += 1000; o.tick(1); } if (end) o.stop(); }, list = () => o.list.map(q => q.s).join();
  wear(65); assert.equal(list(), '65'); wear(3); assert.equal(list(), '65');
  wear(40, false); wear(20); assert.equal(list(), '65,40,20'); // sıra gözlük çıkarılmadan geçti
  wear(29, false); assert.equal(list(), '65,40,20,22'); o.stop(); assert.equal(list(), '65,40,20,29');
  assert.ok(!/[^\d\[\],{}":\-a-z]/.test(store[KEY])); now += 864e5; assert.equal(list(), '');
  store[KEY] = '{bozuk'; assert.equal(list(), ''); wear(8); o.clear(); assert.equal(list(), ''); n += 9;
  const kapali = browser('oturum.js', { localStorage: { getItem() { throw new Error(); }, setItem() { throw new Error(); }, removeItem() { throw new Error(); } } }).Oturum;
  kapali.start(); kapali.tick(30); kapali.stop(); assert.equal(kapali.list.length, 0); n++;
}
{ // Otomatik kalite. ms: her düzeyde bir karenin süresi. Yavaş bilgisayarda en hafif düzeye 20 saniyeden önce inilir.
  const quality = (ms, vr = false, state = 'hazir') => {
    let def; browser('kalite.js', { AFRAME: { registerComponent: (name, d) => { def = d; } }, document: { hidden: false, addEventListener() {}, querySelector: () => ({ components: { 'gozlem-noktasi': { blink: f => f() } } }) }, deney: { state }, devicePixelRatio: 1 });
    const k = Object.assign(Object.create(def), { el: { is: s => vr && s === 'vr-mode', addEventListener() {}, components: { ortam: { quality() {}, dome: { material: { map: {} } } } }, renderer: { xr: { isPresenting: vr, setFoveation() {} }, setPixelRatio() {} } } });
    const log = []; let t = 0, last = 0; k.init();
    while (t < 90000) { t += ms[k.level]; k.tick(t, ms[k.level]); if (k.level !== last) { last = k.level; log.push(Math.round(t / 1000)); } }
    return { level: k.level, log };
  };
  const slow = quality([190, 190, 100]); assert.equal(slow.level, 2); assert.ok(slow.log[1] < 20, slow.log.join());
  assert.equal(quality([30, 18, 14]).level, 1); assert.deepEqual(quality([16, 16, 16]).log, []);
  const pil = quality([33.3, 33.3, 33.3]); assert.equal(pil.level, 0); assert.equal(pil.log.length, 3); // kare hızı görüntüden değil, pil tasarrufundan düşükse eski düzeye döner
  assert.equal(quality([30, 30, 20], true, 'calisiyor').level, 0); assert.equal(quality([30, 30, 13], true).level, 2); n += 8;
}
// Yayın: sayfalardaki dosya ekleri ve internetsiz kullanım listesi güncel mi? (eski ve yeni dosyalar tarayıcıda karışmasın)
assert.deepEqual(require('../tools/surum.js').stale(), [], 'Önce şunu çalıştır: node tools/surum.js');
console.log(`${n + 22} kontrolün hepsi geçti.`);
