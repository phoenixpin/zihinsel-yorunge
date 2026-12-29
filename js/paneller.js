/* paneller.js: panellerin açılıp kapanması, seyir modu, sahne üstündeki canlı grafikler ve ayarlar.
   Dört panel vardır: ust (menü), sol (değerler), sag (ölçümler), alt (oynatma). Kapanan panelin yerinde
   küçük bir sekme kalır. Oynatma kapanınca köşede Başlat/Durdur belirir. Fare sahneye geçince hepsi
   kendiliğinden çekilir; elle hepsini kapatmak ise seyir modudur ve kenara gitmekle bozulmaz. */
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
  let away = false;           // fare sahnedeyken arayüz kendiliğinden çekildi mi?
  const listeners = [];

  const cinema = () => NAMES.every(n => shut.has(n)); // öğretmenin seçtiği seyir modu
  const closed = n => away || shut.has(n);

  // Sahnenin boş kalan alanını ölçer; kamera deneyi o alana ortalar.
  function inset() {
    if (!view()) return;
    const box = e => e.getBoundingClientRect(), size = (n, side) => closed(n) ? 0 : Math.round(box(el[n])[side]);
    const s = narrow.matches ? { ust: 0, sol: 0, sag: 0, alt: 0 } : { ust: size('ust', 'height'), sol: size('sol', 'width'), sag: size('sag', 'width'), alt: size('alt', 'height') };
    for (const n of NAMES) html.style.setProperty('--' + n, s[n] + 'px');
    const c = card ? box($('grafikKart')) : null, right = c && !narrow.matches ? Math.round(c.width) + 16 : s.sag;
    html.style.setProperty('--bos', right + 'px');
    view().setInset({ left: s.sol, right, top: s.ust, bottom: c && narrow.matches ? Math.round(c.height) + 124 : s.alt });
  }

  function apply() {
    const full = NAMES.every(closed), chart = $('bolmeGrafik');
    if (!closed('sag')) card = false;
    NAMES.forEach(n => document.body.classList.toggle('k-' + n, closed(n)));
    document.body.classList.toggle('seyir', full);
    document.body.classList.toggle('kartli', card);
    $('mini').hidden = !closed('alt');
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
    const target = cinema() ? $('panelleriAc') : document.querySelector(`${shut.has(name) ? '.tutamak ' : '.kapat'}[data-panel=${name}]`);
    if (target) target.focus();
  }
  function setCinema(on, focus) {
    if (on === cinema()) return;
    if (on) { away = false; before = [...shut]; NAMES.forEach(n => shut.add(n)); }
    else { away = false; shut.clear(); if (before.length < NAMES.length) before.forEach(n => shut.add(n)); }
    apply();
    if (focus) $(on ? 'miniBaslat' : 'seyirAc').focus();
  }
  function setCard(on) {
    if (on && !closed('sag')) shut.add('sag');
    card = on;
    apply();
  }
  all('[data-panel]').forEach(b => b.addEventListener('click', e => toggle(b.dataset.panel, !e.detail)));
  all('.grafikDugme').forEach(b => b.addEventListener('click', () => setCard(!card)));
  $('kartKapat').addEventListener('click', () => setCard(false));
  $('seyirAc').addEventListener('click', e => setCinema(true, !e.detail));
  $('panelleriAc').addEventListener('click', e => { if (away) { hide(false); hold = Date.now() + 4000; } else if (cinema()) setCinema(false, !e.detail); else { shut.clear(); apply(); } });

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

  /* Kendiliğinden gizlenme: fare panellerden çıkıp sahnede kalınca arayüz çekilir, ekranın kenarına
     gidince geri gelir. Dokunmatik ekranda ve dar ekranda çalışmaz. */
  const mouse = matchMedia('(hover: hover) and (pointer: fine)'), WAIT = 1200, EDGE = 26;
  let auto = read('gizlen') !== '0', leave = 0, hold = Date.now() + 3500;
  const PARTS = '.ust, .sol, .sag, .alt, .kart, .tutamak, #ayarMenu, #yardim';
  function hide(on) {
    clearTimeout(leave); leave = 0;
    if (on === away) return;
    away = on;
    apply();
  }
  // Yazı yazarken, klavyeyle gezerken veya bir pencere açıkken arayüz kaybolmaz.
  const busy = () => !$('ayarMenu').hidden || $('yardim').open || !!(document.activeElement && document.activeElement.closest(PARTS));
  function retreat() {
    clearTimeout(leave);
    leave = setTimeout(() => { leave = 0; if (!auto || cinema() || narrow.matches || !mouse.matches) return; if (busy()) retreat(); else hide(true); }, Math.max(WAIT, hold - Date.now()));
  }
  addEventListener('pointermove', e => {
    if (!auto || e.pointerType !== 'mouse' || e.buttons || cinema() || narrow.matches) return;
    const inside = e.target.closest && e.target.closest(PARTS), mini = e.target.closest && e.target.closest('.mini');
    if (away) {
      const edge = e.clientX < EDGE || e.clientY < EDGE || e.clientX > innerWidth - EDGE || e.clientY > innerHeight - EDGE;
      if (edge && !mini) hide(false);
    } else if (inside || mini) { clearTimeout(leave); leave = 0; } else if (!leave) retreat();
  }, { passive: true });
  document.addEventListener('mouseleave', () => { if (auto && !away && !leave) retreat(); });
  addEventListener('keydown', e => { if (e.key === 'Tab' && away) hide(false); }); // klavyeyle gezen paneli bulabilsin
  $('gizlen').checked = auto;
  $('gizlen').addEventListener('change', e => { auto = e.target.checked; store('gizlen', auto ? 1 : 0); if (!auto) hide(false); });

  // Ayarlar menüsü
  function menu(open) {
    $('ayarMenu').hidden = !open;
    $('ayarAc').setAttribute('aria-expanded', open);
  }
  $('ayarAc').addEventListener('click', () => { menu($('ayarMenu').hidden); if (!$('ayarMenu').hidden) $('buyuk').focus({ focusVisible: false }); });
  addEventListener('pointerdown', e => { if (!$('ayarMenu').hidden && !e.target.closest('#ayarMenu, #ayarAc')) menu(false); }, true);
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || $('yardim').open) return;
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
    charts: () => { if (closed('sag')) setCard(!card); else $('sekmeGrafik').click(); },
    chartsVisible: () => card || (!closed('sag') && !$('bolmeGrafik').hidden),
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
