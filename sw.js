/* sw.js: site bir kez açıldıktan sonra internet olmadan da çalışsın diye bütün dosyaları cihazda saklar.
   Yayındaki adreste çalışır; çift tıklanarak açılan sayfada (file://) zaten gerek yoktur.
   DOSYALAR listesini node tools/surum.js yazar: [yol, içeriğin özeti, boy]. Elle değiştirme.

   Eski ve yeni dosyalar karışmaz: her dosya özetiyle birlikte (labels.js?v=1a2b3c4d) saklanır ve inen
   içerik özetiyle denetlenir. Yeni sürüm arkada iner; eskisinin dosyaları, açık sayfa kalmayınca silinir. */
const DOSYALAR = [
  ["index.html","9d03ebab",6258],
  ["simulations/dort-atis.html","d525e53b",2658],
  ["simulations/dusey-atis.html","a9880d92",2592],
  ["simulations/egik-atis.html","c64d59d0",2595],
  ["simulations/serbest-dusme.html","351bfdb0",2657],
  ["simulations/yatay-atis.html","acf76c19",2592],
  ["css/style.css","ec0f9777",37638],
  ["js/anlar.js","44400d30",8054],
  ["js/bulut.js","fb494e4b",20324],
  ["js/cevrimdisi.js","8e2d678e",1996],
  ["js/charts.js","067c8ca4",9021],
  ["js/cizelge.js","23942a8f",7074],
  ["js/cizgi.js","cdbb89ce",8291],
  ["js/controls.js","af8a0e15",28135],
  ["js/eller.js","e73395cd",11345],
  ["js/giris.js","06bc5bb3",5046],
  ["js/kalite.js","5a7e05f3",3534],
  ["js/kumanda.js","c9b48df2",16437],
  ["js/labels.js","b2534f7e",4092],
  ["js/ortam.js","5586e34c",38441],
  ["js/oturum.js","95a968a5",1689],
  ["js/paneller.js","50561ee3",7626],
  ["js/paylas.js","5628ce7c",4361],
  ["js/physics.js","351f1979",2142],
  ["js/resim.js","398d180d",6364],
  ["js/sayfa.js","ac3e991c",22087],
  ["js/scene.js","64738b95",67968],
  ["js/ses.js","52579c79",2697],
  ["js/simulation.js","120c1c49",14123],
  ["js/surumler.js","bdc7c7a5",459],
  ["js/tas.js","c3469b87",11183],
  ["js/trajectory.js","c336bea6",7589],
  ["js/tutma.js","9756ae4a",12535],
  ["js/uzay.js","b22c2684",14966],
  ["js/vectors.js","08ae264c",4438],
  ["js/vr-panel.js","304e0f2d",25527],
  ["js/yapi.js","ccfa429f",34138],
  ["vendor/aframe-1.8.0.min.js","40d5a4d6",1323403],
  ["vendor/qrcode-2.0.4.js","79ec86f8",56694],
  ["assets/giris.jpg","886d36fd",326655],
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
