/* paneller.js: panellerin açılıp kapanması, seyir modu, sahne üstündeki canlı grafikler ve ayarlar.
   Dört panel vardır: ust (menü), sol (değerler), sag (ölçümler), alt (oynatma). Kapanan panelin yerinde
   küçük bir sekme kalır. Oynatma kapanınca köşede Başlat/Durdur belirir. Sağ üstteki göz
   simgesi hepsini birden gizler (seyir modu) ve geri getirir. */
(function (root) {
  const $ = id => document.getElementById(id), all = q => [...document.querySelectorAll(q)], html = document.documentElement;
  const scene = $('sahne'), view = () => scene.components && scene.components['atis-sahnesi'];
  const store = (k, v) => { try { sessionStorage.setItem(k, v); } catch {} };
  const read = k => { try { return sessionStorage.getItem(k); } catch { return null; } };
  const NAMES = ['ust', 'sol', 'sag', 'alt'], el = { ust: document.querySelector('.ust'), sol: $('sol'), sag: $('sag'), alt: document.querySelector('.alt') };
  const narrow = matchMedia('(max-width: 980px)');
  const shut = new Set((read('kapali') || '').split(',').filter(n => NAMES.includes(n)));
  let before = [];            // seyir moduna geçmeden önce kapalı olanlar
  let card = false;           // grafikler sahnenin üstünde mi?
  const listeners = [];

  const cinema = () => NAMES.every(n => shut.has(n)); // öğretmenin seçtiği seyir modu

  // Sahnenin boş kalan alanını ölçer; kamera deneyi o alana ortalar.
  function inset() {
    if (!view()) return;
    const box = e => e.getBoundingClientRect(), size = (n, side) => shut.has(n) ? 0 : Math.round(box(el[n])[side]);
    const s = narrow.matches ? { ust: 0, sol: 0, sag: 0, alt: 0 } : { ust: size('ust', 'height'), sol: size('sol', 'width'), sag: size('sag', 'width'), alt: size('alt', 'height') };
    for (const n of NAMES) html.style.setProperty('--' + n, s[n] + 'px');
    const c = card ? box($('grafikKart')) : null, right = c && !narrow.matches ? Math.round(c.width) + 16 : s.sag;
    html.style.setProperty('--bos', right + 'px');
    // Ölçek notu ile yükseklik yazısı yan yana sığmıyorsa ikisi de daralır (1024 piksellik projeksiyon).
    document.body.classList.toggle('dar', !narrow.matches && innerWidth - s.sol - right < (html.classList.contains('buyuk') ? 650 : 570));
    view().setInset({ left: s.sol, right, top: narrow.matches ? 30 : s.ust, bottom: c && narrow.matches ? Math.round(c.height) + 124 : s.alt });
  }

  function apply() {
    const full = cinema(), chart = $('bolmeGrafik');
    if (!shut.has('sag')) card = false;
    NAMES.forEach(n => document.body.classList.toggle('k-' + n, shut.has(n)));
    document.body.classList.toggle('seyir', full);
    document.body.classList.toggle('kartli', card);
    const name = full ? 'Arayüzü göster' : 'Arayüzü gizle';
    $('gizle').setAttribute('aria-label', name); $('gizle').title = name + ' (P)';
    $('mini').hidden = !shut.has('alt');
    $('grafikKart').hidden = !card;
    // Grafikler tek kopyadır: ya sağ panelde ya da sahnenin üstündeki kartta durur.
    const home = card ? $('kartIci') : $('sag');
    if (chart.parentNode !== home) home.appendChild(chart);
    chart.hidden = !card && $('sekmeGrafik').getAttribute('aria-selected') !== 'true';
    all('.grafikDugme').forEach(b => b.setAttribute('aria-pressed', card));
    store('kapali', [...shut].join()); store('grafikKart', card ? 1 : 0);
    menu(false);
    inset();
    listeners.forEach(f => f());
  }
  /* Klavyeyle kapatılan panelin odağı onu geri açan düğmeye, açılanınki kapatma düğmesine geçer. */
  function toggle(name, focus) {
    if (shut.has(name)) shut.delete(name); else shut.add(name);
    apply();
    if (!focus) return;
    const target = cinema() ? $('gizle') : document.querySelector(`${shut.has(name) ? '.tutamak ' : '.kapat'}[data-panel=${name}]`);
    if (target) target.focus();
  }
  function setCinema(on, focus) {
    if (on === cinema()) return;
    if (on) { before = [...shut]; NAMES.forEach(n => shut.add(n)); }
    else { shut.clear(); if (before.length < NAMES.length) before.forEach(n => shut.add(n)); }
    apply();
    if (focus) $('gizle').focus();
  }
  function setCard(on) {
    if (on && !shut.has('sag')) shut.add('sag');
    card = on;
    apply();
  }
  all('[data-panel]').forEach(b => b.addEventListener('click', e => toggle(b.dataset.panel, !e.detail)));
  all('.grafikDugme').forEach(b => b.addEventListener('click', () => setCard(!card)));
  $('kartKapat').addEventListener('click', () => setCard(false));
  $('gizle').addEventListener('click', e => setCinema(!cinema(), !e.detail));

  // Her grafik başlığına tıklanınca kapanır; kalanlar boşalan yere yayılır.
  all('.grafik h2 button').forEach(b => b.addEventListener('click', () => {
    const open = b.getAttribute('aria-expanded') !== 'true';
    b.setAttribute('aria-expanded', open);
    b.closest('.grafik').classList.toggle('kapali', !open);
  }));

  /* Bütün paneller kapalıyken köşede yalnızca Başlat/Durdur durur. Öteki düğmeler fare onun üstüne
     gelince (CSS), dokunmatik ekranda dokununca 3 saniyeliğine, klavyede odaklanınca açılır. */
  let timer = 0;
  function wake(e) {
    if (!e || e.pointerType !== 'touch') return;
    document.body.classList.add('dokundu');
    clearTimeout(timer);
    timer = setTimeout(() => document.body.classList.remove('dokundu'), 3000);
  }
  addEventListener('pointerdown', wake, { passive: true });

  // Ayarlar menüsü
  function menu(open) {
    $('ayarMenu').hidden = !open;
    $('ayarAc').setAttribute('aria-expanded', open);
  }
  $('ayarAc').addEventListener('click', () => { menu($('ayarMenu').hidden); if (!$('ayarMenu').hidden) $('buyuk').focus({ focusVisible: false }); });
  addEventListener('pointerdown', e => { if (!$('ayarMenu').hidden && !e.target.closest('#ayarMenu, #ayarAc')) menu(false); }, true);
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
    if (!$('ayarMenu').hidden) { menu(false); $('ayarAc').focus(); } else if (cinema()) setCinema(false);
  });
  function big(on) {
    html.classList.toggle('buyuk', on);
    $('buyuk').checked = on;
    if (view()) { view().setBig(on); inset(); }
    store('buyuk', on ? 1 : 0);
  }
  $('buyuk').addEventListener('change', e => big(e.target.checked));
  function sound(on) {
    root.Ses.on = on;
    $('ses').checked = on;
    store('ses', on ? 1 : 0);
  }
  $('ses').addEventListener('change', e => { root.Ses.wake(); sound(e.target.checked); });
  sound(read('ses') !== '0');
  if (html.requestFullscreen) {
    $('tamEkran').addEventListener('change', e => (e.target.checked ? html.requestFullscreen() : document.exitFullscreen()).catch(() => { $('tamEkran').checked = !!document.fullscreenElement; }));
    document.addEventListener('fullscreenchange', () => { $('tamEkran').checked = !!document.fullscreenElement; });
  } else $('tamEkran').closest('label').hidden = true;

  root.Paneller = {
    inset,
    cinema: () => setCinema(!cinema()),
    // G: sağ panel açıksa Grafikler sekmesine, değilse sahnenin üstündeki karta
    charts: () => { if (shut.has('sag')) setCard(!card); else $('sekmeGrafik').click(); },
    chartsVisible: () => card || (!shut.has('sag') && !$('bolmeGrafik').hidden),
    onChange: f => listeners.push(f),
    start() {
      card = read('grafikKart') === '1' && shut.has('sag');
      const watch = new ResizeObserver(inset);
      [el.alt, el.ust, $('grafikKart')].forEach(e => watch.observe(e));
      narrow.addEventListener('change', inset);
      apply(); big(read('buyuk') === '1');
    }
  };
})(self);
