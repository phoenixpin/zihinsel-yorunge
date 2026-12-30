/* sw.js: site bir kez açıldıktan sonra internet olmadan da çalışsın diye bütün dosyaları cihazda saklar.
   Yayındaki adreste çalışır; çift tıklanarak açılan sayfada (file://) zaten gerek yoktur.
   DOSYALAR listesini node tools/surum.js yazar: [yol, içeriğin özeti, boy]. Elle değiştirme.

   Eski ve yeni dosyalar karışmaz: her dosya özetiyle birlikte (labels.js?v=1a2b3c4d) saklanır ve inen
   içerik özetiyle denetlenir. Yeni sürüm arkada iner; eskisinin dosyaları, açık sayfa kalmayınca silinir. */
const DOSYALAR = [
  ["index.html","0dae3283",3243],
  ["simulations/dusey-atis.html","8f01b4b7",2389],
  ["simulations/egik-atis.html","452d080b",2392],
  ["simulations/serbest-dusme.html","656d48fd",2454],
  ["simulations/yatay-atis.html","53eb3263",2389],
  ["css/style.css","44e7b670",30429],
  ["js/bulut.js","48d2c028",19990],
  ["js/cevrimdisi.js","8e2d678e",1996],
  ["js/charts.js","3d6a2baa",7277],
  ["js/cizgi.js","cdbb89ce",8291],
  ["js/controls.js","e7f7fc40",23609],
  ["js/eller.js","b6784622",10876],
  ["js/kalite.js","b3660dbb",2808],
  ["js/kumanda.js","21d4a50b",16393],
  ["js/labels.js","4d8f5aef",3593],
  ["js/ortam.js","d35bd077",37221],
  ["js/paneller.js","1c834384",7350],
  ["js/paylas.js","ca9c29dd",3219],
  ["js/physics.js","351f1979",2142],
  ["js/sayfa.js","7341edfa",17860],
  ["js/scene.js","9bc27ec1",53693],
  ["js/ses.js","52579c79",2697],
  ["js/simulation.js","c8e7e307",11618],
  ["js/surumler.js","2382fc34",372],
  ["js/tas.js","c3469b87",11183],
  ["js/trajectory.js","719a8c9a",7433],
  ["js/tutma.js","48e1bbf0",12336],
  ["js/uzay.js","d3f003e0",14718],
  ["js/vectors.js","f5f8e620",1612],
  ["js/vr-panel.js","d21c0dbb",23626],
  ["js/yapi.js","190cfa7e",33844],
  ["vendor/aframe-1.8.0.min.js","40d5a4d6",1323403],
  ["vendor/qrcode-2.0.4.js","79ec86f8",56694],
  ["assets/textures/gok.jpg","ce3f16c9",522436],
  ["assets/textures/genis/gok-genis.js","814ebb3a",2004895],
  ["assets/textures/gezegenler.js","eaf809ae",1238530],
  ["assets/textures/gorseller.js","834588ce",1351187],
  ["assets/textures/uydu/uydu-ay.js","8c2cbf05",551081],
  ["assets/textures/uydu/uydu-bulut.js","05c251b9",939373],
  ["assets/textures/uydu/uydu-dunya.js","0cbf641a",2224892],
  ["assets/textures/uydu/uydu-mars.js","1dd1b669",713243],
  ["assets/textures/yapi.js","2346ab43",1028064],
  ["assets/vr/vr.js","44f5e9b9",956591],
  ["belgeler/ders-plani.pdf","fa8333dd",275991],
  ["belgeler/ogrenci-etkinlikleri.pdf","6fdcabe6",200770],
  ["belgeler/ogretmen-yonergeleri.pdf","5e12f6a5",166543]
];
const DEPO = 'zihinsel-yorunge', KOK = new URL('./', self.location).href, OZET = new Map(DOSYALAR.map(([yol, ozet]) => [yol, ozet]));
const adres = (yol, ozet) => `${KOK}${yol}?v=${ozet}`;

async function ozetle(bytes) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...d.slice(0, 4)].map(b => b.toString(16).padStart(2, '0')).join('');
}
// Sayfanın az önce indirdiği dosya tarayıcının kendi belleğinden gelir, ikinci kez indirilmez.
async function indir(depo, yol, ozet) {
  const url = adres(yol, ozet);
  if (await depo.match(url)) return;
  for (const cache of ['default', 'reload']) {
    const cevap = await fetch(url, { cache, priority: 'low' }); // açık sayfanın istekleri öne geçsin
    if (cevap.ok && await ozetle(await cevap.clone().arrayBuffer()) === ozet) { await depo.put(url, cevap); return; }
  }
  throw new Error('İndirilemedi: ' + yol);
}
async function bildir(mesaj) {
  for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage(mesaj);
}

/* Dosyalar sırayla iner, açık sayfayı yavaşlatmaz. Biri inmezse kurulum yarıda kalır; site yeniden
   açılınca inmiş olanlar atlanır, kaldığı yerden sürer. */
self.addEventListener('install', e => e.waitUntil((async () => {
  const depo = await caches.open(DEPO), toplam = DOSYALAR.reduce((a, d) => a + d[2], 0);
  let inen = 0;
  for (const [yol, ozet, boy] of DOSYALAR) { await indir(depo, yol, ozet); inen += boy; await bildir({ inen, toplam }); }
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  const depo = await caches.open(DEPO), gerekli = new Set(DOSYALAR.map(([yol, ozet]) => adres(yol, ozet)));
  for (const istek of await depo.keys()) if (!gerekli.has(istek.url)) await depo.delete(istek);
  await self.clients.claim();
})()));

// Sayfa: internet varsa en yenisi; yoksa ya da 3 saniyede gelmezse saklanan.
async function sayfa(istek, yol) {
  // no-cache: tarayıcının 10 dakikalık belleği eski sayfayı vermesin, sunucuya sorulsun
  const ag = fetch(istek.url, { cache: 'no-cache' }).then(c => { if (!c.ok) throw new Error(c.status); return c; });
  ag.catch(() => {});
  try { return await Promise.race([ag, new Promise((_, hata) => setTimeout(hata, 3000))]); }
  catch { return (await (await caches.open(DEPO)).match(adres(yol, OZET.get(yol)))) || ag; }
}
// Öteki dosyalar: sayfanın istediği sürüm saklıysa hemen o, değilse internetten.
async function dosya(istek, yol, ozet) {
  return (await (await caches.open(DEPO)).match(adres(yol, ozet))) || fetch(istek);
}
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || !url.href.startsWith(KOK)) return;
  const yol = url.pathname.slice(new URL(KOK).pathname.length) || 'index.html';
  if (!OZET.has(yol)) return;
  e.respondWith(yol.endsWith('.html') ? sayfa(e.request, yol) : dosya(e.request, yol, url.searchParams.get('v') || OZET.get(yol)));
});
