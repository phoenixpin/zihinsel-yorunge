/* cevrimdisi.js: siteyi internetsiz kullanıma hazırlar (sw.js) ve durumunu Ayarlar menüsünde yazar.
   Dosyalar, sayfa açılıp yerleştikten sonra arkada iner. */
(function (root) {
  const src = (document.currentScript || {}).src, sw = navigator.serviceWorker;
  const say = text => { const e = document.getElementById('cevrimdisi'); if (e) e.textContent = text; };
  const mb = x => (x / 1e6).toFixed(1).replace('.', ',');
  const READY = 'Hazır: bu cihazda internet olmadan da açılır.';
  if (location.protocol === 'file:') { say('Sayfa dosyadan açıldı, internet gerekmez.'); return; }
  if (!sw || !src) { say('Bu tarayıcı desteklemiyor.'); return; }
  if ((navigator.connection || {}).saveData) { say('Tarayıcının veri tasarrufu açık olduğu için indirilmedi.'); return; }

  let ready = false; // önceki bir sürüm saklıysa güncelleme inerken de site internetsiz açılır
  say('Birazdan indirilecek.');
  sw.getRegistration(new URL('../', src).href).then(r => { if (r && r.active) { ready = true; say(READY); } }).catch(() => {});
  sw.addEventListener('message', e => { if (!ready && e.data && e.data.toplam) say(`İndiriliyor: ${mb(e.data.inen)} / ${mb(e.data.toplam)} MB`); });
  const start = async () => {
    try {
      const r = await sw.register(new URL('../sw.js', src).href, { updateViaCache: 'none' }), fresh = r.installing;
      if (r.active) { ready = true; say(READY); return; }
      if (!fresh) return;
      const check = () => {
        if (fresh.state === 'activated') { ready = true; say(READY); }
        else if (fresh.state === 'redundant') say('Tamamlanamadı; site yeniden açılınca kaldığı yerden sürer.');
      };
      fresh.addEventListener('statechange', check); check();
    } catch { say('Hazırlanamadı; site yeniden açılınca bir daha denenir.'); }
  };
  const later = () => setTimeout(start, 5000);
  if (document.readyState === 'complete') later(); else addEventListener('load', later, { once: true });
})(self);
