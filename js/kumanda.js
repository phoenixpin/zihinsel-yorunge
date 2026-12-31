/* kumanda.js: VR'da kullanım. Quest kumandaları ve çıplak el aynı işi yapar.
     Dokunma: parmak ucu (kumandada burnu) panele veya kırmızı düğmeye değince basar
     Tetik (elde: baş ve işaret parmağını birleştirme): düğmeye bas, halkayı veya paneli tut, yere tutunca oraya git
     Yan tuş: paneli neresinden olursa olsun tut, taşı      Taşırken çubuk ileri, geri: uzaklaştır, yaklaştır
     A / X: başlat, durdur       B / Y: paneli aç, kapat
     Çubuk sağa, sola: 30° dön   Çubuk ileri: gösterilen yere git
   Yer ve bakış değişiklikleri kısa bir kararmayla olur, görüntü kaymaz; bu baş dönmesini önler.
   Ellerin ve kumandaların görünüşü eller.js'tedir. */
(function (root) {
  const REACH = 14;                        // yerde gidilebilecek en uzak nokta (m)
  const TOUCH = 0.008, LIFT = 0.022;       // parmak ucu ekrana bu kadar yaklaşınca basar, bu kadar uzaklaşınca bırakır (m)
  const NEAR = 0.07;                       // elin paneli doğrudan tutabildiği uzaklık (m)
  const RAD = Math.PI / 180;

  AFRAME.registerComponent('kumanda', {
    init() {
      const THREE = AFRAME.THREE, scene = this.el.sceneEl, xr = scene.renderer.xr, { onde } = root.Eller;
      this.scene = scene; this.sim = root.deney;
      this.world = new THREE.Group(); this.world.visible = false;
      scene.object3D.add(this.world);
      this.spot = root.Tutma.spot(); this.world.add(this.spot);
      this.sides = [0, 1].map(i => {
        // tip: dokunan uç, grasp: tutan nokta (dünyada). held: 'tut' (halka), 'panel' (düğme, sürgü), 'tasi' (panelin kendisi)
        const h = { i, src: null, aim: xr.getController(i), grip: xr.getControllerGrip(i), joints: xr.getHand(i), models: {}, model: null, tip: new THREE.Vector3(), grasp: new THREE.Vector3(), hit: null, held: null, down: false, was: {}, stick: 0 };
        this.el.object3D.add(h.aim, h.grip, h.joints);
        // Işın ve ucundaki nokta
        h.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.0009, 0.0022, 1, 8, 1, true).translate(0, 0.5, 0).rotateX(-Math.PI / 2),
          onde(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false })));
        h.dot = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true }));
        h.beam.renderOrder = 30; h.dot.renderOrder = 31;
        h.beam.frustumCulled = false;
        this.world.add(h.beam, h.dot);
        h.aim.addEventListener('connected', e => { h.was = {}; this.connect(h, e.data); });
        h.aim.addEventListener('disconnected', () => { this.release(h); h.src = null; });
        h.aim.addEventListener('selectstart', () => this.press(h));
        h.aim.addEventListener('selectend', () => this.release(h));
        h.aim.addEventListener('squeezestart', () => {
          if (h.held || !h.src || h.src.hand) return;
          const q = this.panel().near(h.grasp);
          this.carry(h, !!q && Math.abs(q.z) < NEAR);
        });
        h.aim.addEventListener('squeezeend', () => { if (h.held === 'tasi' && !h.pressed) this.release(h); });
        return h;
      });
      scene.addEventListener('enter-vr', () => { this.world.visible = true; this.since = performance.now(); root.Oturum.start(); });
      scene.addEventListener('exit-vr', () => { this.sides.forEach(h => this.release(h)); this.world.visible = false; root.Oturum.stop(); });
      root.Eller.load(scene, () => this.sides.forEach(h => this.connect(h, h.src)));
      root.Kumanda = this;
    },
    panel() { return this.el.querySelector('[vr-panel]').components['vr-panel']; },
    grab() { return this.scene.components.tutma; },
    eye() { return this.el.components['gozlem-noktasi']; },

    // Titreşim. Elde (kumandasız) sessizce geçilir.
    pulse(h, strength, ms) {
      const g = h && h.src && h.src.gamepad, a = g && g.hapticActuators && g.hapticActuators[0];
      if (a && a.pulse) a.pulse(strength, ms);
    },
    pulseAll(strength, ms) { if (this.world.visible) this.sides.forEach(h => this.pulse(h, strength, ms)); },

    // Kaynak bağlandı (veya model paketi geldi): eli ya da kumandayı kurar.
    connect(h, src) {
      h.src = src || null; h.model = null;
      if (!src || !root.VrModel || src.targetRayMode !== 'tracked-pointer') return;
      const side = src.handedness === 'left' ? 'left' : 'right', key = (src.hand ? 'el' : 'kumanda') + side;
      if (!h.models[key]) {
        h.models[key] = src.hand ? new root.Eller.Eldiven(h.joints, side) : new root.Eller.Kumanda(h.grip, side);
        this.hints(h.models[key], side, !!src.hand);
      }
      h.model = h.models[key];
    },

    // İlk yarım dakikada tuşların ve hareketlerin adı elin yanında yazar.
    hints(model, side, hand) {
      const THREE = AFRAME.THREE, s = side === 'left' ? -1 : 1, g = model.tips = new THREE.Group(), out = s > 0 ? 'left' : 'right', inn = s > 0 ? 'right' : 'left';
      const tip = (text, p, align, size = 0.0145) => { const t = root.Yazi.makeLabel(size, '#f2f5f2', 1024); t.write(text, align); t.position.copy(p); t.userData.at = p; t.renderOrder = 32; g.add(t); };
      if (hand) {
        if (s > 0) { tip('Panele parmağınla dokun', new THREE.Vector3(0, 0.082, 0.02), 'center', 0.0165); tip('Uzaktan: iki parmağını birleştirip tut', new THREE.Vector3(0, 0.062, 0.02), 'center', 0.0165); }
        model.wrist.add(g);
        return;
      }
      const mid = name => new THREE.Box3().setFromObject(model.parts[name].node).getCenter(new THREE.Vector3()), at = (name, x, y, z = 0) => mid(name).add({ x: x * s, y, z });
      model.group.updateMatrixWorld(true);
      const inv = model.group.matrixWorld.clone().invert(), put = (text, name, x, y, z, align) => tip(text, at(name, x, y, z).applyMatrix4(inv), align);
      put(s > 0 ? 'B: panel' : 'Y: panel', 'ust', 0.024, 0.014, -0.012, out);
      put(s > 0 ? 'A: başlat' : 'X: başlat', 'alt', 0.024, 0.006, 0.012, out);
      put('Çubuk: dön, ilerle', 'cubuk', -0.026, 0.026, 0.004, inn);
      put('Tetik: tut, seç', 'tetik', -0.028, 0.004, -0.024, inn);
      put('Yan tuş: paneli taşı', 'yan', -0.024, -0.016, 0.026, inn);
      model.group.add(g);
    },

    // Elin duruşuna göre üst üste gelen ipuçları, gözden bakınca alt alta dizilir.
    spread(g) {
      const THREE = AFRAME.THREE, eye = this.scene.camera.matrixWorld, view = eye.clone().invert(), back = new THREE.Matrix4();
      g.updateWorldMatrix(true, false);
      back.copy(g.matrixWorld).invert().multiply(eye);
      // Karşılaştırma görüş açısıyladır: yazılar gözden farklı uzaklıkta durur.
      const list = g.children.map(t => {
        const p = t.userData.at.clone().applyMatrix4(g.matrixWorld).applyMatrix4(view), d = Math.max(0.05, -p.z), x0 = (p.x - t.center.x * t.scale.x) / d;
        return { t, p, d, x0, x1: x0 + t.frac * t.scale.x / d, y: p.y / d, h: t.scale.y * 0.92 / d };
      }).sort((a, b) => b.y - a.y);
      list.forEach((q, i) => {
        for (const o of list.slice(0, i)) if (q.x0 < o.x1 && o.x0 < q.x1) q.y = Math.min(q.y, o.y - (o.h + q.h) / 2);
        q.p.y = q.y * q.d;
        q.t.position.copy(q.p).applyMatrix4(back);
      });
    },

    // ---- elin ve ışının yeri ----
    ray(h) {
      const THREE = AFRAME.THREE;
      h.aim.updateWorldMatrix(true, false);
      return { origin: new THREE.Vector3().setFromMatrixPosition(h.aim.matrixWorld), direction: new THREE.Vector3(0, 0, -1).transformDirection(h.aim.matrixWorld) };
    },
    // Dokunan uç ve tutan nokta: elde işaret parmağının ucu ile iki parmağın arası, kumandada burnu
    points(h, r) {
      const J = h.src.hand && h.joints.joints, a = J && J['index-finger-tip'], b = J && J['thumb-tip'];
      if (!h.src.hand) { h.tip.copy(r.origin); h.grasp.copy(r.origin); return h.grip.visible; }
      if (!a || !b || !a.visible || !b.visible) return false;
      for (const j of [a, b]) j.updateWorldMatrix(true, false);
      h.tip.setFromMatrixPosition(a.matrixWorld); h.grasp.setFromMatrixPosition(b.matrixWorld).add(h.tip).multiplyScalar(0.5);
      return true;
    },
    head() { return this.scene.components['atis-sahnesi'].eye; },
    // Yakındaki halka doğrudan elle çekilirken: gözden elin tuttuğu noktaya giden ışın. Halka elin altında kalır.
    sight(h) { const e = this.head(); return { origin: e.clone(), direction: h.grasp.clone().sub(e).normalize() }; },
    hold(h, r) {
      const g = h.src.gamepad, y = !h.src.hand && g && g.axes[3] || 0;
      return { ray: r, grasp: h.grasp, reach: r.origin.distanceTo(this.head()), push: Math.abs(y) > 0.2 ? -y : 0 };
    },
    carry(h, near) {
      if (!this.panel().grab(this.hold(h, this.ray(h)), near)) return;
      h.held = 'tasi';
      this.pulse(h, 0.5, 22);
    },
    // Elin gösterdiği şey: önce hemen yanındakiler, sonra ışının ucundaki panel, tutulacak yerler ve yer
    find(h, r) {
      const p = this.panel(), g = this.grab(), q = p.near(h.grasp), close = g.nearest(h.grasp, 0.09);
      if (close) return { type: 'tut', id: close.id, point: close.at.clone(), dist: 0, near: true };
      if (q && Math.abs(q.z) < NEAR) { const n = p.at(q.x, q.y); if (n && !n.out) return { type: 'panel', near: true, ...n }; }
      const far = p.hit(r);
      if (far) return { type: 'panel', ...far };
      const id = g.pick(r, 2.6 * RAD);
      if (id) { const k = g.knobs.find(q => q.id === id); return { type: 'tut', id, point: k.at.clone(), dist: k.at.distanceTo(r.origin) }; }
      const spot = this.scene.components['atis-sahnesi'].groundAt(r, REACH);
      return spot && { type: 'yer', point: spot, dist: spot.distanceTo(r.origin) };
    },

    // ---- basma ve bırakma ----
    press(h) {
      root.Ses.wake();
      h.pressed = true;
      if (h.held || h.down || !h.src) return;
      const hit = h.hit = this.find(h, this.ray(h));
      if (!hit) return;
      this.pulse(h, 0.5, 18);
      if (hit.type === 'yer') this.eye().goTo(hit.point);
      else if (hit.type === 'tut') {
        if (hit.id === 'dugme') { this.grab().push(); this.used(); return; }
        if (this.grab().held) return;
        h.held = 'tut'; h.near = hit.near;
        this.grab().start(hit.id, hit.near ? this.sight(h) : this.ray(h));
      } else if (hit.id === 'tasi') this.carry(h, hit.near);
      else { h.held = 'panel'; h.near = hit.near; this.panel().press(hit); }
    },
    release(h) {
      h.pressed = false; h.down = false;
      if (h.held === 'tut') { this.grab().end(); this.pulse(h, 0.35, 15); }
      if (h.held === 'panel') this.panel().letGo();
      if (h.held === 'tasi') { this.panel().drop(); this.pulse(h, 0.3, 15); }
      h.held = null; h.near = false;
    },
    /* Panele dokunma: parmak ucu ekranın önünden gelip değince basar, çekilince bırakır. Sürgü ve grafik parmakla
       sürüklenir. Parmak panelin yanındaysa ışın gizlenir. */
    touch(h) {
      const p = this.panel(), q = p.near(h.tip), before = h.gap ?? 1;
      h.gap = q ? q.z : 1;
      if (h.held && !h.down) return false;
      const n = q && q.z > -0.05 && q.z < 0.1 ? p.at(q.x, q.y) : null;
      if (!n || (n.out && !h.down)) { if (h.down) this.release(h); return false; }
      h.hit = { type: 'panel', touch: Math.max(0, q.z), ...n };
      if (h.down) { if (q.z > LIFT) this.release(h); else p.drag(n); }
      else if (before > TOUCH && q.z <= TOUCH && n.item) { root.Ses.wake(); h.down = true; h.held = 'panel'; p.press(n); this.pulse(h, 0.6, 20); }
      return true;
    },

    // Kumandadaki düğmeler ve çubuk (xr-standard düzeni: 4 A/X, 5 B/Y, 2-3. eksenler çubuk)
    buttons(h) {
      const g = h.src.gamepad;
      if (!g || h.src.hand) return;
      const down = k => { const on = !!(g.buttons[k] && g.buttons[k].pressed), edge = on && !h.was[k]; h.was[k] = on; return edge; };
      if (down(4)) { root.Ses.wake(); this.sim.toggle(); this.used(); this.pulse(h, 0.6, 25); }
      if (down(5) && h.held !== 'tasi') { this.panel().toggle(); this.pulse(h, 0.4, 18); }
      const x = g.axes[2] || 0, y = g.axes[3] || 0;
      if (h.held === 'tasi') { h.stick = 3; return; } // taşırken çubuk paneli uzaklaştırır
      if (h.stick !== 3 && Math.abs(x) > 0.65 && Math.abs(x) > Math.abs(y)) { if (!h.stick) { h.stick = 1; this.eye().snap(x > 0 ? -30 : 30); } }
      else if (h.stick !== 3 && y < -0.65) h.stick = 2;
      else if (Math.hypot(x, y) < 0.35) {
        if (h.stick === 2 && h.hit && h.hit.type === 'yer') this.eye().goTo(h.hit.point);
        h.stick = 0;
      }
    },
    used() { this.since = Math.min(this.since, performance.now() - 20000); },

    tick(time, delta) {
      if (!this.scene.is('vr-mode') || !this.world.visible) return;
      const g = this.grab(), saha = this.scene.components.ortam, seconds = Math.min(delta, 100) / 1000;
      root.Oturum.tick(seconds);
      let spot = null, hot = null;
      for (const h of this.sides) {
        const src = h.src, r = src && this.ray(h), seen = !!src && this.points(h, r), aims = seen && h.aim.visible;
        for (const m of Object.values(h.models)) if (m !== h.model) m.group.visible = false;
        if (h.model) {
          h.model.group.visible = seen;
          h.model.dress(saha.planet, saha.env[saha.planet]);
          if (src && src.hand) h.model.update(h.joints.joints || {}); else if (src) h.model.update(src.gamepad);
          h.model.tips.visible = performance.now() - this.since < 32000;
          if (h.model.tips.visible) this.spread(h.model.tips);
        }
        h.beam.visible = h.dot.visible = false;
        if (!seen) { h.hit = null; if (h.held) this.release(h); continue; }
        this.buttons(h);
        const name = q => q && q.type + (q.id || ''), before = name(h.hit);
        const touching = this.touch(h);
        if (touching) { /* h.hit dokunulan yerdir */ }
        else if (h.held === 'tut') { g.move(h.near ? this.sight(h) : r); const k = g.knobs.find(q => q.id === (g.held || {}).id); h.hit = k ? { type: 'tut', id: k.id, near: h.near, point: k.at.clone(), dist: k.at.distanceTo(r.origin) } : null; }
        else if (h.held === 'tasi') { this.panel().carry(this.hold(h, r), seconds); const p = this.panel().hit(r, true); h.hit = p && { type: 'panel', near: this.panel().load && this.panel().load.near, ...p, id: 'tasi' }; }
        else if (h.held === 'panel') {
          const q = h.near && this.panel().near(h.grasp), p = h.near ? q && this.panel().at(q.x, q.y) : this.panel().hit(r, true);
          if (p) { h.hit = { type: 'panel', near: h.near, ...p }; this.panel().drag(p); }
        } else {
          if (g.poke(h.tip, h)) { this.pulse(h, 0.8, 30); this.used(); }
          h.hit = aims || src.hand ? this.find(h, r) : null;
          if (h.hit && !h.hit.near && !aims) h.hit = null; // elin yönü okunamıyorsa yalnızca yanındakiler
        }
        const now = name(h.hit);
        if (now !== before && now && h.hit.type !== 'yer' && !h.held) this.pulse(h, 0.18, 8);
        if (h.hit && h.hit.type === 'tut') hot = h.hit.id;
        if (h.hit && h.hit.type === 'yer' && (src.hand || h.pressed || h.stick === 2 || !spot)) spot = h.hit.point;
        // Işın hedefe kadar uzanır; hedef yoksa kısa ve soluktur. Yakındaki şeye elle dokunulur, ışın gerekmez.
        const close = touching || (h.hit && h.hit.near), L = h.hit ? h.hit.dist : 1.2;
        h.beam.visible = aims && !close;
        h.beam.position.copy(r.origin); h.beam.quaternion.setFromUnitVectors(new AFRAME.THREE.Vector3(0, 0, -1), r.direction);
        h.beam.scale.set(1, 1, L);
        h.beam.material.opacity = h.hit && h.hit.type !== 'yer' ? 0.8 : 0.28;
        if (h.hit && h.hit.type === 'panel' && !h.hit.out && h.held !== 'tasi') {
          h.dot.visible = true; h.dot.position.copy(h.hit.point);
          h.dot.material.color.set(h.hit.item ? '#f2c230' : '#ffffff');
          h.dot.scale.setScalar(touching ? 0.0035 + h.hit.touch * 0.09 : 0.004 * Math.max(1, h.hit.dist));
          h.dot.material.opacity = touching ? Math.max(0.2, 1 - h.hit.touch * 9) : 1;
        }
      }
      g.hover(hot);
      this.panel().point(this.sides.map(h => h.hit && h.hit.type === 'panel' ? h.hit : null));
      this.spot.visible = !!spot;
      if (spot) { this.spot.position.copy(spot); this.spot.position.y += 0.02; this.spot.scale.setScalar(Math.max(1, spot.distanceTo(this.head()) / 5)); }
    }
  });
})(self);
