/* giris.js: giriş sayfasındaki VR düğmeleri.
   Gözlük varsa deney sayfası arkada, görünmeyen bir çerçevede (#vrSahne) hazırlanır; düğmeye basılınca görüntü
   doğrudan oradan açılır, önce deney sayfasına geçmek gerekmez. Tarayıcı VR'ı yalnızca bir basışın hemen
   ardından açar; sahne bu yüzden önceden hazırlanır. Başka cihazlarda aynı düğme siteyi gözlükte açmayı anlatır. */
(function () {
  const $ = id => document.getElementById(id), xr = navigator.xr, ua = navigator.userAgent;
  const main = $('vr'), note = $('vrNot'), cards = [...document.querySelectorAll('[data-vr]')], how = $('nasil');
  const START = 'serbest', WAIT = 30000; // çerçevede açılan deney; sahne bu kadar sürede (ms) hazır olmazsa vazgeçilir
  /* Android telefonlar da VR'ı destekler görünür ama görüntüyü karton gözlük için ikiye böler. Telefonda gözlük
     anlatılır; gözlüklerin tarayıcıları adlarında "VR" yazar. */
  const phone = /Mobile/.test(ua) && !/\bVR\b|OculusBrowser/.test(ua);
  let on = false, frame = null, busy = false;

  const say = text => { note.textContent = text; };
  const page = tur => document.querySelector(`[data-vr=${tur}]`).parentNode.querySelector('a').href;

  // Çerçevedeki sahne; VR'a geçmeye hazır değilse null
  function scene() {
    const doc = frame && frame.contentDocument, s = doc && doc.getElementById('sahne'), w = doc && frame.contentWindow; // sayfa açılamadıysa doc null'dır
    if (!s || !s.hasLoaded || !s.renderer || !w.deney || !w.AFRAME.utils.device.checkHeadsetConnected()) return null;
    return w.deney.params.tur === doc.body.dataset.tur || s.is('vr-mode') ? s : null; // gözlükten çıkılınca son deneyin sayfasına geçiyor olabilir
  }
  function prepare() {
    if (frame) return;
    frame = document.createElement('iframe');
    frame.id = 'vrSahne'; frame.src = page(START); frame.tabIndex = -1; frame.allow = 'xr-spatial-tracking; autoplay';
    frame.setAttribute('aria-hidden', 'true');
    document.body.append(frame);
  }
  const ready = () => new Promise((ok, no) => {
    const until = Date.now() + WAIT, look = () => { const s = scene(); if (s) ok(s); else if (Date.now() > until) no(new Error('Sahne hazırlanamadı')); else setTimeout(look, 100); };
    look();
  });

  async function enter(tur) {
    if (busy) return;
    if (location.protocol === 'file:') { location.href = page(tur || START); return; } // dosyadan açılan sayfada çerçeveye erişilemez
    busy = true;
    try {
      let s = scene();
      if (!s) {
        say('Saha hazırlanıyor…');
        prepare(); s = await ready();
        if (navigator.userActivation && !navigator.userActivation.isActive) { say('Saha hazır, bir daha bas.'); return; } // basışın izni birkaç saniye sürer
      }
      await s.enterVR();
      const { deney } = frame.contentWindow;
      if (tur && tur !== deney.params.tur) { deney.switchTo(tur); s.components['atis-sahnesi'].setView(tur === 'dort' ? 'yan' : 'yakin'); } // görüntü yerleşene kadar pus kalkmaz, geçiş görülmez
      say(ON);
    } catch (e) {
      console.error(e);
      say('VR açılamadı. Bir deneyin adına bas, açılan sayfanın üstündeki "VR\'da aç" düğmesini dene.');
    } finally { busy = false; }
  }

  const OFF = note.textContent, ON = 'Deneyler arasında gözlükten çıkmadan geçebilirsin.';
  function show(yes) {
    if (yes === on) return;
    on = yes;
    main.textContent = on ? "VR'da başla" : 'VR gözlükte aç';
    say(on ? ON : OFF);
    for (const b of cards) b.hidden = !on;
    if (!on && frame) { frame.remove(); frame = null; }
    if (on && location.protocol !== 'file:' && !(navigator.connection || {}).saveData) {
      if (document.readyState === 'complete') prepare(); else addEventListener('load', prepare, { once: true });
    }
  }
  const check = () => { if (xr && xr.isSessionSupported && !phone) xr.isSessionSupported('immersive-vr').then(show, () => {}); };
  check();
  if (xr && xr.addEventListener) xr.addEventListener('devicechange', check); // bilgisayara sonradan bağlanan gözlük

  main.addEventListener('click', () => { if (on) enter(); else how.showModal(); });
  for (const b of cards) b.addEventListener('click', () => enter(b.dataset.vr));

  // ---- "VR gözlükte aç" penceresi ----
  const COPY = $('adresKopyala').textContent;
  if (location.protocol === 'https:') $('adres').textContent = (location.host + location.pathname).replace(/(\/|\/index\.html)$/, '');
  $('adresKopyala').addEventListener('click', async e => {
    const b = e.currentTarget;
    let done = false;
    try { await navigator.clipboard.writeText('https://' + $('adres').textContent + '/'); done = true; } catch { getSelection().selectAllChildren($('adres')); }
    b.textContent = done ? 'Kopyalandı' : 'Seçili, elle kopyala';
    setTimeout(() => { b.textContent = COPY; }, 2000);
  });
  how.addEventListener('click', e => { if (e.target === how) how.close(); }); // dışına tıklayınca kapanır
})();
