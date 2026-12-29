/* controls.js: sayfadaki kontrol panelini, ölçümleri ve grafikleri deneye bağlar. */
(function (root) {
  const sim = root.deney, { sayi } = root.Yazi, { Grafik, fillTable } = root.Grafikler;
  const $ = id => document.getElementById(id);
  const scene = $('sahne');

  // Değişkenler
  // Her sayfada bu denetimlerin yalnızca o atışla ilgili olanları bulunur.
  const present = (map, id) => Object.fromEntries(Object.entries(map).filter(e => $(id(e))));
  const sliders = present({
    v0: ['ilkHiz', ' m/s'], v0b: ['ilkHiz2', ' m/s'], angle: ['aci', '°'], angleB: ['aci2', '°'],
    h: ['yukseklik', ' m'], m1: ['kutle1', ' kg'], m2: ['kutle2', ' kg']
  }, e => e[1][0]);
  for (const key in sliders) $(sliders[key][0]).addEventListener('input', e => sim.set(key, Number(e.target.value)));
  const radios = (name, key, cast) => document.querySelectorAll(`input[name=${name}]`)
    .forEach(r => r.addEventListener('change', () => sim.set(key, cast(r.value))));
  radios('yercekimi', 'gravity', String);
  radios('hiz', 'rate', Number);
  $('ikinci').addEventListener('change', e => sim.set('compare', e.target.checked));
  if ($('tepedeDur')) $('tepedeDur').addEventListener('change', e => sim.set('stopTop', e.target.checked));

  // Görünüm
  const views = present({ iz: 'trace', hizOku: 'velocity', bilesenler: 'components', ivmeOku: 'acceleration' }, e => e[0]);
  for (const id in views) $(id).addEventListener('change', e => {
    const c = scene.components['atis-sahnesi'];
    if (c) c.show[views[id]] = e.target.checked;
  });

  // Bilgisayarda ayarlar hep açıktır; telefonda öğrenci açıp kapatır.
  const narrow = matchMedia('(max-width: 980px)');
  narrow.addEventListener('change', () => { if (!narrow.matches) $('ayarlar').open = true; });

  // Bakış yeri (gerçekçi sahası olan sayfalarda)
  const view = () => scene.components['atis-sahnesi'];
  document.querySelectorAll('input[name=bakis]').forEach(r => r.addEventListener('change', () => view() && view().setNear(r.value === 'yakin')));

  // Düğmeler ve klavye
  $('baslat').addEventListener('click', () => sim.toggle());
  $('sifirla').addEventListener('click', () => sim.reset());
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.code === 'Space' && !e.target.closest('button, summary, input[type=checkbox], input[type=radio]')) {
      e.preventDefault(); sim.toggle();
    } else if (e.key === 'r' || e.key === 'R') sim.reset();
  });

  // Grafikler: düşey (y) veya yatay (x) hareket
  const most = pick => Math.max(...sim.bodies.map(pick));
  const AXES = {
    y: [
      ['Yükseklik (m)', s => Math.max(0, s.y), 'm', () => [0, sim.maxHeight]],
      [sim.planar ? 'Düşey hız (m/s)' : 'Hız (m/s)', s => s.vy, 'm/s',
        () => [-most(i => -sim.at(sim.T, i).vy), Math.max(0, most(i => sim.at(0, i).vy))]],
      [sim.planar ? 'Düşey ivme (m/s²)' : 'İvme (m/s²)', s => s.ay, 'm/s²', () => [-sim.g, 0]]
    ],
    x: [
      ['Yatay konum (m)', s => s.x, 'm', () => [0, Math.max(1, sim.maxRange)]],
      ['Yatay hız (m/s)', s => s.vx, 'm/s', () => [0, Math.max(1, most(i => sim.at(0, i).vx))]],
      ['Yatay ivme (m/s²)', s => s.ax, 'm/s²', () => [-sim.g, 0]]
    ]
  };
  const charts = ['Y', 'V', 'A'].map((k, i) => {
    const [, pick, unit, range] = AXES.y[i];
    return new Grafik($('grafik' + k), sim, pick, unit, range);
  });
  document.querySelectorAll('input[name=eksen]').forEach(r => r.addEventListener('change', () => {
    ['Y', 'V', 'A'].forEach((k, i) => {
      const [title, pick, unit, range] = AXES[r.value][i];
      $('baslik' + k).textContent = title + ' – zaman (s)';
      $('grafik' + k).setAttribute('aria-label', title + ' zaman grafiği');
      Object.assign(charts[i], { pick, unit, range, key: null });
      charts[i].draw();
    });
  }));

  const tur = sim.params.tur;
  const BUTTON = { hazir: 'Başlat', calisiyor: 'Durdur', durakladi: 'Devam et', bitti: 'Tekrar başlat' };
  function stateText() {
    const top = sim.topTime(0);
    if (sim.state === 'hazir') return 'Hazır';
    if (sim.state === 'bitti') return 'Yere değdi';
    if (sim.state === 'durakladi') return top > 0 && sim.t === top ? 'Tepe noktasında durduruldu' : 'Durduruldu';
    if (sim.t >= sim.duration(0)) return '1. cisim yere değdi';
    return top === 0 ? 'Düşüyor' : sim.t < top ? 'Yükseliyor' : 'Alçalıyor';
  }

  function resultText() {
    const p = sim.params, m = (x, unit, d = 2) => sayi(x, d) + ' ' + unit;
    const impact = m(sim.at(sim.T).speed, 'm/s');
    if (tur === 'serbest') return sim.state !== 'bitti'
      ? 'Düşme süresi ve son sürat, cisim yere değince burada görünür.'
      : `Düşme süresi ${m(sim.T, 's', 3)}, yere değme anındaki sürat ${impact}` +
        (p.compare ? '. İki cisim de aynı anda yere değdi.' : '.');
    if (sim.state !== 'bitti') return tur === 'dusey'
      ? 'En büyük yükseklik ve uçuş süresi, cisim yere değince burada görünür.'
      : 'Menzil ve uçuş süresi, cisim yere değince burada görünür.';
    if (tur === 'yatay') return `Uçuş süresi ${m(sim.T, 's', 3)}, menzil ${m(sim.range(0), 'm')}, yere değme anındaki sürat ${impact}` +
      (p.compare ? '. Bırakılan cisim de aynı anda yere değdi.' : '.');
    const one = i => (tur === 'egik' ? `menzil ${m(sim.range(i), 'm')}, ` : '') +
      `en büyük yükseklik ${m(sim.top(i), 'm')}, uçuş süresi ${m(sim.duration(i), 's', 3)}`;
    if (p.compare) return `1. cisim: ${one(0)}. 2. cisim: ${one(1)}.`;
    const text = one(0);
    return text[0].toLocaleUpperCase('tr-TR') + text.slice(1) + `, yere değme anındaki sürat ${impact}.`;
  }

  const outputs = present({
    oT: () => Math.min(sim.t, sim.duration(0)), oX: s => s.x, oY: s => Math.max(0, s.y), oHiz: s => s.speed,
    oVx: s => s.vx, oV: s => s.vy, oAx: s => s.ax, oA: s => s.ay
  }, e => e[0]);
  let rows = -1;

  function showScale() {
    const o = $('olcek'), text = o && view() ? view().scaleNote() : '';
    if (o && o.textContent !== text) o.textContent = text;
  }

  function readouts() {
    const now = sim.now;
    for (const id in outputs) $(id).textContent = sayi(outputs[id](now), 2);
    const text = stateText();
    if ($('durum').textContent !== text) $('durum').textContent = text;
    charts.forEach(c => c.draw());
    showScale();
    const n = Math.floor(sim.t / sim.strobe) + (sim.t >= sim.duration(0) ? 1000 : 0);
    if (n !== rows) { rows = n; fillTable($('tablo'), sim); }
  }

  function everything() {
    const p = sim.params;
    for (const key in sliders) {
      const [id, unit] = sliders[key];
      $(id).value = p[key];
      $(id + 'Deger').textContent = sayi(p[key], 0) + unit;
    }
    document.querySelectorAll('input[name=yercekimi]').forEach(r => { r.checked = r.value === p.gravity; });
    document.querySelectorAll('input[name=hiz]').forEach(r => { r.checked = Number(r.value) === p.rate; });
    document.querySelectorAll('input[name=bakis]').forEach(r => { r.checked = !!view() && (r.value === 'yakin') === view().near; });
    $('ikinci').checked = p.compare;
    $('ikinciKutle').hidden = $('anahtar').hidden = !p.compare;
    const c = scene.components['atis-sahnesi'];
    if (c) for (const id in views) $(id).checked = c.show[views[id]];
    if ($('tepedeDur')) $('tepedeDur').checked = p.stopTop;
    if ($('izAralik')) $('izAralik').textContent = sayi(sim.strobe, { 0.25: 2, 0.5: 1 }[sim.strobe] || 0);
    $('baslat').textContent = BUTTON[sim.state];
    $('sonuc').textContent = resultText();
    rows = -1;
    readouts();
  }

  sim.onChange(what => {
    if (what !== 'tick') everything();
    else if (sim.state === 'calisiyor') readouts();
    else showScale(); // yaklaşınca büyütme değişir
  });
  everything();
  if (scene.hasLoaded) everything(); else scene.addEventListener('loaded', everything);

  // VR düğmesi yalnızca tarayıcı bir VR gözlüğü bildirdiğinde görünür.
  if (navigator.xr) navigator.xr.isSessionSupported('immersive-vr')
    .then(ok => { $('vr').hidden = !ok; }).catch(() => {});
  $('vr').addEventListener('click', () => scene.enterVR());
})(self);
