/* controls.js: sayfadaki denetimleri, ölçümleri ve grafikleri deneye bağlar. */
(function (root) {
  const sim = root.deney, { sayi, kisa, birim, mesafe } = root.Yazi, { Grafik, fillTable } = root.Grafikler, { tur } = sim.params, { four } = sim, DORT = root.Deney.DORT.map(n => n.split(' ')[0]);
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
    const [id, unit] = sliders[key], line = $(id), field = box(id);
    if (!field) { line.addEventListener('input', () => sim.set(key, Number(line.value))); continue; }
    const min = Number(line.dataset.min), max = () => sim.max(key);
    line.addEventListener('input', () => { warn(id, ''); sim.set(key, sim.fromLine(key, Number(line.value))); });
    // "12,5", "40.000", "40 km" ve "1.400 m/s" aynı kutuya yazılabilir.
    const parse = () => {
      let s = field.value.trim().toLowerCase().replace(/\s/g, ''), k = 1;
      if (key === 'h' && s.endsWith('km')) { k = 1000; s = s.slice(0, -2); } else s = s.replace(/(m\/s|kg|m)$/, '');
      s = /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(',', '.');
      return s && isFinite(s) ? tenth(Number(s) * k) : NaN;
    };
    const change = by => { warn(id, ''); field.dataset.yaz = ''; sim.set(key, sim.nudge(key, by)); everything(); };
    // Yazarken geçerli her değer hemen uygulanır; kutudan çıkınca sınır denetlenir.
    field.addEventListener('focus', () => { warn(id, ''); field.select(); });
    field.addEventListener('input', () => { field.dataset.yaz = 1; const x = parse(); if (x >= min && x <= max()) { warn(id, ''); sim.set(key, x); } });
    field.commit = () => {
      if (!field.dataset.yaz) return;
      const x = parse(), top = max(), fit = Math.max(min, Math.min(top, x));
      field.dataset.yaz = '';
      if (isNaN(x)) warn(id, `Sayı yaz: ${min} ile ${kisa(top)} arasında.`);
      else { if (fit !== x) warn(id, x > top && key[0] !== 'm' ? `En çok ${kisa(top)}${unit}: atmosfer sınırı.` : `${min} ile ${kisa(top)}${unit} arasında olabilir; ${kisa(fit)} yapıldı.`); sim.set(key, fit); }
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
  radios('yercekimi', v => {
    const before = { ...sim.params };
    sim.set('gravity', v); store('gezegen', v);
    for (const key of ['v0', 'v0b']) if (sliders[key]) warn(sliders[key][0], sim.params[key] < before[key] ? `Burada en çok ${kisa(sim.params[key])} m/s: daha hızlısı 100 km'yi aşar.` : '');
  });
  all('[data-h]').forEach(b => b.addEventListener('click', () => { warn('yukseklik', ''); sim.set('h', Number(b.dataset.h)); }));
  const { RATES } = root.Deney;
  all('.hizDugme').forEach(b => b.addEventListener('click', () => sim.set('rate', RATES[(RATES.indexOf(sim.params.rate) + 1) % RATES.length])));
  radios('hiz', v => sim.set('rate', Number(v)));
  radios('kalite', v => { store('kalite', v); scene.components.kalite.set(v); });
  if (!four) $('ikinci').addEventListener('change', e => sim.set('compare', e.target.checked));
  if ($('tepedeDur')) $('tepedeDur').addEventListener('change', e => sim.set('stopTop', e.target.checked));

  // Sahnede gösterilenler
  const shows = present({ iz: 'trace', hizOku: 'velocity', vxOku: 'vx', vyOku: 'vy', ivmeOku: 'acceleration', onceki: 'ghost', harfler: 'letters', harfOku: 'frozen', esan: 'links', cember: 'circle' }, e => e[0]);
  for (const id in shows) $(id).addEventListener('change', e => {
    if (!view()) return;
    view().show[shows[id]] = e.target.checked;
    view().layout();
  });

  // Bakış yeri
  const PULL = { serbest: 'Sarı halkayı yukarı çek: yükseklik değişir.', dusey: 'Okun ucundaki halkayı çek: hız değişir.', yatay: 'Okun ucundaki halkayı çek: hız değişir.', egik: 'Okun ucundaki halkayı çek: hız ve açı değişir.', dort: 'Okun ucundaki halkayı çek: hız ve açı değişir.' }[tur];
  const HINT = { yan: PULL + ' Boş yeri sürükle: çevresinde dön.', yakin: PULL + ' Boş yeri sürükle: çevrene bak.', dusus: 'Sürükle: çevrene bak. Yere tıkla: oraya yürü. Tekerlek: yaklaş.', top: 'Sürükle: çevrene bak. Tekerlek: yaklaş.' };
  const touch = matchMedia('(pointer: coarse)').matches;
  let pulled = read('cekildi') === '1'; // tutup çekmeyi öğrendiyse öteki hareketler anlatılır
  function hint(name) {
    const known = touch ? 'Parmağınla çevir, iki parmakla yaklaştır. Yere dokun: oraya yürü.' : 'Sürükle: çevrene bak. Yere tıkla veya W A S D: yürü. Tekerlek: yaklaş.';
    $('ipucu').textContent = name === 'yakin' && pulled ? known : name === 'yan' && pulled ? (touch ? 'Parmağınla çevir, iki parmakla yaklaştır.' : 'Sürükle: deneyin çevresinde dön. Tekerlek: yaklaş.')
      : touch ? (name === 'dusus' || name === 'top' ? 'Parmağınla çevir, iki parmakla yaklaştır.' : PULL) : HINT[name];
    $('ipucu').classList.remove('sonuk');
  }
  document.addEventListener('bakildi', () => $('ipucu').classList.add('sonuk'));
  document.addEventListener('tutuldu', () => { pulled = true; store('cekildi', 1); $('ipucu').classList.add('sonuk'); });
  radios('bakis', v => { if (view()) view().setView(v); hint(v); });
  hint(four ? 'yan' : 'yakin');

  const help = () => { if (!$('yardim').open) $('yardim').showModal(); };
  $('yardimAc').addEventListener('click', help);
  $('yardim').addEventListener('click', e => { if (e.target === $('yardim')) $('yardim').close(); }); // dışına tıklayınca kapanır

  // Oynatma
  const toggle = () => { root.Ses.wake(); sim.toggle(); };
  for (const id of ['baslat', 'miniBaslat']) $(id).addEventListener('click', toggle);
  for (const id of ['sifirla', 'miniSifirla']) $(id).addEventListener('click', () => sim.reset());
  // Klavyesi olmayan akıllı tahtada bakış yeri köşedeki düğmeyle sırayla değişir.
  const VIEWS = ['yakin', 'yan', 'dusus', 'top'], go = v => { if (view()) { view().setView(v); hint(v); } };
  $('miniBakis').addEventListener('click', () => { if (view()) go(VIEWS[(VIEWS.indexOf(view().view) + 1) % 4]); });
  $('zaman').addEventListener('input', e => sim.seek(Number(e.target.value)));
  /* Çubuğun üstündeki harfler: etkinlik kâğıtlarındaki noktalar (simulation.js, moments). Basınca top o ana gider ve durur. */
  let letters = [], placed = '';
  function moments() {
    const list = sim.moments, key = list.map(m => m.ad + m.t).join() + sim.T;
    if (key === placed) return;
    placed = key;
    letters = list.map(({ ad, t, not }) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = ad; b.title = `${not}: ${sayi(t, 2)} s`; b.setAttribute('aria-label', `${ad} noktası. ${not}, ${sayi(t, 2)} saniye`);
      b.style.setProperty('--yer', (t / sim.T).toFixed(5)); b.addEventListener('click', () => sim.seek(t));
      return { b, t };
    });
    $('anlar').replaceChildren(...letters.map(l => l.b));
    $('anlar').parentNode.classList.toggle('harfli', letters.length > 0);
    spread();
  }
  // Uzun atışta A, B ve C çubuğun başında üst üste düşer: harfler yan yana dizilir, altlarındaki çizgi gerçek yerinde kalır.
  function spread() {
    const W = $('anlar').clientWidth;
    if (!W || !letters.length) return;
    const gap = letters[0].b.offsetWidth - 2, at = letters.map(l => l.t / sim.T * W), x = at.slice();
    for (let i = 1; i < x.length; i++) x[i] = Math.max(x[i], x[i - 1] + gap);
    for (let i = x.length - 1, end = W; i >= 0; i--) { x[i] = Math.min(x[i], end); end = x[i] - gap; }
    letters.forEach((l, i) => l.b.style.setProperty('--kay', (x[i] - at[i]).toFixed(1) + 'px'));
  }
  new ResizeObserver(spread).observe($('anlar'));

  // Eski tarayıcı (Firefox 120 ve öncesi, 2022'den eski Chrome ve Safari) seçili düğmeyi CSS ile (:has) bulamaz.
  if (!CSS.supports('selector(:has(a))')) setInterval(() => all('.secim input').forEach(i => { i.parentNode.classList.toggle('secili', i.checked); i.parentNode.classList.toggle('odak', i.matches(':focus-visible')); }), 150);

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
    if (document.querySelector('dialog[open]')) return;
    const typing = e.target.closest('input[type=text]');
    if (typing && e.code !== 'Space') return;  // kutuya yazılan rakamlar kısayol sayılmaz
    if (typing) typing.blur();                 // yazılan değer uygulanır, sonra atış başlar
    if (e.code === 'Space' && !e.target.closest('button, a, summary, input[type=checkbox], input[type=radio]')) { e.preventDefault(); toggle(); }
    else if (e.code === 'KeyR') sim.reset();
    // Durmuşken izi oluşturan noktaların beşte biri kadar ileri veya geri
    else if (e.key === '.' || e.key === ',') sim.seek(sim.t + (e.key === '.' ? 1 : -1) * sim.strobe / 5);
    else if (e.code === 'KeyH') help();
    else if (e.code === 'KeyP') root.Paneller.cinema();
    else if (e.code === 'KeyG') root.Paneller.charts();
    else if (/^(Digit|Numpad)[1-4]$/.test(e.code)) go(VIEWS[e.code.slice(-1) - 1]);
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
  const charts = KEYS.map(k => new Grafik($('grafik' + k), sim));
  if (four) $('grafikA').classList.add('ustuste'); // dört ivme çizgisi tam üst üstedir; iç içe kalınlıklarla dördü de görünür
  let shown = 'y';
  // Uzunluk ekseni büyük atışlarda kilometreye geçer.
  function axis(name = shown) {
    shown = name;
    KEYS.forEach((k, i) => {
      let [title, pick, unit, range] = AXES[name][i];
      if (unit === 'm' && birim(range()[1])[0] > 1) {
        const [base, limits] = [pick, range];
        title = title.replace('(m)', '(km)'); unit = 'km'; pick = s => base(s) / 1000; range = () => limits().map(x => x / 1000);
      }
      if (charts[i].title === title) return;
      charts[i].title = title;
      $('baslik' + k).textContent = title;
      $('grafik' + k).setAttribute('aria-label', title + ' ile zaman grafiği');
      Object.assign(charts[i], { pick, unit, range, key: null });
      charts[i].draw();
    });
  }
  radios('eksen', v => axis(v));
  axis('y');

  const BUTTON = { hazir: 'Başlat', calisiyor: 'Durdur', durakladi: 'Devam et', bitti: 'Yeniden at' };
  if (tur === 'serbest') BUTTON.bitti = 'Yeniden bırak';
  function stateText() {
    const top = sim.topTime(0);
    if (sim.state === 'hazir') return tur === 'serbest' ? 'Bırakılmaya hazır' : 'Atılmaya hazır';
    if (sim.state === 'bitti') return 'Yere değdiği andaki değerler';
    if (sim.state === 'durakladi') return top > 0 && Math.abs(sim.t - top) < 1e-9 ? 'Tepe noktasında durduruldu' : 'Durduruldu';
    if (four) { const up = sim.bodies.filter(i => sim.t < sim.duration(i)); return up.length === 4 ? 'Dört top da havada' : 'Havada: ' + up.map(i => DORT[i].toLocaleLowerCase('tr-TR') + ' atılan').join(', '); }
    if (sim.focus) return `1. top yere değdi, 2. top ${sim.t < sim.topTime(1) ? 'yükseliyor' : 'alçalıyor'}`;
    return top === 0 ? 'Düşüyor' : sim.t < top ? 'Yükseliyor' : 'Alçalıyor';
  }
  const km = x => `<b>${mesafe(x)}</b>`;
  const m = (x, unit, d = 2) => `<b>${sayi(x, d)} ${unit}</b>`;
  function resultText() {
    const p = sim.params;
    if (sim.state !== 'bitti') return '';
    const end = i => m(sim.at(sim.duration(i), i).speed, 'm/s');
    if (four) {
      const [e, y] = [sim.range(0), sim.range(1)], far = Math.abs(e - y) < 0.005 ? '' : `En uzağa ${e > y ? 'eğik' : 'yatay'} atılan (${km(Math.max(e, y))}), en yükseğe düşey atılan (${km(sim.top(2))}) gitti. `;
      return `Yatay atılanla serbest bırakılan aynı anda, ${m(sim.duration(3), 's')} sonra yere değdi. ${far}Süratle atılan üç top yere aynı süratle değdi: ${end(0)}.`;
    }
    const one = i => ({
      serbest: () => `düşme süresi ${m(sim.duration(i), 's')}, yere değme sürati ${end(i)}`,
      dusey: () => `en büyük yükseklik ${km(sim.top(i))}, uçuş süresi ${m(sim.duration(i), 's')}, yere değme sürati ${end(i)}`,
      yatay: () => `menzil ${km(sim.range(i))}, uçuş süresi ${m(sim.duration(i), 's')}, yere değme sürati ${end(i)}`,
      egik: () => `menzil ${km(sim.range(i))}, en büyük yükseklik ${km(sim.top(i))}, uçuş süresi ${m(sim.duration(i), 's')}`
    })[tur]();
    if (!p.compare) { const s = one(0); return s[0].toLocaleUpperCase('tr-TR') + s.slice(1) + '.'; }
    if (tur === 'serbest') return `Kütleleri farklı olsa da iki top aynı anda, ${m(sim.T, 's')} sonra ve aynı süratle (${end(0)}) yere değdi.`;
    if (tur === 'yatay') return `Atılan top ${km(sim.range(0))} uzağa düştü, bırakılan top olduğu yere. İkisi de ${m(sim.T, 's')} sonra, aynı anda yere değdi.`;
    return `1. top: ${one(0)}.<br>2. top: ${one(1)}.`;
  }

  // Deneme listesi
  const PLACE = { dunya: 'Dünya', mars: 'Mars', ay: 'Ay' };
  const describe = r => [four && DORT[r.i], tur !== 'serbest' && kisa(r.v0) + ' m/s', (tur === 'egik' || (four && !r.i)) && r.angle + '°', 'h ' + kisa(r.h) + ' m', kisa(r.m) + ' kg', PLACE[r.gravity]].filter(Boolean).join(', ');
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
  // Tabloyu Excel'e yapıştırılacak biçimde panoya koyar. Ekrandaki uzun eksi (−) Excel'de sayı sayılmaz, kısa çizgiye çevrilir.
  function copyable(id, table, rows) {
    $(id).addEventListener('click', async () => {
      const text = [all(table + ' th').map(t => t.textContent), ...rows()].map(r => r.join('\t')).join('\n').replace(/−/g, '-');
      let done = false;
      try { await navigator.clipboard.writeText(text); done = true; } catch {}
      $(id).textContent = done ? 'Kopyalandı' : 'Kopyalanamadı';
      setTimeout(() => { $(id).textContent = 'Tabloyu kopyala'; }, 1800);
    });
  }
  copyable('kopyala', '#denemeTablo', () => sim.records.map(r => [describe(r), ...cells(r)]));
  copyable('veriKopyala', '#bolmeVeri', () => all('#tablo tr').map(tr => [...tr.children].map(td => td.textContent)));

  const outputs = present({
    oT: () => Math.min(sim.t, sim.duration(sim.focus)), oX: s => s.x, oY: s => Math.max(0, s.y), oHiz: s => s.speed,
    oVx: s => s.vx, oV: s => s.vy, oAx: s => s.ax, oA: s => s.ay
  }, e => e[0]);
  let rows = -1;
  const say = (el, text) => { if (el.textContent !== text) el.textContent = text; };

  function readouts() {
    const now = sim.watched, two = sim.params.compare && !four;
    if ($('olculen').hidden === two) $('olculen').hidden = !two;
    if (two) { say($('olculen'), `${sim.focus + 1}. topun ölçümleri`); $('olculen').dataset.top = sim.focus + 1; }
    if (four) sim.bodies.forEach(i => {
      const s = sim.at(sim.t, i);
      say($('dVx' + i), sayi(s.vx, 2)); say($('dVy' + i), sayi(s.vy, 2)); say($('dA' + i), '↓ ' + sayi(-s.ay, 2));
    });
    letters.forEach(({ b, t }) => b.setAttribute('aria-pressed', sim.state !== 'calisiyor' && Math.abs(sim.t - t) < 1e-9));
    for (const id in outputs) {
      const x = outputs[id](now), [k, unit] = id === 'oX' || id === 'oY' ? birim(x) : [1, ''];
      say($(id), sayi(x / k, 2));
      if (unit) say($(id + 'Birim'), unit);
    }
    say($('durum'), stateText());
    $('zaman').value = sim.t;
    $('zaman').setAttribute('aria-valuetext', sayi(sim.t, 2) + ' saniye');
    $('zaman').style.setProperty('--dolu', (sim.t / sim.T * 100).toFixed(2) + '%');
    for (const id of ['zamanYazi', 'miniZaman']) say($(id), sayi(sim.t, sim.T < 100 ? 2 : 0) + ' / ' + sayi(sim.T, sim.T < 100 ? 2 : 0) + ' s');
    if (root.Paneller.chartsVisible()) {
      charts.forEach(c => c.draw());
      // Her grafiğin başlığında o anki değer; iki top varsa ikisi de
      if (!four) charts.forEach((c, k) => sim.bodies.forEach(i => say($('anlik' + KEYS[k] + (i + 1)), sayi(c.pick(sim.at(sim.t, i)), 2))));
    }
    const n = Math.floor(sim.t / sim.strobe) + (sim.t >= sim.duration(0) ? 1000 : 0);
    if (n !== rows && !$('bolmeVeri').hidden) { rows = n; fillTable($('tablo'), sim); }
    scaleNote();
  }
  function scaleNote() { altitude(sim.watched.y); if (view()) say($('olcek'), view().scaleNote()); }

  /* Topun yüksekliği ve o yükseklikte ne olduğu. Yalnızca 100 metrenin üstündeki atışlarda görünür.
     Everest 8.849 m, Ağrı Dağı 5.137 m, Burj Khalifa 828 m, Eyfel Kulesi 330 m; balon rekoru 53,7 km (JAXA, 2013). */
  const PLACES = {
    dunya: [[100000, 'Uzay: atmosfer sınırının üstü'], [76000, 'Göktaşlarının yanmaya başladığı yer'], [53701, 'Balonla çıkılabilen en yüksek yerin üstü'], [35000, 'Stratosferin üst kısmı'],
      [15000, 'Ozon tabakası'], [12500, 'Yolcu uçaklarının üstü'], [9500, 'Yolcu uçaklarının uçtuğu yükseklik'], [8849, 'Everest\'in zirvesinden yüksek'], [5137, 'Ağrı Dağı\'nın zirvesinden yüksek'],
      [3200, 'Alçak bulutların üstü'], [1400, 'Alçak bulutların arası'], [828, 'Burj Khalifa\'dan yüksek'], [330, 'Eyfel Kulesi\'nden yüksek']],
    mars: [[22000, 'Olympus Dağı\'nın zirvesinden yüksek']], ay: []
  };
  function altitude(y) {
    const v = view(), afar = !!v && v.pin.visible, p = $('irtifa'), lift = (sim.state === 'hazir' && v && v.lift) || 0, high = afar || sim.maxHeight >= 100 || y + lift >= 100;
    y += lift; // yükselirken sayaç da döner; deney başlayınca hep topun gerçek yüksekliği yazar
    if (p.hidden === high) p.hidden = !high;
    if (!high) return;
    if (afar) { say($('irtifaDeger'), mesafe(v.eye.y, v.eye.y >= 10000 ? 1 : 0)); say($('irtifaNot'), 'Bakış yüksekliği'); return; }
    say($('irtifaDeger'), mesafe(Math.max(0, y), y >= 10000 ? 1 : 0));
    say($('irtifaNot'), (PLACES[sim.params.gravity].find(([h]) => y >= h) || [0, ''])[1]);
  }
  // g sabit alınır; yükseklerde gerçeğin ne kadar farklı olduğu açıkça söylenir.
  function gravityNote() {
    const H = sim.maxHeight, less = 1 - root.Fizik.gravityRatio(H, root.Fizik.RADIUS[sim.params.gravity]);
    return less < 0.01 ? '' : ` g sabit alınır; gerçekte ${mesafe(H, 0)} yukarıda %${sayi(less * 100, 0)} daha küçüktür.`;
  }

  const AIR = { dunya: 'Hava direnci hesaba katılmaz.', mars: 'Mars\'ın havası çok incedir. Hava direnci hesaba katılmaz.', ay: 'Ay\'da hava yoktur: ne hava direnci vardır ne de ses duyulur.' };
  function everything() {
    const p = sim.params, v = view();
    for (const key in sliders) {
      const [id, unit] = sliders[key], el = $(id);
      const field = box(id);
      el.value = field ? sim.toLine(key, p[key]) : p[key];
      el.style.setProperty('--dolu', (el.value - el.min) / (el.max - el.min) * 100 + '%');
      if (!field) { $(id + 'Deger').textContent = kisa(p[key]) + unit; continue; }
      if (!field.dataset.yaz) field.value = kisa(p[key]); // yazılmakta olan metne dokunma
      field.setAttribute('aria-valuemax', sim.max(key)); field.setAttribute('aria-valuenow', p[key]); field.setAttribute('aria-valuetext', kisa(p[key]) + unit);
      all(`.adim[data-id=${id}]`).forEach(b => b.setAttribute('aria-disabled', p[key] === (b.dataset.yon > 0 ? sim.max(key) : Number(el.dataset.min))));
    }
    const pick = (name, test) => all(`input[name=${name}]`).forEach(r => { r.checked = test(r.value); });
    pick('yercekimi', x => x === p.gravity);
    pick('hiz', x => Number(x) === p.rate);
    if (!four) { $('ikinci').checked = p.compare; $('ikinciAyar').hidden = $('anahtar').hidden = !p.compare; }
    if (v) {
      for (const id in shows) $(id).checked = v.show[shows[id]];
      pick('bakis', x => x === v.view);
    }
    if ($('tepedeDur')) $('tepedeDur').checked = p.stopTop;
    $('basaDon').setAttribute('aria-disabled', !sim.changed);
    say($('havaNotu'), AIR[p.gravity] + gravityNote());
    all('[data-h]').forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.h) === p.h));
    // 100 metreyi aşınca topu kule taşıyamaz; neyin taşıdığı açıkça söylenir.
    const { KULE, BALON } = root.Ortam, carrier = p.h <= KULE ? '' : p.gravity !== 'dunya' ? 'Bu yükseklikteki döşeme hayalidir.'
      : p.h <= BALON ? 'Döşemeyi iki helyum balonu taşır.' : 'Balonlar en çok 53,7 km\'ye çıkabildi; buradaki döşeme hayalidir.';
    say($('tasiyici'), carrier); $('tasiyici').hidden = !carrier;
    axis();
    { const k = '×' + String(p.rate).replace('.', ','); say($('miniHiz'), 'Hız: ' + (p.rate === 1 ? 'gerçek' : k)); say($('hizDar'), 'Hız ' + k); }
    $('izAralik').textContent = sayi(sim.strobe, { 0.25: 2, 0.5: 1 }[sim.strobe] || 0);
    $('zaman').max = sim.T;
    moments();
    for (const id of ['baslat', 'miniBaslat']) $(id).textContent = BUTTON[sim.state];
    document.body.classList.toggle('ikili', p.compare && !four);
    say($('miniBakis'), 'Bakış: ' + (document.querySelector('input[name=bakis]:checked') || { parentNode: { textContent: '' } }).parentNode.textContent.toLocaleLowerCase('tr-TR'));
    $('sonuc').innerHTML = resultText(); // yalnızca hesaplanan sayılar ve sabit metin
    rows = -1;
    trials();
    readouts();
  }

  sim.onChange(what => {
    if (scene.is && scene.is('vr-mode')) return; // sayfa görünmüyor; VR'da panel çizilir
    if (sim.params.tur !== tur) return; // gözlükten başka bir atışta çıkıldı, onun sayfası açılıyor (exit-vr)
    if (what !== 'tick') everything();
    else if (sim.state === 'calisiyor') readouts();
    else scaleNote(); // yaklaşınca büyütme değişir
  });
  root.Paneller.onChange(() => { rows = -1; readouts(); });
  const start = () => {
    root.Paneller.start();
    const q = read('kalite');
    if (q && q !== 'oto') { scene.components.kalite.set(q); all('input[name=kalite]').forEach(r => { r.checked = r.value === q; }); }
    const from = new URLSearchParams(location.search).get('bakis'); // paylaşılan bağlantıdaki bakış yeri
    if (VIEWS.includes(from)) go(from);
    everything();
  };
  // Gözlükte geçen süreler (oturum.js); öğretmen kayıt formuna buradan geçirir.
  function sessions() {
    const list = root.Oturum.list, two = n => String(n).padStart(2, '0');
    $('sureler').hidden = !list.length;
    $('sureListe').textContent = list.map(({ at, s }, i) => `${i + 1}. saat ${two(at.getHours())}.${two(at.getMinutes())}: ${s < 60 ? '' : Math.floor(s / 60) + ' dk '}${s % 60} s`).join('\n');
  }
  $('sureSil').addEventListener('click', () => { root.Oturum.clear(); sessions(); });
  sessions();

  scene.addEventListener('exit-vr', () => {
    root.Oturum.stop(); sessions();
    const p = sim.params;
    if (p.tur === tur) { everything(); return; }
    store('aktar', JSON.stringify(p)); store('gezegen', p.gravity);
    location[root.parent === root ? 'assign' : 'replace'](root.Sayfalar[p.tur]); // giriş sayfasındaki çerçevede (giris.js) geri tuşu şaşmasın
  });
  everything();
  if (scene.hasLoaded) start(); else scene.addEventListener('loaded', start);

  root.Denetimler = { describe };

  // VR düğmesi yalnızca tarayıcı bir VR gözlüğü bildirdiğinde görünür.
  if (navigator.xr) navigator.xr.isSessionSupported('immersive-vr').then(ok => { $('vr').hidden = $('vrYardim').hidden = !ok; }).catch(() => {});
  $('vr').addEventListener('click', () => scene.enterVR());
})(self);
