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
    constructor(svg, sim, pick, unit, range) {
      Object.assign(this, { svg, sim, pick, unit, range, hover: null });
      new ResizeObserver(() => { this.key = null; this.draw(); }).observe(svg);
      svg.addEventListener('pointermove', e => {
        const r = svg.getBoundingClientRect();
        this.hover = this.inv ? this.inv(e.clientX - r.left) : null;
        this.draw();
      });
      svg.addEventListener('pointerleave', () => { this.hover = null; this.draw(); });
    }

    frame() {
      const { svg, sim } = this, { sayi } = root.Yazi;
      const W = svg.clientWidth, H = svg.clientHeight;
      if (!W || !H) return false;
      svg.replaceChildren();
      const L = 40, R = 12, T = 8, B = 20;
      const ts = niceStep(sim.T, 5), tMax = Math.ceil(sim.T / ts - 1e-9) * ts;
      let [lo, hi] = this.range(sim);
      const s = niceStep(hi - lo, 3);
      lo = Math.floor(lo / s + 1e-9) * s; hi = Math.ceil(hi / s - 1e-9) * s;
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
      this.p1 = el(svg, 'path', { class: 'egri e1' });
      this.p2 = el(svg, 'path', { class: 'egri e2' });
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
      const curve = body => {
        const end = Math.min(sim.t, sim.duration(body));
        const N = Math.max(2, Math.ceil(end / sim.T * 60));
        let d = '';
        for (let i = 0; i <= N; i++) {
          const t = end * i / N;
          d += (i ? 'L' : 'M') + this.X(t).toFixed(1) + ' ' + this.Y(this.pick(sim.at(t, body))).toFixed(1);
        }
        return d;
      };
      this.p1.setAttribute('d', curve(0));
      this.p2.setAttribute('d', sim.params.compare ? curve(1) : '');
      const last = Math.min(sim.t, sim.duration(0));
      const show = this.hover !== null && sim.t > 0 ? Math.min(this.hover, last) : null;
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
      const cells = sim.planar
        ? [sayi(t, 2), sayi(s.x, 2), sayi(y, 2), sayi(s.vx, 2), sayi(s.vy, 2)]
        : [sayi(t, 3), sayi(y, 3), sayi(s.vy, 3), sayi(s.ay, 2)];
      cells.forEach(x => {
        const td = document.createElement('td'); td.textContent = x; tr.appendChild(td);
      });
      return tr;
    }));
  }

  root.Grafikler = { Grafik, fillTable };
})(self);
