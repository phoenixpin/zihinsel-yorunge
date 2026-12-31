/* charts.js: y-t, v-t ve a-t grafikleri (SVG) ile veri tablosu.
   Eğriler deneyle birlikte çizilir; fareyle üzerine gelince en yakın eğrinin değeri okunur. Yoldaki harfler (A, B, C)
   grafikte de aynı andadır. */
(function (root) {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (parent, tag, attrs, text) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (text !== undefined) n.textContent = text;
    parent.appendChild(n);
    return n;
  };
  const { niceStep, decimals } = root.Yazi;

  class Grafik {
    // pick: durumdan çizilecek değer; range: [en küçük, en büyük]; unit: ipucundaki birim
    constructor(svg, sim) {
      Object.assign(this, { svg, sim, pick: s => s.y, unit: '', range: () => [0, 1], hover: null });
      new ResizeObserver(() => { this.key = null; this.draw(); }).observe(svg);
      // Sayfa büyütülmüşse ekrandaki genişlik ile çizim genişliği farklıdır; oranla düzeltilir.
      const spot = e => { const r = svg.getBoundingClientRect(), k = svg.clientWidth / r.width; return { t: this.inv((e.clientX - r.left) * k), y: (e.clientY - r.top) * k }; };
      // Grafiğe basılınca veya üzerinde sürüklenince deney o ana gider.
      svg.addEventListener('pointerdown', e => {
        if (e.button || !this.inv) return;
        svg.setPointerCapture(e.pointerId);
        this.drag = true; this.hover = null;
        sim.seek(spot(e).t);
      });
      svg.addEventListener('pointermove', e => {
        if (!this.inv) return;
        if (this.drag) { sim.seek(spot(e).t); return; }
        this.hover = spot(e);
        this.draw();
      });
      for (const type of ['pointerup', 'pointercancel']) svg.addEventListener(type, () => { this.drag = false; });
      svg.addEventListener('pointerleave', () => { this.hover = null; this.draw(); });
    }

    frame() {
      const { svg, sim } = this, { sayi } = root.Yazi;
      const W = svg.clientWidth, H = svg.clientHeight;
      if (!W || !H) return false;
      svg.replaceChildren();
      const ts = niceStep(sim.T, 5), tMax = Math.ceil(sim.T / ts - 1e-9) * ts;
      let [lo, hi] = this.range(sim);
      const s = niceStep(hi - lo, 3);
      lo = Math.floor(lo / s + 1e-9) * s; hi = Math.ceil(hi / s - 1e-9) * s;
      const names = []; for (let k = Math.round(lo / s); k <= Math.round(hi / s); k++) names.push(sayi(k * s, decimals(s)));
      const L = Math.max(44, 12 + 7.4 * Math.max(...names.map(n => n.length))), R = 12, T = 8, B = 20; // sol boşluk en uzun sayıya göre
      const X = t => L + t / tMax * (W - L - R), Y = v => T + (hi - v) / (hi - lo) * (H - T - B);
      Object.assign(this, { X, Y, top: T, bottom: H - B, right: W - R });
      this.inv = px => Math.max(0, (px - L) / (W - L - R) * tMax);
      for (let k = Math.round(lo / s); k <= Math.round(hi / s); k++) {
        const v = k * s;
        el(svg, 'line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: k === 0 ? 'eksen' : 'izgara' });
        el(svg, 'text', { x: L - 6, y: Y(v) + 4, 'text-anchor': 'end' }, sayi(v, decimals(s)));
      }
      for (let k = 0; k * ts <= tMax + 1e-9; k++) {
        el(svg, 'text', { x: X(k * ts), y: H - 5, 'text-anchor': 'middle' }, sayi(k * ts, decimals(ts)));
      }
      /* Eğriler çakışabilir (atılan ile bırakılan topun yüksekliği hep aynıdır): düz çizgiler altta, kesikliler üstte
         çizilir, ikisi de görünür. İç içe kalınlıklarda en kalını alttadır. faint: geri sarılınca soluk kalan, görülmüş kısım */
      const each = (order, make) => { const list = []; order.filter(i => sim.bodies.includes(i)).forEach(i => { list[i] = make(i); }); return list; };
      const order = svg.classList.contains('ustuste') ? [3, 2, 1, 0] : [0, 3, 2, 1];
      this.faint = each(order, i => el(svg, 'path', { class: `egri e${i + 1} silik` }));
      this.lines = each(order, i => el(svg, 'path', { class: `egri e${i + 1}` }));
      this.marks = sim.moments.map(m => { const g = el(svg, 'g', { class: 'harf' }); return { ...m, g, dot: el(g, 'circle', { r: 3.2 }), text: el(g, 'text', { 'text-anchor': 'middle' }, m.ad) }; });
      this.dots = each([3, 2, 1, 0], i => el(svg, 'circle', { r: 4.5, class: `nokta n${i + 1}` }));
      this.cross = el(svg, 'line', { class: 'imlec' });
      this.tipBg = el(svg, 'rect', { class: 'ipucu-zemin', rx: 4, height: 22 });
      this.tip = el(svg, 'text', { class: 'ipucu', 'text-anchor': 'middle' });
      return true;
    }

    draw() {
      const { sim } = this, { sayi } = root.Yazi;
      const { rate, stopTop, ...rest } = sim.params, key = JSON.stringify(rest);
      if (key !== this.key) { if (!this.frame()) return; this.key = key; }
      const value = (t, i) => this.pick(sim.at(t, i));
      // Her cismin eğrisi kendi yere değme anında biter.
      const curve = (body, until) => {
        const end = Math.min(until, sim.duration(body));
        const N = Math.max(2, Math.ceil(end / sim.T * 60));
        let d = '';
        for (let i = 0; i <= N; i++) {
          const t = end * i / N;
          d += (i ? 'L' : 'M') + this.X(t).toFixed(1) + ' ' + this.Y(value(t, body)).toFixed(1);
        }
        return d;
      };
      const back = sim.reach > sim.t; // geri sarıldıysa görülen kısım soluk kalır
      // Farenin en yakınındaki eğri ve ondaki an
      const at = i => Math.min(this.hover.t, sim.reach, sim.duration(i)), off = i => Math.abs(this.Y(value(at(i), i)) - this.hover.y);
      const near = this.hover && sim.reach > 0 ? sim.bodies.reduce((a, b) => (off(b) < off(a) - 0.5 ? b : a)) : null, show = near === null ? null : at(near);
      sim.bodies.forEach(i => {
        this.lines[i].setAttribute('d', curve(i, sim.t));
        this.faint[i].setAttribute('d', back ? curve(i, sim.reach) : '');
        const t = i === near ? show : Math.min(sim.t, sim.duration(i));
        this.dots[i].setAttribute('cx', this.X(t)); this.dots[i].setAttribute('cy', this.Y(value(t, i)));
      });
      let beside = null; // yan yana düşen harfler (uzun atışta A, B, C) sırayla dizilir
      for (const m of this.marks) {
        const on = sim.state !== 'hazir' && sim.reach >= m.t;
        m.g.style.display = on ? '' : 'none';
        if (!on) continue;
        const x = this.X(m.t), y = this.Y(value(m.t, 0)), ty = y - 7 > this.top + 9 ? y - 7 : y + 17; // yer yoksa eğrinin altında
        let tx = x + 9;
        if (beside && tx - beside[0] < 12 && Math.abs(ty - beside[1]) < 13) tx = beside[0] + 12;
        tx = Math.min(tx, this.right - 4); beside = [tx, ty];
        m.dot.setAttribute('cx', x); m.dot.setAttribute('cy', y); m.text.setAttribute('x', tx); m.text.setAttribute('y', ty);
      }
      [this.cross, this.tip, this.tipBg].forEach(n => { n.style.display = show === null ? 'none' : ''; });
      if (show !== null) {
        const v = value(show, near), who = sim.bodies.length < 2 ? '' : (sim.four ? root.Deney.DORT[near].split(' ')[0] : `${near + 1}. top`) + ', ';
        this.cross.setAttribute('x1', this.X(show)); this.cross.setAttribute('x2', this.X(show));
        this.cross.setAttribute('y1', this.top); this.cross.setAttribute('y2', this.bottom);
        this.tip.textContent = who + sayi(show, 2) + ' s:  ' + sayi(v, 2) + ' ' + this.unit;
        const w = this.tip.getComputedTextLength() + 14, W = this.svg.clientWidth;
        const cx = Math.max(w / 2 + 2, Math.min(W - w / 2 - 2, this.X(show)));
        const above = this.Y(v) > (this.top + this.bottom) / 2;
        const y = above ? this.top + 2 : this.bottom - 26;
        this.tipBg.setAttribute('x', cx - w / 2); this.tipBg.setAttribute('width', w); this.tipBg.setAttribute('y', y);
        this.tip.setAttribute('x', cx); this.tip.setAttribute('y', y + 15);
      }
    }
  }

  // Rehberdeki tabloyla aynı düzen: her iz aralığında bir satır ve yere değme anı (1. cisim). Dört atışta topların yükseklikleri yan yanadır.
  function fillTable(body, sim) {
    const { sayi } = root.Yazi, times = [], T = sim.four ? sim.T : sim.duration(0);
    for (let k = 0; k * sim.strobe < T - 1e-9; k++) times.push(k * sim.strobe);
    times.push(T);
    body.replaceChildren(...times.filter(t => t <= sim.t + 1e-9).map(t => {
      const s = sim.at(t), tr = document.createElement('tr');
      const y = Math.max(0, s.y);
      const far = Math.max(sim.maxHeight, sim.maxRange) >= 1000, d = far ? 1 : sim.planar ? 2 : 3; // büyük sayılarda basamak azalır
      const cells = sim.four ? [sayi(t, far ? 1 : 2), ...sim.bodies.map(i => sayi(Math.max(0, sim.at(t, i).y), far ? 0 : 2))]
        : sim.planar ? [sayi(t, far ? 1 : 2), sayi(s.x, far ? 0 : 2), sayi(y, far ? 0 : 2), sayi(s.vx, d), sayi(s.vy, d)]
        : [sayi(t, d), sayi(y, far ? 0 : 3), sayi(s.vy, d), sayi(s.ay, 2)];
      cells.forEach(x => {
        const td = document.createElement('td'); td.textContent = x; tr.appendChild(td);
      });
      return tr;
    }));
  }

  root.Grafikler = { Grafik, fillTable };
})(self);
