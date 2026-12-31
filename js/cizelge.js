/* cizelge.js: tuvale çizilen yazı, ölçüm listesi, küçük grafik ve dört atışın çizelgesi. VR paneli (vr-panel.js) ile
   kaydedilen resim (resim.js) ortak kullanır; sayfadaki grafikler (charts.js) ise SVG'dir. */
(function (root) {
  const RENK = { zemin: '#161c1a', kat: '#252d2a', kat2: '#36403c', ink: '#eef2ee', soft: '#bac5be', cukur: '#0f1412' };
  const TOP = ['#4a96f0', '#ef7a45', '#8cc63f', '#ece8d8'], KESIK = [[], [14, 10], [22, 9, 4, 9], []]; // topların grafikteki rengi ve çizgisi

  // 'v_y': alt simge. max: yazı bu genişliğe sığana kadar küçülür
  function text(c, s, x, y, size, color = RENK.ink, align = 'left', weight = 600, max = 0) {
    const [head, sub] = s.split('_');
    c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = color;
    do { c.font = `${weight} ${size}px ${root.Yazi.FONT}`; size -= 1; } while (max && size > 14 && c.measureText(s).width > max);
    c.fillText(head, x, y);
    if (sub) { const w = c.measureText(head).width; c.font = `${weight} ${Math.round(size * 0.72)}px ${root.Yazi.FONT}`; c.fillText(sub, x + w + 1, y + size * 0.3); }
  }
  const box = (c, x, y, w, h, color, r) => { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };

  // Ölçülen topun o anki değerleri: [ad, değer, okun adı (scene.js, show), yazı rengi]
  function cells(sim) {
    const { mesafe, sayi } = root.Yazi, now = sim.watched, two = sim.params.compare && !sim.four;
    const t = ['Süre' + (two ? `, ${sim.focus + 1}. top` : ''), sayi(Math.min(sim.t, sim.duration(sim.focus)), 2) + ' s'], v = ['Sürat', sayi(now.speed, 1) + ' m/s', 'velocity', '#c7bbff'];
    const y = ['Yükseklik', mesafe(Math.max(0, now.y))], a = ['Düşey ivme', sayi(now.ay, 2) + ' m/s²', 'acceleration', '#ffdc7d'];
    return !sim.planar ? [t, v, y, a] : [t, v, ['Yatay konum', mesafe(now.x)], y, ['Yatay hız', sayi(now.vx, 1) + ' m/s', 'vx', '#7ce8db'], ['Düşey hız', sayi(now.vy, 1) + ' m/s', 'vy', '#ffabd8'], ['Yatay ivme', sayi(now.ax, 2) + ' m/s²'], a];
  }

  // Bir eksenin grafikleri: { ad, birim, al (durumdan değer), lo, hi, ustuste }. Dört topun ivmesi aynıdır, çizgileri üst üste biner.
  function charts(sim, axis = 'y') {
    const all = f => sim.bodies.map(f), g = sim.g, ustuste = sim.four;
    return axis === 'x' ? [
      { ad: 'Yatay konum', birim: 'm', al: s => s.x, lo: 0, hi: sim.maxRange || 1 },
      { ad: 'Yatay hız', birim: 'm/s', al: s => s.vx, lo: 0, hi: Math.max(1, ...all(i => sim.at(0, i).vx)) },
      { ad: 'Yatay ivme', birim: 'm/s²', al: s => s.ax, lo: -g, hi: 0, ustuste }
    ] : [
      { ad: 'Yükseklik', birim: 'm', al: s => Math.max(0, s.y), lo: 0, hi: sim.maxHeight || 1 },
      { ad: 'Düşey hız', birim: 'm/s', al: s => s.vy, lo: Math.min(...all(i => sim.at(sim.T, i).vy)), hi: Math.max(0, ...all(i => sim.at(0, i).vy)) },
      { ad: 'Düşey ivme', birim: 'm/s²', al: s => s.ay, lo: -g, hi: 0, ustuste }
    ];
  }

  /* Eksenli küçük grafik; sayfadakiyle aynı çizgiler, aynı harfler. h: çizim alanının yüksekliği; başlıkla birlikte h + 42
     yer kaplar. times: zaman ekseninin sayıları altta yazılsın mı. Zaman ekseninin başını ve boyunu verir. */
  function chart(c, sim, { ad, birim, al, lo, hi, ustuste }, { x, y, w, h, times }) {
    const { sayi, niceStep, decimals } = root.Yazi, km = birim === 'm' && hi >= 10000, k = km ? 1000 : 1, T = sim.T;
    const s = niceStep((hi - lo) / k || 1, 3), a = Math.floor(lo / k / s + 1e-9), b = Math.ceil(hi / k / s - 1e-9), y0 = y + 34;
    c.font = `600 19px ${root.Yazi.FONT}`;
    const names = []; for (let n = a; n <= b; n++) names.push(sayi(n * s, decimals(s)));
    const left = 23 + Math.max(...names.map(n => c.measureText(n).width)), long = w - left - 12, X = t => x + left + t / T * long, Y = v => y0 + (b * s - v / k) / ((b - a) * s) * h;
    text(c, `${ad} (${km ? 'km' : birim})`, x, y + 12, 24, RENK.soft);
    if (!sim.four) sim.bodies.slice().reverse().forEach((i, n) => text(c, sayi(al(sim.at(sim.t, i)) / k, 2), x + w - n * 140, y + 12, 28, sim.params.compare ? TOP[i] : RENK.ink, 'right', 700));
    box(c, x, y + 26, w, h + 16, RENK.cukur, 10);
    for (let n = a; n <= b; n++) {
      const v = Y(n * s * k); c.lineWidth = n ? 1.5 : 2.5; c.strokeStyle = n ? '#2c3632' : '#66736d'; c.beginPath(); c.moveTo(x + left, v); c.lineTo(x + w - 10, v); c.stroke();
      text(c, names[n - a], x + left - 14, v + 1, 19, RENK.soft, 'right');
    }
    if (times) { const q = niceStep(T, 5); for (let n = 0; n * q <= T * 1.0001; n++) text(c, sayi(n * q, decimals(q)) + (n ? '' : ' s'), X(n * q), y0 + h + 21, 19, RENK.soft, n ? 'center' : 'left'); }
    const order = (ustuste ? [3, 2, 1, 0] : [0, 3, 2, 1]).filter(i => sim.bodies.includes(i)), point = (t, i) => [X(t), Y(al(sim.at(t, i)))];
    for (const i of order) {
      const end = Math.min(sim.reach, sim.duration(i));
      c.strokeStyle = TOP[i]; c.lineWidth = ustuste ? 4 + 4 * i : 4; c.setLineDash(ustuste ? [] : KESIK[i]); c.lineJoin = 'round'; c.lineCap = 'butt';
      c.beginPath();
      for (let q = 0; q <= 60; q++) c.lineTo(...point(end * q / 60, i));
      c.stroke(); c.setLineDash([]);
    }
    let beside = null; // yan yana düşen harfler (uzun atışta A, B, C) sırayla dizilir
    for (const m of sim.moments) if (sim.state !== 'hazir' && sim.reach >= m.t) {
      const [px, py] = point(m.t, 0), low = py < y0 + 16, ty = low ? py + 17 : py - 13;
      let tx = px + 13;
      if (beside && tx - beside[0] < 17 && Math.abs(ty - beside[1]) < 18) tx = beside[0] + 17;
      tx = Math.min(tx, x + w - 10); beside = [tx, ty];
      c.fillStyle = RENK.cukur; c.strokeStyle = RENK.ink; c.lineWidth = 2.5; c.beginPath(); c.arc(px, py, 5.5, 0, 7); c.fill(); c.stroke();
      text(c, m.ad, tx, ty, 20, RENK.ink, 'center', 700);
    }
    for (const i of order.slice().reverse()) { c.fillStyle = TOP[i]; c.beginPath(); c.arc(...point(Math.min(sim.t, sim.duration(i)), i), 8, 0, 7); c.fill(); }
    return [x + left, long];
  }

  // Dört atış: ders planındaki gözlem çizelgesiyle aynı sütunlar. 248 piksel yüksekliğinde
  function table(c, sim, x, y, w = 486) {
    const { sayi } = root.Yazi, at = [w - 224, w - 102, w];
    text(c, 'Süre', x, y + 18, 24, RENK.soft); text(c, sayi(sim.t, 2) + ' s', x + 66, y + 17, 34, RENK.ink, 'left', 700);
    [['Yatay hız', 'm/s'], ['Düşey hız', 'm/s'], ['İvme', 'm/s²']].forEach(([n, u], i) => { text(c, n, x + at[i], y + 48, 20, RENK.soft, 'right'); text(c, u, x + at[i], y + 67, 17, RENK.soft, 'right', 500); });
    root.Deney.DORT.forEach((n, i) => {
      const s = sim.at(sim.t, i), yy = y + 98 + i * 40;
      box(c, x, yy - 20, w, 1.5, RENK.kat2, 0);
      c.fillStyle = TOP[i]; c.beginPath(); c.arc(x + 10, yy, 9, 0, 7); c.fill();
      text(c, n.split(' ')[0], x + 30, yy + 1, 27);
      [sayi(s.vx, 1), sayi(s.vy, 1), '↓ ' + sayi(-s.ay, 2)].forEach((v, k) => text(c, v, x + at[k], yy + 1, 28, RENK.ink, 'right', 700));
    });
  }

  root.Cizelge = { RENK, TOP, text, box, cells, charts, chart, table };
})(self);
