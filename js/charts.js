/* charts.js: y-t, v-t ve a-t grafikleri (SVG) ile veri tablosu.
   Eğri deneyle birlikte çizilir; fareyle üzerine gelince değer okunur. */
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
      const time = e => { const r = svg.getBoundingClientRect(); return this.inv((e.clientX - r.left) * svg.clientWidth / r.width); };
      // Grafiğe basılınca veya üzerinde sürüklenince deney o ana gider.
      svg.addEventListener('pointerdown', e => {
        if (e.button || !this.inv) return;
        svg.setPointerCapture(e.pointerId);
        this.drag = true; this.hover = null;
        sim.seek(time(e));
      });
      svg.addEventListener('pointermove', e => {
        if (!this.inv) return;
        if (this.drag) { sim.seek(time(e)); return; }
        this.hover = time(e);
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
      this.X = X; this.Y = Y; this.top = T; this.bottom = H - B;
      this.inv = px => Math.max(0, (px - L) / (W - L - R) * tMax);
      for (let k = Math.round(lo / s); k <= Math.round(hi / s); k++) {
        const v = k * s;
        el(svg, 'line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: k === 0 ? 'eksen' : 'izgara' });
        el(svg, 'text', { x: L - 6, y: Y(v) + 4, 'text-anchor': 'end' }, sayi(v, decimals(s)));
      }
      for (let k = 0; k * ts <= tMax + 1e-9; k++) {
        el(svg, 'text', { x: X(k * ts), y: H - 5, 'text-anchor': 'middle' }, sayi(k * ts, decimals(ts)));
      }
      this.f1 = el(svg, 'path', { class: 'egri e1 silik' });
      this.f2 = el(svg, 'path', { class: 'egri e2 silik' });
      this.p1 = el(svg, 'path', { class: 'egri e1' });
      this.p2 = el(svg, 'path', { class: 'egri e2' });
      this.dot2 = el(svg, 'circle', { r: 4.5, class: 'nokta n2' });
      this.dot = el(svg, 'circle', { r: 4.5, class: 'nokta' });
      this.cross = el(svg, 'line', { class: 'imlec' });
      this.tipBg = el(svg, 'rect', { class: 'ipucu-zemin', rx: 4, height: 22 });
      this.tip = el(svg, 'text', { class: 'ipucu', 'text-anchor': 'middle' });
      return true;
    }

    draw() {
      const { sim } = this, { sayi } = root.Yazi;
      const { rate, stopTop, ...rest } = sim.params, key = JSON.stringify(rest);
      if (key !== this.key) { if (!this.frame()) return; this.key = key; }
      // Her cismin eğrisi kendi yere değme anında biter.
      const curve = (body, until) => {
        const end = Math.min(until, sim.duration(body));
        const N = Math.max(2, Math.ceil(end / sim.T * 60));
        let d = '';
        for (let i = 0; i <= N; i++) {
          const t = end * i / N;
          d += (i ? 'L' : 'M') + this.X(t).toFixed(1) + ' ' + this.Y(this.pick(sim.at(t, body))).toFixed(1);
        }
        return d;
      };
      const two = sim.params.compare, back = sim.reach > sim.t; // geri sarıldıysa görülen kısım soluk kalır
      this.p1.setAttribute('d', curve(0, sim.t));
      this.p2.setAttribute('d', two ? curve(1, sim.t) : '');
      this.f1.setAttribute('d', back ? curve(0, sim.reach) : '');
      this.f2.setAttribute('d', back && two ? curve(1, sim.reach) : '');
      const last = Math.min(sim.t, sim.duration(0)), t2 = Math.min(sim.t, sim.duration(1));
      const show = this.hover !== null && sim.reach > 0 ? Math.min(this.hover, sim.reach, sim.duration(0)) : null;
      this.dot2.style.display = two ? '' : 'none';
      if (two) { this.dot2.setAttribute('cx', this.X(t2)); this.dot2.setAttribute('cy', this.Y(this.pick(sim.at(t2, 1)))); }
      const t = show === null ? last : show, v = this.pick(sim.at(t));
      this.dot.setAttribute('cx', this.X(t));
      this.dot.setAttribute('cy', this.Y(v));
      [this.cross, this.tip, this.tipBg].forEach(n => { n.style.display = show === null ? 'none' : ''; });
      if (show !== null) {
        this.cross.setAttribute('x1', this.X(t)); this.cross.setAttribute('x2', this.X(t));
        this.cross.setAttribute('y1', this.top); this.cross.setAttribute('y2', this.bottom);
        this.tip.textContent = sayi(t, 2) + ' s:  ' + sayi(v, 2) + ' ' + this.unit;
        const w = this.tip.getComputedTextLength() + 14, W = this.svg.clientWidth;
        const cx = Math.max(w / 2 + 2, Math.min(W - w / 2 - 2, this.X(t)));
        const above = this.Y(v) > (this.top + this.bottom) / 2;
        const y = above ? this.top + 2 : this.bottom - 26;
        this.tipBg.setAttribute('x', cx - w / 2); this.tipBg.setAttribute('width', w); this.tipBg.setAttribute('y', y);
        this.tip.setAttribute('x', cx); this.tip.setAttribute('y', y + 15);
      }
    }
  }

  // Rehberdeki tabloyla aynı düzen: her iz aralığında bir satır ve yere değme anı (1. cisim).
  function fillTable(body, sim) {
    const { sayi } = root.Yazi, times = [], T = sim.duration(0);
    for (let k = 0; k * sim.strobe < T - 1e-9; k++) times.push(k * sim.strobe);
    times.push(T);
    body.replaceChildren(...times.filter(t => t <= sim.t + 1e-9).map(t => {
      const s = sim.at(t), tr = document.createElement('tr');
      const y = Math.max(0, s.y);
      const far = Math.max(sim.maxHeight, sim.maxRange) >= 1000, d = far ? 1 : sim.planar ? 2 : 3; // büyük sayılarda basamak azalır
      const cells = sim.planar
        ? [sayi(t, far ? 1 : 2), sayi(s.x, far ? 0 : 2), sayi(y, far ? 0 : 2), sayi(s.vx, d), sayi(s.vy, d)]
        : [sayi(t, d), sayi(y, far ? 0 : 3), sayi(s.vy, d), sayi(s.ay, 2)];
      cells.forEach(x => {
        const td = document.createElement('td'); td.textContent = x; tr.appendChild(td);
      });
      return tr;
    }));
  }

  root.Grafikler = { Grafik, fillTable };
})(self);
