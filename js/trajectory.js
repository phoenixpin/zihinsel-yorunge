/* trajectory.js: cismin geçtiği yol. Eşit zaman aralıklı iz noktaları, yatay ve eğik atışta
   yörünge çizgisi, tepe noktası ve menzil işaretleri; ayrıca önceki atışın soluk izi.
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

  // (x1, y1) ile (x2, y2) arasında, z derinliğinde kesikli çizgi
  function dashes(group, x1, y1, x2, y2, z, S, color, opacity = 1) {
    const THREE = AFRAME.THREE, L = Math.hypot(x2 - x1, y2 - y1), step = Math.max(0.5 * S, L / 120);
    const material = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity });
    for (let d = 0; d < L; d += step) {
      const len = Math.min(step * 0.56, L - d), k = (d + len / 2) / L;
      const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05 * S, 0.05 * S), material);
      m.position.set(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k, z);
      m.rotation.z = Math.atan2(y2 - y1, x2 - x1);
      group.add(m);
    }
  }

  class Yorunge {
    // faded: önceki atışın soluk izi mi?
    constructor(parent, color, ink, faded = false) {
      Object.assign(this, { color, ink, faded });
      this.dots = new AFRAME.THREE.Group();
      this.apex = new AFRAME.THREE.Group();
      this.landing = new AFRAME.THREE.Group();
      parent.add(this.dots, this.apex, this.landing);
    }
    empty() {
      [this.dots, this.apex, this.landing].forEach(clear);
      if (this.tube) { this.tube.removeFromParent(); this.tube.geometry.dispose(); this.tube.material.dispose(); this.tube = null; }
    }

    /* x0, z0: cismin sahnedeki başlangıç yeri, r: çizilen yarıçap, at(x, y): o noktadaki yazı ve
       çizgi ölçeği, edge: menzil yazısının konacağı saha kenarı (z) */
    build(sim, i, x0, z0, r, at, edge) {
      const THREE = AFRAME.THREE, { sayi, makeLabel } = root.Yazi, { faded } = this;
      this.empty();
      const T = this.T = sim.duration(i), top = this.top = sim.topTime(i), tur = sim.params.tur;
      const thin = Math.min(0.1, r * 0.38 / at(x0, sim.params.h)); // nokta, topun kendisinden küçük kalır
      const back = tur === 'dusey' ? 0.32 * at(x0, sim.params.h) : 0;
      for (let k = 0; !faded && k * sim.strobe < T; k++) {
        const t = k * sim.strobe, s = sim.at(t, i), falling = back && t > top, x = x0 + (sim.planar ? s.x : falling ? back : 0);
        const dot = new THREE.Mesh(new THREE.SphereGeometry(thin * at(x, s.y), 16, 12),
          new THREE.MeshBasicMaterial({ color: this.color, transparent: true, opacity: falling ? 0.45 : 0.75 }));
        // Düşey atışta iniş izi çıkış izinin üstüne binmesin diye biraz yana çizilir.
        dot.position.set(x, s.y, z0);
        dot.userData.t = t;
        this.dots.add(dot);
      }
      const H = sim.top(i), R = sim.range(i);
      const text = (group, str, x, y, z, S, align = 'center') => {
        const l = makeLabel((faded ? 0.72 : 0.85) * S, this.ink);
        l.write(str, align);
        l.position.set(x, y, z);
        if (faded) l.material.opacity = 0.8;
        group.add(l);
      };
      if (sim.planar && R > 0.01) {
        const curve = new THREE.Curve();
        // Yol, zamanla eşit adımlı örneklenir; böylece yalnızca geçilen kısmı çizilebilir.
        curve.getPoint = curve.getPointAt = (u, v = new THREE.Vector3()) => {
          const s = sim.at(u * T, i);
          return v.set(x0 + s.x, Math.max(0, s.y), z0);
        };
        const R1 = at(x0 + R, 0), geometry = new THREE.TubeGeometry(curve, SEGMENTS, 1, SIDES), pos = geometry.attributes.position;
        const c = new THREE.Vector3(), q = new THREE.Vector3(), w = faded ? 0.026 : 0.042;
        for (let k = 0; k < pos.count; k++) { // kalınlık, bulunduğu yerin ölçeğine göre
          curve.getPoint(Math.floor(k / (SIDES + 1)) / SEGMENTS, c);
          q.fromBufferAttribute(pos, k).sub(c).multiplyScalar(w * at(c.x, c.y)).add(c);
          pos.setXYZ(k, q.x, q.y, q.z);
        }
        this.tube = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: this.color, transparent: faded, opacity: faded ? 0.6 : 1 }));
        this.dots.parent.add(this.tube);
        text(this.landing, (faded ? 'önceki ' : 'R = ') + sayi(R, 2) + ' m', x0 + R, (i || faded ? -2.25 : -1.2) * R1, edge, R1);
      }
      if (top > 0) {
        const x = x0 + (sim.planar ? sim.at(top, i).x : 0), S = at(x, H), label = (faded ? 'önceki ' : 'h_{max} = ') + sayi(H, 2) + ' m';
        if (sim.planar) {
          if (!faded) dashes(this.apex, x, 0, x, H, z0, S, this.color);
          // İki yörünge varken alçak olanın yazısı eğrinin altına, yüksek olanınki üstüne gelir.
          const below = !faded && sim.params.compare && H < sim.maxHeight;
          if (!faded) text(this.apex, label, x, below ? H - 0.8 * S : H + r * 2 + 1.5 * S, z0, S);
        } else {
          const side = i ? 1 : sim.params.compare || faded ? -1 : 1;
          dashes(this.apex, x - 1.2 * S, H, x + 1.2 * S, H, z0, S, this.color, faded ? 0.7 : 1);
          text(this.apex, label, x + side * 1.35 * S, H + (faded ? 0 : 0.1 * S), z0, S, side > 0 ? 'left' : 'right');
        }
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
