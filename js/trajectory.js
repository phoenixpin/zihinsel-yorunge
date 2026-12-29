/* trajectory.js: cismin geçtiği yol. Eşit zaman aralıklı iz noktaları, yatay ve eğik atışta
   yörünge çizgisi, tepe noktası ve menzil işaretleri; ayrıca önceki atışın soluk izi.
   Hepsi cismin alt noktasına göredir; böylece cetveldeki değerle aynı yeri gösterir. */
(function (root) {
  const SEGMENTS = 220, SIDES = 6;

  /* Yolun çizileceği anlar. Uçlarda (gözlemcinin durabileceği yerlerde) çok sık, ortada seyrektir;
     eşit aralık alınsaydı uzun atışların göze yakın ilk parçası düz çizgiye, eğri de sivri köşeye dönerdi. */
  function moments(T, first) {
    const n = SEGMENTS / 2, q = Math.log(T / 2 / first + 1) / n, list = [];
    for (let k = 0; k <= SEGMENTS; k++) list.push(k <= n ? first * (Math.exp(q * k) - 1) : T - first * (Math.exp(q * (SEGMENTS - k)) - 1));
    list[0] = 0; list[SEGMENTS] = T;
    return list;
  }

  function clear(group) {
    group.children.slice().forEach(o => {
      group.remove(o);
      if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
      if (o.geometry && !o.isSprite) o.geometry.dispose();
    });
  }

  /* (x1, y1) ile (x2, y2) arasında, z derinliğinde kesikli çizgi. size: ölçek veya at(x, y) işlevi;
     işlevse kalınlık her parçada göze uzaklığa uyar, yakındaki parçalar iri bloklara dönüşmez. */
  function dashes(group, x1, y1, x2, y2, z, size, color, opacity = 1) {
    const THREE = AFRAME.THREE, L = Math.hypot(x2 - x1, y2 - y1), at = typeof size === 'function' ? size : () => size;
    const material = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity });
    for (let d = 0; d < L;) {
      const S = at(x1 + (x2 - x1) * d / L, y1 + (y2 - y1) * d / L), step = Math.max(0.5 * S, L / 120), len = Math.min(step * 0.56, L - d), k = (d + len / 2) / L;
      const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05 * S, 0.05 * S), material);
      m.position.set(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k, z);
      m.rotation.z = Math.atan2(y2 - y1, x2 - x1);
      group.add(m);
      d += step;
    }
  }

  class Yorunge {
    // faded: önceki atışın soluk izi mi?
    constructor(parent, color, ink, faded = false) {
      Object.assign(this, { color, ink, faded });
      this.dots = new AFRAME.THREE.Group();
      this.apex = new AFRAME.THREE.Group();
      this.landing = new AFRAME.THREE.Group();
      this.group = new AFRAME.THREE.Group();
      this.group.add(this.dots, this.apex, this.landing);
      parent.add(this.group);
    }
    show(on) { this.group.visible = on; }
    empty() {
      [this.dots, this.apex, this.landing].forEach(clear);
      for (const k of ['tube', 'tail']) if (this[k]) { this[k].removeFromParent(); this[k].geometry.dispose(); this[k].material.dispose(); this[k] = null; }
    }

    /* x0, z0: cismin sahnedeki başlangıç yeri, r: çizilen yarıçap, at(x, y): o noktadaki yazı ve
       çizgi ölçeği, edge: menzil yazısının konacağı saha kenarı (z) */
    build(sim, i, x0, z0, r, at, edge) {
      const THREE = AFRAME.THREE, { mesafe, makeLabel } = root.Yazi, { faded } = this;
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
      // İkinci topun menzil yazısı, ancak iki top birbirine yakın düştüyse bir sıra aşağı iner.
      const beside = i && Math.abs(R - sim.range(0)) < 5 * at(x0 + R, 0);
      // lift: yazının noktadan yukarı kayması (S cinsinden). Ekranda uygulanır; dik yukarı veya aşağı bakarken de yazılar ayrık kalır.
      const text = (group, str, x, y, z, S, lift, align = 'center') => {
        const size = (faded ? 0.72 : 0.85) * S, l = makeLabel(size, this.ink);
        l.write(str, align);
        l.center.y = 0.5 - lift * S / size;
        l.position.set(x, y, z);
        if (faded) l.material.opacity = 0.8;
        group.add(l);
      };
      if (sim.planar && (R > 0.01 || top > 0)) {
        const curve = new THREE.Curve(), times = this.times = moments(T, Math.min(T / SEGMENTS, 2 / Math.max(1, sim.at(0, i).speed)));
        const when = u => { const k = Math.min(SEGMENTS - 1, Math.floor(u * SEGMENTS)); return times[k] + (times[k + 1] - times[k]) * (u * SEGMENTS - k); };
        this.point = (t, v = new THREE.Vector3()) => { const s = sim.at(t, i); return v.set(x0 + s.x, Math.max(0, s.y), z0); };
        curve.getPoint = curve.getPointAt = (u, v) => this.point(when(u), v);
        curve.getTangent = curve.getTangentAt = (u, v = new THREE.Vector3()) => { const s = sim.at(when(u), i); return v.set(s.vx, s.vy || -1e-9, 0).normalize(); };
        const R1 = at(x0 + R, 0), geometry = new THREE.TubeGeometry(curve, SEGMENTS, 1, SIDES), pos = geometry.attributes.position;
        const c = new THREE.Vector3(), q = new THREE.Vector3(), w = faded ? 0.026 : 0.042;
        for (let k = 0; k < pos.count; k++) { // kalınlık, bulunduğu yerin ölçeğine göre
          curve.getPoint(Math.floor(k / (SIDES + 1)) / SEGMENTS, c);
          q.fromBufferAttribute(pos, k).sub(c).multiplyScalar(w * at(c.x, c.y)).add(c);
          pos.setXYZ(k, q.x, q.y, q.z);
        }
        this.tube = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: this.color, transparent: faded, opacity: faded ? 0.6 : 1 }));
        this.dots.parent.add(this.tube);
        if (!faded) { // çizilen son nokta ile topun arasını kapatan parça
          this.tail = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, SIDES, 1, true), new THREE.MeshBasicMaterial({ color: this.color }));
          this.tail.frustumCulled = false;
          this.thick = (x, y) => w * at(x, y);
          this.dots.parent.add(this.tail);
        }
        text(this.landing, (faded ? 'önceki ' : 'R = ') + mesafe(R), x0 + R, 0, edge, R1, beside || faded ? -2.25 : -1.2);
      }
      if (top > 0) {
        const x = x0 + (sim.planar ? sim.at(top, i).x : 0), S = at(x, H), label = (faded ? 'önceki ' : 'h_{max} = ') + mesafe(H);
        if (sim.planar) {
          if (!faded) dashes(this.apex, x, 0, x, H, z0, at, this.color);
          // İki yörünge varken alçak olanın yazısı eğrinin altına, yüksek olanınki üstüne gelir.
          const below = !faded && sim.params.compare && H < sim.maxHeight;
          if (!faded) text(this.apex, label, x, H, z0, S, below ? -0.8 : 1.9);
        } else {
          const side = i ? 1 : sim.params.compare || faded ? -1 : 1;
          dashes(this.apex, x - 1.2 * S, H, x + 1.2 * S, H, z0, S, this.color, faded ? 0.7 : 1);
          text(this.apex, label, x + side * 1.35 * S, H, z0, S, faded ? 0 : sim.params.compare ? 2.8 : 1.7, side > 0 ? 'left' : 'right'); // hız yazısının üstünde
        }
      }
    }

    // t: deneyin zamanı, on: cisim görünüyor mu, trace: iz açık mı
    update(t, on, trace, started) {
      this.dots.children.forEach(d => { d.visible = on && trace && started && d.userData.t <= t; });
      if (this.tube) {
        this.tube.visible = on && trace && started;
        let a = 0, b = SEGMENTS;
        while (a < b) { const m = (a + b + 1) >> 1; if (this.times[m] <= t + 1e-9) a = m; else b = m - 1; }
        this.tube.geometry.setDrawRange(0, a * SIDES * 6);
        if (this.tail) {
          const THREE = AFRAME.THREE, p = this.point(this.times[a]), d = this.point(Math.min(t, this.T)).sub(p), L = d.length();
          this.tail.visible = this.tube.visible && L > 1e-5;
          if (this.tail.visible) {
            const w = this.thick(p.x + d.x, p.y + d.y);
            this.tail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().divideScalar(L));
            this.tail.position.copy(p).addScaledVector(d, 0.5);
            this.tail.scale.set(w, L, w);
          }
        }
      }
      this.apex.visible = on && started && t >= this.top;
      this.landing.visible = on && started && t >= this.T;
    }
  }

  root.Yorunge = Yorunge;
  root.Cizim = { clear, dashes };
})(self);
