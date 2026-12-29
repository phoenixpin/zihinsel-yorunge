/* trajectory.js: cismin geçtiği yol. Eşit zaman aralıklı iz noktaları, yatay ve eğik
   atışta yörünge çizgisi, tepe noktası ve menzil işaretleri.
   Hepsi cismin alt noktasına göredir; böylece cetveldeki değerle aynı yeri gösterir. */
(function (root) {
  const SEGMENTS = 160, SIDES = 6;

  function clear(group) {
    group.children.slice().forEach(o => {
      group.remove(o);
      if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
      if (o.geometry && !o.isSprite) o.geometry.dispose();
    });
  }

  // (x1, y1) ile (x2, y2) arasında kesikli çizgi
  function dashes(group, x1, y1, x2, y2, S, color) {
    const THREE = AFRAME.THREE, L = Math.hypot(x2 - x1, y2 - y1), step = 0.5 * S;
    for (let d = 0; d < L; d += step) {
      const len = Math.min(0.28 * S, L - d), k = (d + len / 2) / L;
      const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05 * S, 0.02 * S), new THREE.MeshBasicMaterial({ color }));
      m.position.set(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k, 0);
      m.rotation.z = Math.atan2(y2 - y1, x2 - x1);
      group.add(m);
    }
  }

  class Yorunge {
    constructor(parent, color, ink) {
      Object.assign(this, { color, ink });
      this.dots = new AFRAME.THREE.Group();
      this.apex = new AFRAME.THREE.Group();
      this.landing = new AFRAME.THREE.Group();
      parent.add(this.dots, this.apex, this.landing);
    }

    // x0: cismin sahnedeki başlangıç yeri, r: çizilen yarıçap, at(x, y): o noktadaki yazı ve çizgi ölçeği,
    // edge: menzil yazısının konacağı saha kenarı (z); verilmezse yazı yatay cetvelin altına gelir
    build(sim, i, x0, r, at, edge) {
      const THREE = AFRAME.THREE, { sayi, makeLabel } = root.Yazi;
      [this.dots, this.apex, this.landing].forEach(clear);
      if (this.tube) { this.tube.removeFromParent(); this.tube.geometry.dispose(); this.tube.material.dispose(); this.tube = null; }
      const T = this.T = sim.duration(i), top = this.top = sim.topTime(i), tur = sim.params.tur;
      const dot0 = Math.min(0.13, r * 0.4 / at(x0, sim.params.h)); // nokta, topun kendisinden küçük kalır
      for (let k = 0; k * sim.strobe < T; k++) {
        const t = k * sim.strobe, s = sim.at(t, i), falling = tur === 'dusey' && t > top, S = at(x0 + s.x, s.y);
        const dot = new THREE.Mesh(new THREE.SphereGeometry(dot0 * S, 16, 12),
          new THREE.MeshBasicMaterial({ color: this.color, transparent: true, opacity: falling ? 0.35 : 0.55 }));
        // Düşey atışta iniş izi çıkış izinin üstüne binmesin diye biraz yana çizilir.
        dot.position.set(x0 + (sim.planar ? s.x : falling ? 0.32 * S : 0), s.y, 0);
        dot.userData.t = t;
        this.dots.add(dot);
      }
      const H = sim.top(i), R = sim.range(i);
      const text = (group, str, x, y, center, S) => {
        const l = makeLabel(0.8 * S, this.ink);
        l.write(str, center);
        l.position.set(x, y, 0);
        group.add(l);
      };
      if (sim.planar && R > 0.01) {
        const curve = new THREE.Curve();
        // Yol, zamanla eşit adımlı örneklenir; böylece yalnızca geçilen kısmı çizilebilir.
        curve.getPoint = curve.getPointAt = (u, v = new THREE.Vector3()) => {
          const s = sim.at(u * T, i);
          return v.set(x0 + s.x, Math.max(0, s.y), 0);
        };
        const R1 = at(x0 + R, 0), geometry = new THREE.TubeGeometry(curve, SEGMENTS, 1, SIDES), pos = geometry.attributes.position;
        const c = new THREE.Vector3(), q = new THREE.Vector3();
        for (let k = 0; k < pos.count; k++) { // kalınlık, bulunduğu yerin ölçeğine göre
          curve.getPoint(Math.floor(k / (SIDES + 1)) / SEGMENTS, c);
          q.fromBufferAttribute(pos, k).sub(c).multiplyScalar(0.045 * at(c.x, c.y)).add(c);
          pos.setXYZ(k, q.x, q.y, q.z);
        }
        this.tube = new THREE.Mesh(geometry,
          new THREE.MeshBasicMaterial({ color: this.color }));
        this.dots.parent.add(this.tube);
        text(this.landing, 'R = ' + sayi(R, 2) + ' m', x0 + R, (edge ? (i ? -2.1 : -1.1) : i ? -3.4 : -2.4) * R1, true, R1);
        if (edge) this.landing.children[0].position.z = edge;
      }
      if (top > 0) {
        const x = x0 + (sim.planar ? sim.at(top, i).x : 0), S = at(x, H);
        if (sim.planar) dashes(this.apex, x, 0, x, H, S, this.color);
        else dashes(this.apex, x - 1.2 * S, H, x + 1.6 * S, H, S, this.color);
        // İki yörünge varken alçak olanın yazısı eğrinin altına, yüksek olanınki üstüne gelir.
        const below = sim.planar && sim.params.compare && H < sim.maxHeight;
        text(this.apex, 'hₘₐₓ = ' + sayi(H, 2) + ' m', x + (sim.planar ? 0 : 0.4 * S),
          below ? H - 0.8 * S : sim.planar ? H + (r * 2 + 1.6 * S) : H + r * 2 + 1.2 * S, sim.planar, S);
      }
    }

    // t: deneyin zamanı, on: cisim görünüyor mu, trace: iz açık mı
    update(t, on, trace, started) {
      this.dots.children.forEach(d => { d.visible = on && trace && started && d.userData.t <= t; });
      if (this.tube) {
        this.tube.visible = on && trace && started;
        this.tube.geometry.setDrawRange(0, Math.floor(Math.min(1, t / this.T) * SEGMENTS + 1e-6) * SIDES * 6);
      }
      this.apex.visible = on && started && t >= this.top;
      this.landing.visible = on && started && t >= this.T;
    }
  }

  root.Yorunge = Yorunge;
  root.Cizim = { clear, dashes };
})(self);
