/* controls.js: sayfadaki denetimleri, ölçümleri ve grafikleri deneye bağlar. */
(function (root) {
  const sim = root.deney, { sayi, kisa } = root.Yazi, { Grafik, fillTable } = root.Grafikler, { tur } = sim.params;
  const $ = id => document.getElementById(id), all = q => [...document.querySelectorAll(q)];
  const scene = $('sahne'), view = () => scene.components && scene.components['atis-sahnesi'];
  const store = (k, v) => { try { sessionStorage.setItem(k, v); } catch {} };
  const read = k => { try { return sessionStorage.getItem(k); } catch { return null; } };

  // Her sayfada bu denetimlerin yalnızca o atışla ilgili olanları bulunur.
  const present = (map, id) => Object.fromEntries(Object.entries(map).filter(e => $(id(e))));
  const sliders = present({
    v0: ['ilkHiz', ' m/s'], v0b: ['ilkHiz2', ' m/s'], angle: ['aci', '°'], angleB: ['aci2', '°'],
    h: ['yukseklik', ' m'], m1: ['kutle1', ' kg'], m2: ['kutle2', ' kg']
  }, e => e[1][0]);
  const tenth = x => Math.round(x * 10) / 10;
  const box = id => { const b = $(id + 'Deger'); return b.tagName === 'INPUT' ? b : null; }; // açıda kutu yoktur
  for (const key in sliders) {
    const [id, unit] = sliders[key], line = $(id), field = box(id), min = Number(line.min), max = Number(line.max);
    // Çizgi tam sayılarda durur; ara değer kutuya yazılır.
    line.addEventListener('input', () => { warn(id, ''); sim.set(key, Math.round(line.value)); line.value = sim.params[key]; });
    if (!field) continue;
    const parse = () => { const s = field.value.trim().replace(',', '.'); return s && isFinite(s) ? tenth(Number(s)) : NaN; };
    const change = by => { warn(id, ''); field.dataset.yaz = ''; sim.set(key, tenth(Math.max(min, Math.min(max, sim.params[key] + by)))); everything(); };
    // Yazarken geçerli her değer hemen uygulanır; kutudan çıkınca sınır denetlenir.
    field.addEventListener('focus', () => { warn(id, ''); field.select(); });
    field.addEventListener('input', () => { field.dataset.yaz = 1; const x = parse(); if (x >= min && x <= max) { warn(id, ''); sim.set(key, x); } });
    field.commit = () => {
      if (!field.dataset.yaz) return;
      const x = parse(), fit = Math.max(min, Math.min(max, x));
      field.dataset.yaz = '';
      if (isNaN(x)) warn(id, `Sayı yaz: ${min} ile ${max} arasında.`);
      else { if (fit !== x) warn(id, `${min} ile ${max}${unit} arasında olabilir; ${fit} yapıldı.`); sim.set(key, fit); }
      everything();
    };
    field.addEventListener('blur', field.commit);
    field.addEventListener('keydown', e => {
      const by = { ArrowUp: 1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[e.key];
      if (by) { e.preventDefault(); field.commit(); change(e.shiftKey ? by / 10 : by); field.select(); }
      else if (e.key === 'Enter') { field.commit(); field.select(); }
      else if (e.key === 'Escape') { field.dataset.yaz = ''; everything(); field.blur(); }
    });
    // Ok düğmeleri: bir basış 1 değiştirir, basılı tutunca sürer.
    all(`.adim[data-id=${id}]`).forEach(b => {
      const by = Number(b.dataset.yon);
      let timer = 0;
      const stop = () => { clearTimeout(timer); timer = 0; };
      const go = (shift, wait) => { change(shift ? by / 10 : by); timer = setTimeout(() => go(shift, 80), wait); };
      b.addEventListener('pointerdown', e => { if (e.button) return; if (document.activeElement) document.activeElement.blur(); stop(); go(e.shiftKey, 420); });
      for (const type of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(type, stop);
      b.addEventListener('click', e => { if (!e.detail) change(by); }); // ekran okuyucu ve klavye
    });
  }
  function warn(id, text) { const w = $(id + 'Uyari'); if (w) { w.textContent = text; w.hidden = !text; } }
  $('basaDon').addEventListener('click', () => { for (const key in sliders) warn(sliders[key][0], ''); if (sim.changed) { sim.restore(); store('gezegen', sim.params.gravity); } });
  const radios = (name, use) => all(`input[name=${name}]`).forEach(r => r.addEventListener('change', () => use(r.value)));
  radios('yercekimi', v => { sim.set('gravity', v); store('gezegen', v); });
  radios('hiz', v => sim.set('rate', Number(v)));
  $('ikinci').addEventListener('change', e => sim.set('compare', e.target.checked));
  if ($('tepedeDur')) $('tepedeDur').addEventListener('change', e => sim.set('stopTop', e.target.checked));

  // Sahnede gösterilenler
  const shows = present({ iz: 'trace', hizOku: 'velocity', bilesenler: 'components', ivmeOku: 'acceleration', onceki: 'ghost' }, e => e[0]);
  for (const id in shows) $(id).addEventListener('change', e => {
    if (!view()) return;
    view().show[shows[id]] = e.target.checked;
    view().layout();
  });

  // Bakış yeri
  const HINT = {
    yan: 'Sürükle: deneyin çevresinde dön. Tekerlek: yaklaş.', yakin: 'Sürükle: çevrene bak. W A S D: yürü. Tekerlek: yaklaş.',
    dusus: 'Sürükle: çevrene bak. W A S D: yürü. Tekerlek: yaklaş.', top: 'Sürükle: çevrene bak. Tekerlek: yaklaş.'
  };
  const touch = matchMedia('(pointer: coarse)').matches;
  function hint(name) {
    $('ipucu').textContent = touch ? 'Parmağınla çevir, iki parmakla yaklaştır.' : HINT[name];
    $('ipucu').classList.remove('sonuk');
  }
  document.addEventListener('bakildi', () => $('ipucu').classList.add('sonuk'));
  radios('bakis', v => { if (view()) view().setView(v); hint(v); });
  hint('yakin');

  // Paneller, tam ekran ve ses
  const narrow = matchMedia('(max-width: 980px)');
  function inset() {
    if (!view()) return;
    const w = id => ($(id).offsetParent === null && getComputedStyle($(id)).display === 'none' ? 0 : $(id).getBoundingClientRect().width);
    const s = narrow.matches ? [0, 0, 0, 0] : [w('sol'), w('sag'), document.querySelector('.ust').getBoundingClientRect().height, document.querySelector('.alt').getBoundingClientRect().height].map(Math.round);
    document.documentElement.style.setProperty('--sol', s[0] + 'px'); document.documentElement.style.setProperty('--sag', s[1] + 'px');
    document.documentElement.style.setProperty('--ust', s[2] + 'px'); document.documentElement.style.setProperty('--alt', s[3] + 'px');
    view().setInset({ left: s[0], right: s[1], top: s[2], bottom: s[3] });
  }
  function panels(hide) {
    document.body.classList.toggle('sade', hide);
    $('paneller').setAttribute('aria-pressed', hide);
    $('paneller').textContent = hide ? 'Panelleri göster' : 'Panelleri gizle';
    inset();
  }
  $('paneller').addEventListener('click', () => panels(!document.body.classList.contains('sade')));
  if (document.documentElement.requestFullscreen) {
    $('tamEkran').addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()));
    document.addEventListener('fullscreenchange', () => { $('tamEkran').textContent = document.fullscreenElement ? 'Tam ekrandan çık' : 'Tam ekran'; });
  } else $('tamEkran').hidden = true;
  function sound(on) {
    root.Ses.on = on;
    $('ses').setAttribute('aria-pressed', on);
    $('ses').textContent = on ? 'Ses açık' : 'Ses kapalı';
    store('ses', on ? 1 : 0);
  }
  function big(on) {
    document.documentElement.classList.toggle('buyuk', on);
    $('buyuk').setAttribute('aria-pressed', on);
    if (view()) { view().setBig(on); inset(); }
    store('buyuk', on ? 1 : 0);
  }
  $('buyuk').addEventListener('click', () => big(!document.documentElement.classList.contains('buyuk')));
  const help = () => { if (!$('yardim').open) $('yardim').showModal(); };
  $('yardimAc').addEventListener('click', help);
  $('yardim').addEventListener('click', e => { if (e.target === $('yardim')) $('yardim').close(); }); // dışına tıklayınca kapanır
  $('ses').addEventListener('click', () => { root.Ses.wake(); sound(!root.Ses.on); });
  sound(read('ses') !== '0');

  // Oynatma
  const toggle = () => { root.Ses.wake(); sim.toggle(); };
  $('baslat').addEventListener('click', toggle);
  $('sifirla').addEventListener('click', () => sim.reset());
  $('zaman').addEventListener('input', e => sim.seek(Number(e.target.value)));

  /* Fareyle kullanılan denetim odakta kalmaz; böylece Boşluk ve ok tuşları hemen deneyi yönetir.
     Klavyeyle gezen öğrencide odak yerinde kalır. */
  let pointer = false;
  addEventListener('pointerdown', () => { pointer = true; }, true);
  addEventListener('keydown', () => { pointer = false; }, true);
  for (const type of ['click', 'change']) document.addEventListener(type, () => {
    if (!pointer) return;
    const drop = () => { const a = document.activeElement; if (a && a.matches('input:not([type=text]), button, summary')) a.blur(); };
    if (type === 'change') drop();
    setTimeout(drop); // yazısına tıklanan seçenek odağı tıklamadan sonra alır
  });
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if ($('yardim').open) return;
    const typing = e.target.closest('input[type=text]');
    if (typing && e.code !== 'Space') return;  // kutuya yazılan rakamlar kısayol sayılmaz
    if (typing) typing.blur();                 // yazılan değer uygulanır, sonra atış başlar
    const views = { Digit1: 'yakin', Digit2: 'yan', Digit3: 'dusus', Digit4: 'top' };
    if (e.code === 'Space' && !e.target.closest('button, a, summary, input[type=checkbox], input[type=radio]')) { e.preventDefault(); toggle(); }
    else if (e.code === 'KeyR') sim.reset();
    else if (e.code === 'KeyH') help();
    else if (e.code === 'KeyP') panels(!document.body.classList.contains('sade'));
    else if (views[e.code] && view()) { view().setView(views[e.code]); hint(views[e.code]); }
  });

  // Sekmeler
  const tabs = all('[role=tab]');
  function open(tab, focus) {
    tabs.forEach(t => {
      const on = t === tab;
      t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
      $(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
    rows = -1;
    readouts();
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => open(t));
    t.addEventListener('keydown', e => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (step) open(tabs[(i + step + tabs.length) % tabs.length], true);
    });
  });

  // Grafikler: düşey (y) veya yatay (x) hareket
  const most = pick => Math.max(...sim.bodies.map(pick));
  const AXES = {
    y: [
      ['Yükseklik (m)', s => Math.max(0, s.y), 'm', () => [0, sim.maxHeight]],
      ['Düşey hız (m/s)', s => s.vy, 'm/s', () => [-most(i => -sim.at(sim.T, i).vy), Math.max(0, most(i => sim.at(0, i).vy))]],
      ['Düşey ivme (m/s²)', s => s.ay, 'm/s²', () => [-sim.g, 0]]
    ],
    x: [
      ['Yatay konum (m)', s => s.x, 'm', () => [0, Math.max(1, sim.maxRange)]],
      ['Yatay hız (m/s)', s => s.vx, 'm/s', () => [0, Math.max(1, most(i => sim.at(0, i).vx))]],
      ['Yatay ivme (m/s²)', s => s.ax, 'm/s²', () => [-sim.g, 0]]
    ]
  };
  const KEYS = ['Y', 'V', 'A'];
  const charts = KEYS.map((k, i) => new Grafik($('grafik' + k), sim, ...AXES.y[i].slice(1)));
  function axis(name) {
    KEYS.forEach((k, i) => {
      const [title, pick, unit, range] = AXES[name][i];
      $('baslik' + k).textContent = title;
      $('grafik' + k).setAttribute('aria-label', title + ' ile zaman grafiği');
      Object.assign(charts[i], { pick, unit, range, key: null });
      charts[i].draw();
    });
  }
  radios('eksen', axis);
  axis('y');

  const BUTTON = { hazir: 'Başlat', calisiyor: 'Durdur', durakladi: 'Devam et', bitti: 'Yeniden at' };
  if (tur === 'serbest') BUTTON.bitti = 'Yeniden bırak';
  function stateText() {
    const top = sim.topTime(0);
    if (sim.state === 'hazir') return tur === 'serbest' ? 'Bırakılmaya hazır' : 'Atılmaya hazır';
    if (sim.state === 'bitti') return 'Yere değdiği andaki değerler';
    if (sim.state === 'durakladi') return top > 0 && Math.abs(sim.t - top) < 1e-9 ? 'Tepe noktasında durduruldu' : 'Durduruldu';
    if (sim.t >= sim.duration(0)) return '1. top yere değdi, 2. top havada';
    return top === 0 ? 'Düşüyor' : sim.t < top ? 'Yükseliyor' : 'Alçalıyor';
  }
  const m = (x, unit, d = 2) => `<b>${sayi(x, d)} ${unit}</b>`;
  function resultText() {
    const p = sim.params;
    if (sim.state !== 'bitti') return '';
    const end = i => m(sim.at(sim.duration(i), i).speed, 'm/s');
    const one = i => ({
      serbest: () => `düşme süresi ${m(sim.duration(i), 's')}, yere değme sürati ${end(i)}`,
      dusey: () => `en büyük yükseklik ${m(sim.top(i), 'm')}, uçuş süresi ${m(sim.duration(i), 's')}, yere değme sürati ${end(i)}`,
      yatay: () => `menzil ${m(sim.range(i), 'm')}, uçuş süresi ${m(sim.duration(i), 's')}, yere değme sürati ${end(i)}`,
      egik: () => `menzil ${m(sim.range(i), 'm')}, en büyük yükseklik ${m(sim.top(i), 'm')}, uçuş süresi ${m(sim.duration(i), 's')}`
    })[tur]();
    if (!p.compare) { const s = one(0); return s[0].toLocaleUpperCase('tr-TR') + s.slice(1) + '.'; }
    if (tur === 'serbest') return `Kütleleri farklı olsa da iki top aynı anda, ${m(sim.T, 's')} sonra ve aynı süratle (${end(0)}) yere değdi.`;
    if (tur === 'yatay') return `Atılan top ${m(sim.range(0), 'm')} uzağa düştü, bırakılan top olduğu yere. İkisi de ${m(sim.T, 's')} sonra, aynı anda yere değdi.`;
    return `1. top: ${one(0)}.<br>2. top: ${one(1)}.`;
  }

  // Deneme listesi
  const PLACE = { dunya: 'Dünya', mars: 'Mars', ay: 'Ay' };
  const describe = r => [tur !== 'serbest' && kisa(r.v0) + ' m/s', tur === 'egik' && r.angle + '°', 'h ' + kisa(r.h) + ' m', kisa(r.m) + ' kg', PLACE[r.gravity]].filter(Boolean).join(', ');
  const cells = r => [sim.planar && sayi(r.range, 2), sayi(tur === 'serbest' ? r.speed : r.top, 2), sayi(r.T, 2)].filter(Boolean);
  let listed = -1;
  function trials() {
    const list = sim.records;
    if (list.length === listed) return;
    listed = list.length;
    $('denemeYok').hidden = listed > 0; $('denemeTablo').hidden = $('kopyala').hidden = !listed;
    $('sekmeDeneme').textContent = listed ? `Denemeler (${listed})` : 'Denemeler';
    $('denemeler').replaceChildren(...list.map(r => {
      const tr = document.createElement('tr');
      [describe(r), ...cells(r)].forEach(x => { const td = document.createElement('td'); td.textContent = x; tr.appendChild(td); });
      return tr;
    }).reverse());
  }
  $('kopyala').addEventListener('click', async () => {
    const head = all('#denemeTablo th').map(t => t.textContent).join('\t');
    const text = [head, ...sim.records.map(r => [describe(r), ...cells(r)].join('\t'))].join('\n');
    let done = false;
    try { await navigator.clipboard.writeText(text); done = true; } catch {}
    $('kopyala').textContent = done ? 'Kopyalandı' : 'Kopyalanamadı';
    setTimeout(() => { $('kopyala').textContent = 'Tabloyu kopyala'; }, 1800);
  });

  const outputs = present({
    oT: () => Math.min(sim.t, sim.duration(0)), oX: s => s.x, oY: s => Math.max(0, s.y), oHiz: s => s.speed,
    oVx: s => s.vx, oV: s => s.vy, oAx: s => s.ax, oA: s => s.ay
  }, e => e[0]);
  let rows = -1;
  const say = (el, text) => { if (el.textContent !== text) el.textContent = text; };

  function readouts() {
    const now = sim.now;
    for (const id in outputs) say($(id), sayi(outputs[id](now), 2));
    say($('durum'), stateText());
    $('zaman').value = sim.t;
    $('zaman').setAttribute('aria-valuetext', sayi(sim.t, 2) + ' saniye');
    $('zaman').style.setProperty('--dolu', (sim.t / sim.T * 100).toFixed(2) + '%');
    say($('zamanYazi'), sayi(sim.t, 2) + ' / ' + sayi(sim.T, 2) + ' s');
    if (!$('bolmeGrafik').hidden) charts.forEach(c => c.draw());
    const n = Math.floor(sim.t / sim.strobe) + (sim.t >= sim.duration(0) ? 1000 : 0);
    if (n !== rows && !$('bolmeVeri').hidden) { rows = n; fillTable($('tablo'), sim); }
    scaleNote();
  }
  function scaleNote() { if (view()) say($('olcek'), view().scaleNote()); }

  const AIR = { dunya: 'Hava direnci hesaba katılmaz.', mars: 'Mars\'ın havası çok incedir. Hava direnci hesaba katılmaz.', ay: 'Ay\'da hava yoktur: ne hava direnci vardır ne de ses duyulur.' };
  function everything() {
    const p = sim.params, v = view();
    for (const key in sliders) {
      const [id, unit] = sliders[key], el = $(id);
      el.value = p[key];
      el.style.setProperty('--dolu', (p[key] - el.min) / (el.max - el.min) * 100 + '%');
      const field = box(id);
      if (!field) { $(id + 'Deger').textContent = kisa(p[key]) + unit; continue; }
      if (!field.dataset.yaz) field.value = kisa(p[key]); // yazılmakta olan metne dokunma
      field.setAttribute('aria-valuenow', p[key]); field.setAttribute('aria-valuetext', kisa(p[key]) + unit);
      all(`.adim[data-id=${id}]`).forEach(b => b.setAttribute('aria-disabled', p[key] === Number(b.dataset.yon > 0 ? el.max : el.min)));
    }
    const pick = (name, test) => all(`input[name=${name}]`).forEach(r => { r.checked = test(r.value); });
    pick('yercekimi', x => x === p.gravity);
    pick('hiz', x => Number(x) === p.rate);
    $('ikinci').checked = p.compare;
    $('ikinciAyar').hidden = $('anahtar').hidden = !p.compare;
    if (v) {
      for (const id in shows) $(id).checked = v.show[shows[id]];
      pick('bakis', x => x === v.view);
    }
    if ($('tepedeDur')) $('tepedeDur').checked = p.stopTop;
    $('basaDon').setAttribute('aria-disabled', !sim.changed);
    say($('havaNotu'), AIR[p.gravity]);
    $('izAralik').textContent = sayi(sim.strobe, { 0.25: 2, 0.5: 1 }[sim.strobe] || 0);
    $('zaman').max = sim.T;
    $('baslat').textContent = BUTTON[sim.state];
    $('baslat').dataset.durum = sim.state;
    $('sonuc').innerHTML = resultText(); // yalnızca hesaplanan sayılar ve sabit metin
    rows = -1;
    trials();
    readouts();
  }

  sim.onChange(what => {
    if (what !== 'tick') everything();
    else if (sim.state === 'calisiyor') readouts();
    else scaleNote(); // yaklaşınca büyütme değişir
  });
  const start = () => { new ResizeObserver(inset).observe(document.querySelector('.alt')); narrow.addEventListener('change', inset); inset(); big(read('buyuk') === '1'); everything(); };
  everything();
  if (scene.hasLoaded) start(); else scene.addEventListener('loaded', start);

  // VR düğmesi yalnızca tarayıcı bir VR gözlüğü bildirdiğinde görünür.
  if (navigator.xr) navigator.xr.isSessionSupported('immersive-vr').then(ok => { $('vr').hidden = !ok; }).catch(() => {});
  $('vr').addEventListener('click', () => scene.enterVR());
})(self);
