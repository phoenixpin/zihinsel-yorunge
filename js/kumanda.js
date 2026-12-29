/* kumanda.js: VR'da eller. Quest kumandaları veya çıplak el; ikisi de aynı işi yapar.
     Tetik (elde: baş ve işaret parmağını birleştirme): düğmeye bas, oku veya halkayı tut, yere tutunca oraya git
     A / X: başlat, durdur       B / Y: paneli aç, kapat       Yan tuş: paneli tutup taşı
     Çubuk sağa, sola: 30° dön   Çubuk ileri: gösterilen yere git
   Yer ve bakış değişiklikleri kısa bir kararmayla olur, görüntü kaymaz; bu baş dönmesini önler. */
(function (root) {
  const REACH = 14;                        // yerde gidilebilecek en uzak nokta (m)
  const RAD = Math.PI / 180;

  AFRAME.registerComponent('kumanda', {
    init() {
      const THREE = AFRAME.THREE, scene = this.el.sceneEl, xr = scene.renderer.xr;
      this.scene = scene; this.sim = root.deney;
      this.world = new THREE.Group(); this.world.visible = false;
      scene.object3D.add(this.world);
      const dark = new THREE.MeshStandardMaterial({ color: '#2a3134', roughness: 0.55, transparent: true }), light = new THREE.MeshStandardMaterial({ color: '#e9ece9', roughness: 0.5, transparent: true }); // saydam listede: panelden sonra çizilir
      this.m = { dark, light, skin: new THREE.MeshStandardMaterial({ color: '#cfd6d2', roughness: 0.6, transparent: true, opacity: 0.85 }) };
      this.spot = root.Tutma.spot(); this.world.add(this.spot);
      this.sides = [0, 1].map(i => {
        const h = { i, src: null, aim: xr.getController(i), grip: xr.getControllerGrip(i), joints: xr.getHand(i), hit: null, held: null, was: {}, stick: 0 };
        this.el.object3D.add(h.aim, h.grip, h.joints);
        // Işın ve ucundaki nokta
        h.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0028, 1, 8, 1, true).translate(0, 0.5, 0).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false }));
        h.dot = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true }));
        h.beam.renderOrder = 30; h.dot.renderOrder = 31;
        h.beam.frustumCulled = false;
        this.world.add(h.beam, h.dot);
        h.aim.addEventListener('connected', e => this.connect(h, e.data));
        h.aim.addEventListener('disconnected', () => { this.release(h); h.src = null; });
        h.aim.addEventListener('selectstart', () => this.press(h));
        h.aim.addEventListener('selectend', () => this.release(h));
        h.aim.addEventListener('squeezestart', () => { const p = this.panel(); if (h.hit && h.hit.type === 'panel') { p.grab(h.aim); h.moving = true; } });
        h.aim.addEventListener('squeezeend', () => { if (h.moving) { this.panel().drop(); h.moving = false; } });
        return h;
      });
      scene.addEventListener('enter-vr', () => { this.world.visible = true; this.since = performance.now(); });
      scene.addEventListener('exit-vr', () => { this.sides.forEach(h => this.release(h)); this.world.visible = false; });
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

    connect(h, src) {
      h.src = src; h.was = {};
      if (src.hand) { if (!h.fingers) this.makeHand(h); } else if (!h.body && src.targetRayMode === 'tracked-pointer') this.makeBody(h, src.handedness);
    },

    /* Kumanda: gerçek ürünün kopyası değil, aynı yerlerinde aynı düğmeler olan sade bir model.
       Tutuş uzayında sap −z yönünde ileri uzanır. İlk yarım dakikada tuşların adı yanlarında yazar. */
    makeBody(h, side) {
      const THREE = AFRAME.THREE, g = h.body = new THREE.Group(), { dark, light } = this.m, s = side === 'left' ? -1 : 1;
      const add = (geo, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; m.renderOrder = 25; g.add(m); return m; };
      add(new THREE.CapsuleGeometry(0.0165, 0.075, 6, 16), light, 0, -0.004, 0.022, Math.PI / 2 - 0.12);
      const head = add(new THREE.SphereGeometry(0.03, 28, 18), light, 0, 0.004, -0.036); head.scale.set(0.95, 0.62, 1.15);
      const face = add(new THREE.CylinderGeometry(0.0235, 0.025, 0.006, 32), dark, 0, 0.0195, -0.036, 0.12);
      face.scale.set(1, 1, 1.12);
      add(new THREE.CylinderGeometry(0.0035, 0.0045, 0.008, 12), dark, -0.0075 * s, 0.026, -0.045);
      add(new THREE.CylinderGeometry(0.0085, 0.0075, 0.0035, 24), dark, -0.0075 * s, 0.031, -0.045);
      add(new THREE.CylinderGeometry(0.0046, 0.0046, 0.005, 16), light, 0.0095 * s, 0.0235, -0.026);
      add(new THREE.CylinderGeometry(0.0046, 0.0046, 0.005, 16), light, 0.0125 * s, 0.0235, -0.04);
      const trigger = add(new THREE.BoxGeometry(0.014, 0.02, 0.012), dark, 0, -0.012, -0.062, 0.5);
      h.trigger = trigger;
      add(new THREE.BoxGeometry(0.008, 0.016, 0.028), dark, -0.0165 * s, -0.006, 0.006);
      h.tips = new THREE.Group();
      const tip = (text, x, y, z, align) => { const t = root.Yazi.makeLabel(0.0125); t.write(text, align); t.position.set(x, y, z); t.renderOrder = 32; h.tips.add(t); };
      const out = s > 0 ? 'left' : 'right';
      tip(s > 0 ? 'B: panel' : 'Y: panel', 0.026 * s, 0.03, -0.052, out);
      tip(s > 0 ? 'A: başlat' : 'X: başlat', 0.026 * s, 0.028, -0.024, out);
      tip('Çubuk: dön, ilerle', -0.026 * s, 0.05, -0.04, s > 0 ? 'right' : 'left');
      tip('Tetik: tut, seç', -0.026 * s, -0.02, -0.07, s > 0 ? 'right' : 'left');
      g.add(h.tips);
      h.grip.add(g);
    },
    // Çıplak el: eklemler ve aralarındaki kemikler
    makeHand(h) {
      const THREE = AFRAME.THREE, N = 25;
      const inst = (geo, n) => { const m = new THREE.InstancedMesh(geo, this.m.skin, n); m.frustumCulled = false; m.renderOrder = 25; h.joints.add(m); return m; };
      h.fingers = { ball: inst(new THREE.SphereGeometry(1, 14, 10), N), bone: inst(new THREE.CylinderGeometry(1, 1, 1, 10), 24) };
      const F = ['thumb', 'index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
      h.names = ['wrist']; h.links = [];
      F.forEach((f, k) => (k ? ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'] : ['metacarpal', 'phalanx-proximal', 'phalanx-distal', 'tip'])
        .forEach((p, q) => { h.links.push([q ? h.names.length - 1 : 0, h.names.length]); h.names.push(f + '-' + p); }));
    },
    drawHand(h) {
      const THREE = AFRAME.THREE, J = h.joints.joints || {}, m = this.M || (this.M = { a: new THREE.Matrix4(), p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) });
      const P = h.names.map(n => { const j = J[n]; return j && j.visible ? { p: new THREE.Vector3().setFromMatrixPosition(j.matrix), r: j.jointRadius || 0.008 } : null; });
      const ok = h.fingers.ball.visible = h.fingers.bone.visible = P.every(Boolean);
      if (!ok) return;
      P.forEach((j, k) => h.fingers.ball.setMatrixAt(k, m.a.compose(j.p, m.q.identity(), m.s.setScalar(j.r))));
      h.links.forEach(([a, b], k) => {
        const d = m.p.copy(P[b].p).sub(P[a].p), L = d.length() || 1e-4, r = Math.min(P[a].r, P[b].r) * 0.92;
        m.q.setFromUnitVectors(m.up, d.clone().divideScalar(L));
        h.fingers.bone.setMatrixAt(k, m.a.compose(P[a].p.clone().addScaledVector(d, 0.5), m.q, m.s.set(r, L, r)));
      });
      h.fingers.ball.instanceMatrix.needsUpdate = h.fingers.bone.instanceMatrix.needsUpdate = true;
    },
    ray(h) {
      const THREE = AFRAME.THREE;
      h.aim.updateWorldMatrix(true, false);
      return { origin: new THREE.Vector3().setFromMatrixPosition(h.aim.matrixWorld), direction: new THREE.Vector3(0, 0, -1).transformDirection(h.aim.matrixWorld) };
    },
    // Işının gösterdiği şey: önce panel, sonra tutulacak yerler, sonra yer
    find(h, r) {
      const p = this.panel().hit(r);
      if (p) return { type: 'panel', ...p };
      const g = this.grab(), id = g.pick(r, 2.6 * RAD);
      if (id) { const k = g.knobs.find(q => q.id === id); return { type: 'tut', id, point: k.at.clone(), dist: k.at.distanceTo(r.origin) }; }
      const v = this.scene.components['atis-sahnesi'], spot = v.groundAt(r, REACH);
      return spot && { type: 'yer', point: spot, dist: spot.distanceTo(r.origin) };
    },

    press(h) {
      root.Ses.wake();
      const r = this.ray(h), hit = h.hit = this.find(h, r);
      h.pressed = true;
      if (!hit) return;
      this.pulse(h, 0.5, 18);
      if (hit.type === 'panel') { h.held = 'panel'; this.panel().press(hit); }
      else if (hit.type === 'tut') { if (this.grab().held) return; h.held = 'tut'; this.grab().start(hit.id, r); }
      else this.eye().goTo(hit.point);
    },
    release(h) {
      h.pressed = false;
      if (h.held === 'tut') { this.grab().end(); this.pulse(h, 0.35, 15); }
      if (h.held === 'panel') this.panel().letGo();
      h.held = null;
    },

    // Kumandadaki düğmeler ve çubuk (xr-standard düzeni: 4 A/X, 5 B/Y, 2-3. eksenler çubuk)
    buttons(h) {
      const g = h.src.gamepad;
      if (!g || h.src.hand) return;
      const down = k => { const on = !!(g.buttons[k] && g.buttons[k].pressed), edge = on && !h.was[k]; h.was[k] = on; return edge; };
      if (down(4)) { root.Ses.wake(); this.sim.toggle(); this.used(); this.pulse(h, 0.6, 25); }
      if (down(5)) { this.panel().toggle(); this.pulse(h, 0.4, 18); }
      const x = g.axes[2] || 0, y = g.axes[3] || 0;
      if (Math.abs(x) > 0.65 && Math.abs(x) > Math.abs(y)) { if (!h.stick) { h.stick = 1; this.eye().snap(x > 0 ? -30 : 30); } }
      else if (y < -0.65) h.stick = 2;
      else if (Math.hypot(x, y) < 0.35) {
        if (h.stick === 2 && h.hit && h.hit.type === 'yer') this.eye().goTo(h.hit.point);
        h.stick = 0;
      }
      if (h.trigger) h.trigger.rotation.x = 0.5 - 0.35 * (g.buttons[0] ? g.buttons[0].value : 0);
    },
    used() { this.since = Math.min(this.since, performance.now() - 20000); },

    tick() {
      if (!this.scene.is('vr-mode') || !this.world.visible) return;
      const g = this.grab(), eye = this.scene.components['atis-sahnesi'].eye;
      let spot = null, hot = null;
      for (const h of this.sides) {
        const on = !!h.src && h.aim.visible;
        if (h.body) h.body.visible = on && !h.src.hand;
        if (h.fingers) { if (on && h.src.hand) this.drawHand(h); else h.fingers.ball.visible = h.fingers.bone.visible = false; }
        h.beam.visible = h.dot.visible = false;
        if (!on) { h.hit = null; continue; }
        if (h.tips) h.tips.visible = performance.now() - this.since < 32000;
        this.buttons(h);
        const r = this.ray(h), before = h.hit && h.hit.type + (h.hit.id || '');
        if (h.held === 'tut') { g.move(r); const k = g.knobs.find(q => q.id === g.held.id); h.hit = { type: 'tut', id: k.id, point: k.at.clone(), dist: k.at.distanceTo(r.origin) }; }
        else if (h.held === 'panel') { const p = this.panel().hit(r, true); if (p) { h.hit = { type: 'panel', ...p }; this.panel().drag(p); } }
        else h.hit = h.moving ? null : this.find(h, r);
        const now = h.hit && h.hit.type + (h.hit.id || '');
        if (now !== before && now && h.hit.type !== 'yer' && !h.held) this.pulse(h, 0.18, 8);
        if (h.hit && h.hit.type === 'tut') hot = h.hit.id;
        if (h.hit && h.hit.type === 'yer' && (h.src.hand || h.pressed || h.stick === 2 || !spot)) spot = h.hit.point;
        // Işın hedefe kadar uzanır; hedef yoksa kısa ve soluktur.
        const L = h.hit ? h.hit.dist : 1.2;
        h.beam.visible = true;
        h.beam.position.copy(r.origin); h.beam.quaternion.setFromUnitVectors(new AFRAME.THREE.Vector3(0, 0, -1), r.direction);
        h.beam.scale.set(1, 1, L);
        h.beam.material.opacity = h.hit && h.hit.type !== 'yer' ? 0.8 : 0.28;
        if (h.hit && h.hit.type === 'panel') { h.dot.visible = true; h.dot.position.copy(h.hit.point); h.dot.scale.setScalar(0.0045 * Math.max(1, h.hit.dist)); }
      }
      g.hover(hot);
      this.panel().point(this.sides.map(h => h.hit && h.hit.type === 'panel' ? h.hit : null));
      this.spot.visible = !!spot;
      if (spot) { this.spot.position.copy(spot); this.spot.position.y += 0.02; this.spot.scale.setScalar(Math.max(1, spot.distanceTo(eye) / 5)); }
    }
  });
})(self);
