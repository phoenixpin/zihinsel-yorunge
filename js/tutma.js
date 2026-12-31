/* tutma.js: sahnede elle tutulup çekilen yerler. Hız okunun ucu hızı (eğik atışta açıyı da), jalondaki
   sarı halka yüksekliği ayarlar; kumanda kutusundaki kırmızı düğme deneyi başlatır ve durdurur. Fare, parmak,
   VR kumandası ve VR'da el aynı yeri aynı biçimde tutar: hepsi bir ışın verir. Halkalar yalnızca atış
   başlamadan önce görünür. */
(function (root) {
  const RING = 1.12;                       // halkanın jalondaki yüksekliği (m)
  const RAD = Math.PI / 180, clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // Tutma simgesi: sarı halka ve çekilebilecek yönleri gösteren uçlar
  function icon(dirs, hot) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    g.translate(64, 64); g.lineCap = g.lineJoin = 'round';
    for (const [w, color] of [[hot ? 17 : 14, 'rgba(16,22,20,.75)'], [hot ? 10 : 7, hot ? '#fff2b8' : '#f2c230']]) {
      g.lineWidth = w; g.strokeStyle = color;
      g.beginPath(); g.arc(0, 0, 30, 0, 7); g.stroke();
      for (const a of dirs) { g.save(); g.rotate(-a * RAD); g.beginPath(); g.moveTo(43, -9); g.lineTo(53, 0); g.lineTo(43, 9); g.stroke(); g.restore(); }
    }
    const t = new AFRAME.THREE.CanvasTexture(c);
    t.colorSpace = AFRAME.THREE.SRGBColorSpace;
    return t;
  }

  // Yerde gidilecek noktayı gösteren halka
  function spot() {
    const THREE = AFRAME.THREE, g = new THREE.Group(), mat = o => new THREE.MeshBasicMaterial({ color: '#f2c230', transparent: true, opacity: o, depthTest: false, side: THREE.DoubleSide });
    g.add(new THREE.Mesh(new THREE.RingGeometry(0.27, 0.32, 48), mat(0.95)), new THREE.Mesh(new THREE.CircleGeometry(0.27, 48), mat(0.18)));
    g.children.forEach(m => { m.rotation.x = -Math.PI / 2; m.renderOrder = 12; });
    g.visible = false;
    return g;
  }
  root.Tutma = { spot };

  AFRAME.registerComponent('tutma', {
    init() {
      const THREE = AFRAME.THREE, scene = this.el;
      this.sim = root.deney;
      this.view = scene.components['atis-sahnesi'];
      this.icons = {};
      this.group = new THREE.Group();
      scene.object3D.add(this.group);
      this.knobs = ['v0', 'v1', 'h'].map(id => {
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true }));
        sprite.renderOrder = 11; sprite.visible = false;
        this.group.add(sprite);
        return { id, sprite, at: new THREE.Vector3() };
      });
      // Kumanda kutusunun düğmesi (ortam.js, buildBox): simgesi yoktur, kendisi basılır.
      this.knobs.push({ id: 'dugme', sprite: null, at: new THREE.Vector3(), size: 0.09 });
      this.label = root.Yazi.makeLabel(0.1, '#ffe08a'); // yüksekliğin değeri, halkanın yanında
      this.label.visible = false;
      this.group.add(this.label);
      this.hot = null; this.held = null;
      this.ray = new THREE.Raycaster();
      this.touch = matchMedia('(pointer: coarse)').matches;
      this.span = this.touch ? 76 : 58; // halkanın ekrandaki eni (piksel)
    },

    // Tutulacak yerleri günceller. Sahne her karede, oklar çizildikten sonra çağırır.
    place() {
      const { sim, view } = this, p = sim.params, vr = this.el.is('vr-mode'), ready = sim.state === 'hazir' && sim.t === 0 && view.world.visible && view.view !== 'dusus';
      const e = view.eye, pulse = this.used ? 1 : 1 + 0.12 * Math.sin(performance.now() / 260);
      for (const k of this.knobs) {
        let on = ready;
        if (k.id === 'dugme') { this.press(k); continue; }
        if (k.id === 'h') {
          if (view.view === 'yan') k.at.set(view.frame.mast, p.h, 0);
          else { k.at.copy(view.real.pole.position); k.at.y += RING; on = ready && view.view === 'yakin'; }
        } else {
          const i = Number(k.id[1]), b = view.balls[i], now = sim.at(0, i), S = view.scaleAt(b.x0, p.h, b.z0), held = this.held && this.held.id === k.id;
          on = ready && b.on && view.show.velocity && now.speed > 0 && !(i && sim.four); // dört atışta hepsinin sürati eğik atılanınkiyle değişir
          // Halka okun ucundadır. İkinci top çok daha hızlıysa ok kısa kalır; halka yine de tutulabilecek kadar uzakta durur.
          const unit = held ? this.held.unit : Math.max(S * view.setScale, 0.6 * S / now.speed);
          k.reach = unit / (S * view.setScale);
          if (on) k.at.copy(b.v.position).add({ x: now.vx * unit, y: now.vy * unit, z: 0 });
        }
        k.on = k.sprite.visible = on;
        if (!on) continue;
        const hot = this.hot === k.id || (this.held && this.held.id === k.id), dirs = k.id === 'h' || p.tur === 'dusey' ? '90,270' : p.tur === 'yatay' ? '0,180' : '0,90,180,270';
        k.dirs = dirs;
        const key = dirs + hot, map = this.icons[key] || (this.icons[key] = icon(dirs.split(',').map(Number), hot));
        if (k.sprite.material.map !== map) { k.sprite.material.map = map; k.sprite.material.needsUpdate = true; }
        k.sprite.position.copy(k.at);
        const d = Math.hypot(k.at.x - e.x, k.at.y - e.y, k.at.z - e.z);
        k.size = vr ? d * 0.075 : this.pixels(d) * this.span;
        k.sprite.scale.setScalar(k.size * (hot ? 1.12 : pulse));
      }
      const h = this.knobs[2], shown = h.sprite.visible && view.view !== 'yan', value = this.pending ?? p.h;
      this.label.visible = shown || (h.sprite.visible && !!this.held && this.held.id === 'h');
      if (this.label.visible) {
        this.label.write('h = ' + root.Yazi.mesafe(value, value >= 10000 ? 1 : Number.isInteger(value) ? 0 : 1), 'left');
        this.label.setSize(h.size * (this.touch && !this.el.is('vr-mode') ? 0.36 : 0.5));
        const r = view.right;
        this.label.position.set(h.at.x + r.x * h.size * 0.55, h.at.y, h.at.z + r.z * h.size * 0.55);
      }
    },
    // d uzaklığında bir pikselin karşılığı (m)
    pixels(d) { const c = this.el.camera; return d * 2 * Math.tan(c.fov * RAD / 2) / Math.max(1, this.el.canvas.clientHeight); },

    // Ekrandaki (x, y) noktasından çıkan ışın
    screenRay(x, y) {
      const c = this.el.canvas, r = c.getBoundingClientRect();
      this.ray.setFromCamera({ x: (x - r.left) / r.width * 2 - 1, y: 1 - (y - r.top) / r.height * 2 }, this.el.camera);
      return this.ray.ray;
    },
    // Işının gösterdiği tutma yeri: en yakın açıdaki. margin: hoşgörü (radyan); VR'da elin titremesi için geniştir.
    pick(ray, margin) {
      let best = null, least = Infinity;
      for (const k of this.knobs) {
        if (!k.on) continue;
        const to = k.at.clone().sub(ray.origin), d = to.length(), a = to.divideScalar(d).angleTo(ray.direction), limit = Math.max(margin || 0, k.size / d * 0.55);
        if (a < limit && a < least) { least = a; best = k; }
      }
      return best && best.id;
    },
    hover(id) { this.hot = id; },
    // (p) noktasının hemen yanındaki tutma yeri (VR'da elle doğrudan tutmak için)
    nearest(p, reach) { return this.knobs.filter(k => k.on && k.at.distanceTo(p) < reach).sort((a, b) => a.at.distanceTo(p) - b.at.distanceTo(p))[0]; },

    // Kırmızı düğmenin yeri ve görünüşü; basılınca iner, sonra kendiliğinden kalkar.
    press(k) {
      const { box, cap } = this.view.real;
      k.on = box.visible = this.view.view === 'yakin';
      if (!k.on) return;
      cap.getWorldPosition(k.at);
      const down = Math.max(this.finger || 0, performance.now() - (this.pushed ?? -1e9) < 160 ? 1 : 0);
      cap.position.y += (cap.userData.y - 0.008 * down - cap.position.y) * 0.45;
      cap.material.emissiveIntensity = this.hot === 'dugme' ? 0.55 : 0.12;
      this.finger = 0;
    },
    push() { this.pushed = performance.now(); this.used = true; root.Ses.wake(); this.sim.toggle(); },
    /* Parmak ucu düğmeye değdi mi? hand: o elin durumu (kumanda.js); düğme bir kez basılır, parmak kalkınca yeniden kurulur. */
    poke(tip, hand) {
      const { box, cap } = this.view.real;
      if (!box.visible) return false;
      const q = tip.clone().applyMatrix4(cap.parent.matrixWorld.clone().invert()), over = Math.hypot(q.x, q.z) < 0.042 && q.y < cap.userData.top + 0.02 && q.y > -0.05, deep = cap.userData.top + 0.006 - q.y;
      if (!over) { hand.armed = q.y > cap.userData.top; return false; }
      this.finger = clamp(deep / 0.008, 0, 1);
      if (deep < 0.003 || !hand.armed) return false;
      hand.armed = false; this.push();
      return true;
    },

    /* Tutmaya başla. ray: { origin, direction }, y: ekrandaki düşey yer (VR'da yok). Ok çekilirken kadraj ve
       ok ölçeği sabit kalır, ok ucu tam elin altında durur; bırakınca sahne yeni değerlere göre yerleşir.
       Yükseklik çekilirken sahne birlikte yükselir ve uzaklaşır. */
    start(id, ray, y) {
      const k = this.knobs.find(q => q.id === id), { view, sim } = this;
      if (id === 'dugme') { this.push(); return; }
      this.used = true;
      this.view.hold = id !== 'h';
      this.held = { id, ray: null, y0: y, from: k.at.clone(), line: sim.toLine('h', sim.params.h) };
      if (id !== 'h') {
        // unit: 1 m/s'nin karşılığı olan uzunluk. Halkanın durduğu yerden hesaplanır, tutunca sıçramaz.
        const i = Number(id[1]), b = view.balls[i], base = b.v.position.clone();
        Object.assign(this.held, { base, unit: k.at.distanceTo(base) / sim.at(0, i).speed, S: view.scaleAt(b.x0, sim.params.h, b.z0) });
      }
      const hit = this.reach(ray, this.held.from);
      this.held.offset = hit ? this.held.from.clone().sub(hit) : new AFRAME.THREE.Vector3();
      if (y === undefined) this.held.y0 = hit ? hit.y : 0;
    },
    move(ray, y) { if (this.held) this.held.ray = { y, origin: ray.origin.clone(), direction: ray.direction.clone() }; },
    // Işının, tutulan noktadan geçen düzlemi deldiği yer. Eğik ve yatay atışta atış düzlemi, ötekilerde göze dönük düşey düzlem.
    reach(ray, at) {
      const THREE = AFRAME.THREE, { sim } = this, n = new THREE.Vector3(0, 0, 1);
      if (this.held.id === 'h' || !sim.planar) n.set(ray.origin.x - at.x, 0, ray.origin.z - at.z).normalize();
      const down = ray.direction.dot(n), t = at.clone().sub(ray.origin).dot(n) / down;
      return Math.abs(down) > 0.02 && t > 0 && t < 1e6 ? ray.origin.clone().addScaledVector(ray.direction, t) : null;
    },
    // Son hareketi deneye uygular; karede bir kez.
    apply() {
      const H = this.held;
      if (!H || !H.ray) return;
      const { sim } = this, { tur } = sim.params, hit = this.reach(H.ray, H.from), vr = this.el.is('vr-mode');
      const before = JSON.stringify(sim.params) + this.pending;
      if (H.id === 'h') {
        // Bilgisayarda ekranın üçte ikisi, VR'da yaklaşık bir buçuk metrelik el hareketi bütün aralığı gezer.
        const up = !vr ? (H.y0 - H.ray.y) / (this.view.free().h * 0.66)
          : hit ? (hit.y - H.y0) / Math.max(0.5, Math.hypot(H.from.x - H.ray.origin.x, H.from.z - H.ray.origin.z) * 0.62) : null;
        if (up !== null) {
          const value = sim.fromLine('h', H.line + up * 1000, true);
          // VR'da öğrenci döşemeyle birlikte sallanmasın: yeni yükseklik bırakınca uygulanır.
          if (vr && this.view.view === 'yakin') this.pending = value; else sim.set('h', value);
        }
      } else {
        const i = Number(H.id[1]), most = 9 * H.S, d = hit ? hit.add(H.offset).sub(H.base) : null;
        let len = most, angle = null;
        if (d) { len = tur === 'dusey' ? d.y : tur === 'yatay' ? d.x : Math.hypot(Math.max(0, d.x), Math.max(0, d.y)); angle = Math.round(Math.atan2(Math.max(0, d.y), Math.max(1e-6, d.x)) / RAD); }
        else if (H.last) len = H.last > most * 0.5 ? most : H.last;
        len = clamp(len, 0, most); H.last = len;
        const raw = len / H.unit, q = raw < 100 ? 1 : raw < 1000 ? 5 : 10, speed = clamp(Math.round(raw / q) * q, 5, sim.max('v0'));
        sim.set(i && tur === 'dusey' ? 'v0b' : 'v0', speed);
        if ((tur === 'egik' || sim.four) && angle !== null) sim.set(i ? 'angleB' : 'angle', clamp(angle, 5, 90));
      }
      H.ray = null;
      return before !== JSON.stringify(sim.params) + this.pending;
    },
    end() {
      if (!this.held) return;
      const { sim } = this, id = this.held.id, value = this.pending ?? sim.params.h;
      this.held = null; this.pending = undefined;
      this.view.hold = false;
      if (id === 'h') {
        const h = value < 100 ? Math.max(sim.min('h'), Math.round(value)) : value;
        this.view.changeHeight(h);
      }
      this.view.layout();
    }
  });
})(self);
