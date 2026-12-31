/* anlar.js: yolun üstünde harfle anılan anlar (A, B, C, D) ve cisimleri aynı anda karşılaştıran çizgiler. Harfler
   öğrenci etkinlik kâğıtlarındaki noktalardır (simulation.js, moments); aynı harfler zaman çubuğunda ve grafiklerde de
   durur. Hepsi sim.t'den hesaplanır, zaman geri sarılınca geri gider. */
(function (root) {
  const RING = 120, OKLAR = ['v', 'vx', 'vy', 'a'];
  const clamp = x => Math.max(0, Math.min(1, x)), smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };

  class Anlar {
    // view: atis-sahnesi (scene.js)
    constructor(view) {
      const { COLORS, INKS } = root.Sahne, arrow = (k, order) => root.Vektor.makeArrow(COLORS[k], order);
      this.view = view; this.group = new AFRAME.THREE.Group(); this.list = [];
      this.marks = [0, 1, 2, 3].map(() => {
        const m = { letter: root.Yazi.makeLabel(1, '#ffffff', 128), v: arrow('v', 6.6), vx: arrow('vx', 6.3), vy: arrow('vy', 6.3), a: arrow('a', 6.6) };
        this.group.add(...Object.values(m));
        OKLAR.forEach(k => m[k].children.forEach(c => { c.material.opacity = 0.7; })); // geride kalan oklar, topunkilerden soluktur
        return { ...m, at: new AFRAME.THREE.Vector3() };
      });
      this.radius = root.Yazi.makeLabel(1, INKS.c4);
      this.group.add(this.radius);
      view.world.add(this.group);
    }

    // Deneyin değerleri değişince: noktaların ve çizgilerin yeri. Toplar bundan önce yerleştirilir (scene.js, layout).
    build() {
      const { view, marks } = this, { sim, balls } = view, { Cizgi, Noktalar } = root.Cizim, { COLORS } = root.Sahne, { four, planar } = sim, { tur, compare } = sim.params;
      for (const k of ['dots', 'links', 'now', 'ring']) { if (this[k]) this[k].dispose(); this[k] = null; }
      const add = c => { this.group.add(c.mesh); return c; }, size = i => root.Fizik.ironRadius(balls[i].mass), b = balls[0];
      this.list = sim.moments;
      if (this.list.length) this.dots = add(new Noktalar(this.list.length, { renk: COLORS.c1, cap: 10, govde: 0.006, sira: 6.1 }));
      this.list.forEach((m, k) => {
        const s = sim.at(m.t), q = marks[k];
        q.s = s; q.at.set(b.x0 + (planar ? s.x : 0), s.y + size(0), b.z0);
        q.slot = planar ? 0 : marks.slice(0, k).filter(o => Math.abs(o.at.y - q.at.y) < 1e-6).length; // düşey atışta A ile C aynı yerdedir, harfleri yan yana durur
        this.dots.put(k, q.at.x, q.at.y, q.at.z);
        q.letter.write(m.ad, 'center');
      });
      /* Aynı anda atılan ve bırakılan top hep aynı yüksekliktedir: eşit zaman aralıklarında ikisini birleştiren çizgiler
         yatay çıkar. Çizgi iki topun da küçüğünün merkezinden geçer; büyük top yüzünden eğik görünmesin. */
      this.pair = four ? [1, 3] : compare && (tur === 'serbest' || tur === 'yatay') ? [0, 1] : null;
      if (this.pair) {
        const [i, j] = this.pair, c = Math.min(size(i), size(j)), end = Math.min(sim.duration(i), sim.duration(j)), times = this.times = [];
        this.ends = t => [i, j].map(n => { const s = sim.at(t, n); return [balls[n].x0 + (planar ? s.x : 0), Math.max(0, s.y) + c, balls[n].z0]; });
        for (let k = 1; k * sim.strobe < end - 1e-6; k++) times.push(k * sim.strobe);
        if (times.length) { this.links = add(new Cizgi(times.map(() => 2), { renk: '#ffffff', kalin: 1.7, golge: 1, kesik: 9, opak: 0.62, sira: 4 })); times.forEach((t, k) => this.join(this.links, k * 2, t)); }
        this.now = add(new Cizgi([2], { renk: '#ffffff', kalin: 2.2, golge: 1.2, opak: 0.95, sira: 4.2 }));
        this.end = end;
      }
      if (four) this.ring = add(new Cizgi([RING + 1], { renk: COLORS.c4, kalin: 2, golge: 1.2, kesik: 13, opak: 0.85, sira: 4.1 }));
    }
    join(line, k, t) {
      const [p, q] = this.ends(t), L = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) || 1, d = [0, 1, 2].map(n => (q[n] - p[n]) / L);
      line.put(k, ...p, ...d, 0); line.put(k + 1, ...q, ...d, L);
    }

    draw() {
      const { view } = this, { sim, show } = view, moving = sim.state !== 'hazir', { t } = sim;
      this.marks.forEach((m, k) => this.mark(m, k, moving));
      if (this.dots) this.dots.mesh.visible = moving && (show.letters || show.frozen);
      if (this.pair) {
        const on = moving && t > 0 && show.links, n = on ? this.times.filter(x => x <= t).length : 0;
        if (this.links) { this.links.mesh.visible = n > 0; this.links.geometry.setDrawRange(0, n * 6); }
        this.now.mesh.visible = on && t < this.end;
        if (this.now.mesh.visible) this.join(this.now, 0, t);
      }
      if (this.ring) this.circle(moving && t > 0 && show.circle && t <= sim.duration(3)); else this.radius.visible = false;
    }

    // Yoldaki bir an: nokta, harf ve istenirse o andaki hız ve ivme okları. Eksenler topunkilerle aynıdır (scene.js, axes).
    mark(m, k, moving) {
      const { view } = this, { sim, show, eye } = view, q = this.list[k], on = !!q && moving && sim.t >= q.t, frozen = on && show.frozen;
      m.letter.visible = on && show.letters;
      if (q) this.dots.size(k, on ? clamp((sim.t - q.t) / (0.2 * sim.strobe)) : 0, 1);
      if (!frozen) OKLAR.forEach(o => { m[o].visible = false; });
      if (!on || !(show.letters || frozen)) return;
      const { x, y, z } = m.at, { s } = m, { planar } = sim, { h, compare } = sim.params, b = view.balls[0], real = root.Fizik.ironRadius(b.mass);
      const near = view.through(x, y, z), S = view.scaleAt(x, y, z) * near, rr = real * view.magnify(x, y, z) * near / S;
      const { ex, ey, r, u, d } = view.axes(b, smooth(Math.hypot(planar ? s.x : 0, s.y - h) / (planar ? 10 : 3)), eye, m.at);
      const put = (o, dx, dy, rt, up) => ['x', 'y', 'z'].forEach(c => { o.position[c] = eye[c] + (m.at[c] - eye[c]) * near + ex[c] * dx + ey[c] * dy + (r[c] * rt + u[c] * up) * S; });
      const arrow = (o, dx, dy, visible, wide) => { o.point(d.set(0, 0, 0).addScaledVector(ex, dx).addScaledVector(ey, dy), S, wide); o.visible = o.visible && visible; };
      m.letter.setSize(0.85 * S);
      if (planar) { // yolun dışında kalan yanında
        const v = s.speed > 1e-6 ? [-s.vy / s.speed, s.vx / s.speed] : [0, 1], k = (rr + 0.7) * S;
        put(m.letter, v[0] * k, v[1] * k, 0, 0);
      } else { const side = compare ? 1 : -1; put(m.letter, 0, 0, side * (rr + 0.6 + 0.8 * m.slot), 0.5); }
      if (!frozen) return;
      const long = S * view.vScale, dx = s.vx * long, dy = s.vy * long, ay = s.ay * root.Sahne.A_SCALE * S;
      if (planar) {
        for (const o of ['v', 'vx', 'vy']) put(m[o], 0, 0, 0, 0);
        arrow(m.v, dx, dy, show.velocity); arrow(m.vx, dx, 0, show.vx, 1.25); arrow(m.vy, 0, dy, show.vy, 1.25);
        put(m.a, 0, 0, -rr - 0.45, 0);
      } else {
        const side = compare ? -1 : 1;
        put(m.v, 0, 0, side * (rr + 0.35), 0); arrow(m.v, 0, dy, show.velocity);
        put(m.a, 0, 0, compare ? side * (rr + 0.85) : -(rr + 0.35), 0);
        m.vx.visible = m.vy.visible = false;
      }
      arrow(m.a, 0, ay, show.acceleration);
    }

    /* Dört top aynı anda, aynı yerden, aynı süratle (v₀) atılır ve hepsi aynı ivmeyle düşer. Bu yüzden atılanlar her an,
       serbest düşen topun çevresinde yarıçapı v₀·t olan bir çemberin üstündedir. Yerin altında kalan parça çizilmez. */
    circle(on) {
      const { view, ring, radius } = this, { sim } = view;
      ring.mesh.visible = radius.visible = on;
      if (!on) return;
      const o = view.balls[3], Y = o.at.y, R = sim.params.v0 * sim.t, z = o.z0 / 2, low = R > Y ? Math.asin(Y / R) : Math.PI / 2, from = -low, all = Math.PI + 2 * low;
      for (let k = 0; k <= RING; k++) { const a = from + all * k / RING, c = Math.cos(a), s = Math.sin(a); ring.put(k, o.x0 + R * c, Y + R * s, z, -s, c, 0, R * (a - from)); }
      const x = o.x0 - R * Math.SQRT1_2, y = Y + R * Math.SQRT1_2, S = view.scaleAt(x, y, z);
      radius.setSize(0.8 * S); radius.write('r = v_{0}·t = ' + root.Yazi.mesafe(R, 1), 'right', true);
      radius.position.set(x, y, z).addScaledVector(view.right, -0.3 * S).addScaledVector(view.up, 0.3 * S);
    }
  }

  root.Anlar = Anlar;
})(self);
