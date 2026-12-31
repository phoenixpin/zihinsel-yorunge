/* trajectory.js: cismin geçtiği yol. Dört atışta da yol çizgisi, eşit zaman aralıklı iz noktaları,
   tepe noktası ve menzil işaretleri; ayrıca önceki atışın soluk izi. Çizgi cismin merkezinden geçer:
   fırlatıcının namlusundan çıkar, topun ortasında biter. */
(function (root) {
  const PARTS = 256, clamp = x => Math.max(0, Math.min(1, x));

  /* a ile b arasını n parçaya böler: uçlarda (cismin, tepe noktasının veya gözlemcinin olduğu yerlerde) çok sık,
     ortada seyrek. Eşit aralık alınsaydı uzun atışların göze yakın parçası kırık çizgiye dönerdi. */
  function spread(out, from, n, a, b, first) {
    const D = b - a, half = n / 2, s = Math.min(first, D / n), q = D > 0 ? Math.log(D / 2 / s + 1) / half : 0;
    for (let k = 0; k <= n; k++) out[from + k] = D > 0 ? (k <= half ? a + s * (Math.exp(q * k) - 1) : b - s * (Math.exp(q * (n - k)) - 1)) : a;
    out[from] = a; out[from + n] = b;
  }

  class Yorunge {
    // faded: önceki atışın soluk izi mi?
    constructor(parent, color, ink, faded = false) {
      const THREE = AFRAME.THREE;
      Object.assign(this, { color, ink, faded, at: new Float64Array(PARTS + 1) });
      this.apex = new THREE.Group();
      this.landing = new THREE.Group();
      this.group = new THREE.Group();
      this.group.add(this.apex, this.landing);
      parent.add(this.group);
      this.line = new root.Cizim.Cizgi([PARTS + 1], faded ? { renk: color, kalin: 2, opak: 0.62, sira: 3 } : { renk: color, kalin: 3.2, govde: 0.003, sira: 5 });
      this.line.mesh.visible = false;
      this.group.add(this.line.mesh);
    }
    show(on) { this.group.visible = on; }
    empty() {
      [this.apex, this.landing].forEach(root.Cizim.clear);
      if (this.dots) this.dots.dispose();
      this.dots = null; this.T = 0; this.last = null;
      this.line.mesh.visible = false;
    }

    /* x0, z0: cismin sahnedeki başlangıç yeri, at(x, y): o noktadaki yazı ölçeği,
       edge: menzil yazısının konacağı saha kenarı (z) */
    build(sim, i, x0, z0, at, edge) {
      const { mesafe, makeLabel } = root.Yazi, { Noktalar, lines } = root.Cizim, { faded } = this;
      this.empty();
      const T = this.T = sim.duration(i), top = this.top = sim.topTime(i), start = sim.launch(i), c = root.Fizik.ironRadius(start.m);
      Object.assign(this, { sim, i, x0, z0, c, first: 2 / Math.max(1, start.v0), start: start.h });
      // Düşey atışta iniş izi çıkış izinin üstüne binmesin diye biraz yana çizilir.
      const back = sim.params.tur === 'dusey' ? 0.32 * at(x0, start.h) : 0;
      if (!faded && T > 0) {
        const n = Math.ceil(T / sim.strobe - 1e-9), dots = this.dots = new Noktalar(n, { renk: this.color, govde: 0.004, sira: 6 });
        this.moments = Array.from({ length: n }, (_, k) => {
          const t = k * sim.strobe, s = sim.at(t, i), falling = back && t > top;
          dots.put(k, x0 + (sim.planar ? s.x : falling ? back : 0), s.y + c, z0);
          return { t, opacity: falling ? 0.6 : 1 };
        });
        const P = dots.P, gap = k => (k >= 0 && k < n - 1 ? Math.hypot(P[k * 3] - P[k * 3 + 3], P[k * 3 + 1] - P[k * 3 + 4]) : 0);
        this.moments.forEach((m, k) => { m.gap = Math.max(gap(k), gap(k - 1)); }); // komşusuna uzaklığı
        this.pop = 0.2 * sim.strobe; // yeni nokta bu sürede büyür, birden belirmez
        this.group.add(dots.mesh);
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
      const flat = R < 0.01 && sim.four; // dört atışta dik çıkan topun menzili ve tepe çizgisi yazılmaz, yolunun üstüne binerdi
      if (sim.planar && !flat && (R > 0.01 || top > 0)) text(this.landing, (faded ? 'önceki ' : 'R = ') + mesafe(R), x0 + R, 0, edge, at(x0 + R, 0), beside || faded ? -2.25 : -1.2);
      if (top > 0) {
        const x = x0 + (sim.planar ? sim.at(top, i).x : 0), S = at(x, H), label = (faded ? 'önceki ' : 'h_{max} = ') + mesafe(H);
        const dash = (...ends) => this.apex.add(lines([ends], { renk: this.color, kalin: 2, kesik: 15, sira: 4, opak: faded ? 0.7 : 0.9 }));
        if (sim.planar) {
          if (!faded && !flat) dash(x, 0, z0, x, H + c, z0);
          // İki yörünge varken alçak olanın yazısı eğrinin altına, yüksek olanınki üstüne gelir.
          const below = !faded && sim.params.compare && H < sim.maxHeight;
          if (!faded) text(this.apex, label, x, H, z0, S, below ? -0.8 : 1.9);
        } else {
          const side = i ? 1 : sim.params.compare || faded ? -1 : 1;
          dash(x - 1.2 * S, H + c, z0, x + 1.2 * S, H + c, z0);
          text(this.apex, label, x + side * 1.35 * S, H, z0, S, faded ? 0 : sim.params.compare ? 2.8 : 1.7, side > 0 ? 'left' : 'right'); // hız yazısının üstünde
        }
      }
    }

    // t: deneyin zamanı, on: cisim görünüyor mu, trace: iz açık mı, eye: gözün yeri, pixel: bir pikselin açısı
    update(t, on, trace, started, eye, pixel) {
      const live = on && started && this.T > 0, now = Math.min(t, this.T), shown = live && trace && now > 0;
      this.line.mesh.visible = shown;
      if (shown && (now !== this.last || (!this.sim.planar && Math.abs(eye.y - this.eyeY) > 0.5))) this.trace(now, eye);
      if (this.dots) {
        this.dots.mesh.visible = shown;
        if (shown) this.moments.forEach((m, k) => {
          // Uzaktan bakınca sıkışan noktalar küçülüp kaybolur; çizgi boncuk dizisine dönmez.
          const P = this.dots.P, o = k * 3, far = Math.hypot(P[o] - eye.x, P[o + 1] - eye.y, P[o + 2] - eye.z), room = clamp((m.gap / (far * pixel) - 5) / 7);
          this.dots.size(k, room * (t >= this.T ? 1 : clamp((t - m.t) / this.pop)), m.opacity);
        });
      }
      this.apex.visible = live && t >= this.top;
      this.landing.visible = live && t >= this.T;
    }
    // Atıldığı andan now anına kadarki yol. Son nokta her zaman cismin merkezidir.
    trace(now, eye) {
      const { sim, i, x0, z0, c, at, line, top } = this;
      this.last = now; this.eyeY = eye.y;
      if (sim.planar) {
        if (top > 0 && top < now) { spread(at, 0, PARTS / 2, 0, top, this.first); spread(at, PARTS / 2, PARTS / 2, top, now, this.first); }
        else spread(at, 0, PARTS, 0, now, this.first);
        for (let k = 0; k <= PARTS; k++) { const s = sim.at(at[k], i); line.put(k, x0 + s.x, Math.max(0, s.y) + c, z0, s.vx, s.vy, 0); }
      } else { // düz çizgi: cismin geçtiği en alçak ve en yüksek nokta arası, gözün hizasında sık
        const y = Math.max(0, sim.at(now, i).y), low = Math.min(this.start, y), high = top > 0 && now >= top ? sim.top(i) : Math.max(this.start, y), mid = Math.max(low, Math.min(high, eye.y));
        spread(at, 0, PARTS / 2, low, mid, 0.05); spread(at, PARTS / 2, PARTS / 2, mid, high, 0.05);
        for (let k = 0; k <= PARTS; k++) line.put(k, x0, at[k] + c, z0, 0, 1, 0);
      }
    }
  }

  root.Yorunge = Yorunge;
})(self);
