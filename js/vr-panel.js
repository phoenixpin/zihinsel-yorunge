/* vr-panel.js: VR'da kullanılan 3B kontrol paneli. Kontrolcünün ışını bir düğmeye
   tutulur, tetik çekilir. Bilgisayarda görmek için adrese ?panel=1 eklenir. */
(function (root) {
  const NAMES = { dunya: 'Dünya', mars: 'Mars', ay: 'Ay' };
  const next = (list, x) => list[(list.indexOf(x) + 1) % list.length];

  /* Işını kontrolcünün gerçek işaret yönüne çevirir. A-Frame kontrolcüyü tutuş
     (grip) konumuna yerleştirir; Quest'te tutuş ekseni işaret yönünden epey sapar. */
  AFRAME.registerComponent('isaret-yonu', {
    tick() {
      const tracked = this.el.components['tracked-controls'], frame = this.el.sceneEl.frame;
      const source = tracked && tracked.controller;
      if (!source || !frame || !source.gripSpace || !this.el.components.raycaster) return;
      if (source === this.source) return;
      const pose = frame.getPose(source.targetRaySpace, source.gripSpace);
      if (!pose) return;
      this.source = source;
      const THREE = AFRAME.THREE, m = new THREE.Matrix4().fromArray(pose.transform.matrix);
      const origin = new THREE.Vector3().setFromMatrixPosition(m);
      const direction = new THREE.Vector3(0, 0, -1).transformDirection(m);
      this.el.setAttribute('raycaster', { origin, direction });
      const body = this.el.querySelector('.kumanda').object3D;
      body.position.copy(origin);
      body.quaternion.setFromRotationMatrix(m);
    }
  });

  AFRAME.registerComponent('vr-panel', {
    init() {
      const sim = root.deney, Y = root.Yazi;
      this.items = [];
      const view = () => this.el.sceneEl.components['atis-sahnesi'].show;
      // Atışa göre değişen değişkenler: ad, birim, adım, en küçük ve en büyük değer
      const STEPS = {
        v0: ['v₀', ' m/s', 1, 5, 30], angle: ['θ', '°', 5, 5, 90],
        h: ['h', ' m', 1, sim.params.tur === 'serbest' || sim.params.tur === 'yatay' ? 1 : 0, 20]
      };
      const steppers = { serbest: ['h'], dusey: ['v0', 'h'], yatay: ['v0', 'h'], egik: ['v0', 'angle', 'h'] }[sim.params.tur];
      const buttons = [
        [() => NAMES[sim.params.gravity], () => sim.set('gravity', next(['dunya', 'mars', 'ay'], sim.params.gravity))],
        [() => 'Hız ×' + Y.sayi(sim.params.rate, sim.params.rate === 1 ? 0 : sim.params.rate === 0.5 ? 1 : 2),
          () => sim.set('rate', next([1, 0.5, 0.25], sim.params.rate))],
        [() => sim.params.compare ? 'Tek cisim' : 'İki cisim', () => sim.set('compare', !sim.params.compare)],
        [() => view().velocity ? 'Okları gizle' : 'Okları göster', () => {
          const on = !view().velocity;
          view().velocity = view().components = view().acceleration = on;
          sim.emit('view');
        }]
      ];
      // Panel sahneden önce kurulur; sahne bileşenine ancak düğme çizilirken bakılabilir.
      const real = this.el.sceneEl.hasAttribute('ortam'), scene = () => this.el.sceneEl.components['atis-sahnesi'];
      if (real) buttons.push([() => scene().near ? 'Yandan bak' : 'Yakından bak', () => scene().setView(scene().near ? 'yan' : 'yakin')]);
      if (sim.topTime(0) > 0) buttons.push([() => sim.params.stopTop ? 'Tepede dur ✓' : 'Tepede dur',
        () => sim.set('stopTop', !sim.params.stopTop)]);

      const rows = steppers.length + Math.ceil((buttons.length - steppers.length) / 3);
      const height = 0.34 + 0.16 * rows + (real ? 0.09 : 0);
      // Satır eklenince panel yukarı doğru da büyür, kucağa inmez.
      this.el.object3D.position.y += 0.06 * (rows - 2);
      this.back = this.plane(1.18, height, 0, 0.33 - height / 2, -0.01, () => ({ bg: '#ffffff' }));
      this.plane(1.1, 0.13, 0, 0.245, 0, () => {
        const s = sim.now;
        return { bg: '#ffffff', size: 0.62,
          text: 't = ' + Y.sayi(Math.min(sim.t, sim.duration(0)), 2) + ' s' + (sim.planar ? '     x = ' + Y.sayi(s.x, 2) + ' m' : '') +
            '     y = ' + Y.sayi(Math.max(0, s.y), 2) + ' m     v = ' + Y.sayi(s.speed, 1) + ' m/s' };
      });
      this.button(0.54, -0.28, 0.1, () => ({ calisiyor: 'Durdur', durakladi: 'Devam et', bitti: 'Tekrar başlat' })[sim.state] || 'Başlat',
        () => sim.toggle(), true);
      this.button(0.54, 0.28, 0.1, () => 'Sıfırla', () => sim.reset());
      steppers.forEach((key, row) => {
        const [name, unit, step, min, max] = STEPS[key], y = -0.06 - 0.16 * row;
        this.button(0.16, -0.47, y, () => '−', () => sim.set(key, Math.max(min, sim.params[key] - step)));
        this.plane(0.34, 0.13, -0.2, y, 0, () => ({ bg: '#ffffff', text: name + ' = ' + Y.sayi(sim.params[key], 0) + unit }));
        this.button(0.16, 0.07, y, () => '+', () => sim.set(key, Math.min(max, sim.params[key] + step)));
        this.button(0.36, 0.37, y, ...buttons[row]);
      });
      buttons.slice(steppers.length).forEach((b, i) => this.button(0.36, -0.37 + 0.37 * (i % 3),
        -0.06 - 0.16 * (steppers.length + Math.floor(i / 3)), ...b));
      if (real) this.plane(1.1, 0.08, 0, 0.385 - height, 0, () => ({ bg: '#ffffff', size: 0.62, text: scene().scaleNote() }));
      this.forced = new URLSearchParams(location.search).has('panel');
    },

    plane(w, h, x, y, z, content) {
      const THREE = AFRAME.THREE, el = document.createElement('a-entity');
      const canvas = document.createElement('canvas');
      canvas.height = 128; canvas.width = Math.round(128 * w / h);
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      el.setObject3D('mesh', new THREE.Mesh(new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ map, transparent: true })));
      el.getObject3D('mesh').renderOrder = 20 + this.items.length; // okların ve yazıların önünde
      el.object3D.position.set(x, y, z);
      this.el.appendChild(el);
      const item = { el, canvas, map, content, hover: false, last: null };
      this.items.push(item);
      return item;
    },

    button(w, x, y, text, action, primary) {
      const item = this.plane(w, 0.13, x, y, 0.004, () => ({
        text: text(), bg: primary ? '#1b64be' : '#e6ebe7', ink: primary ? '#ffffff' : '#191919', button: true }));
      item.el.classList.add('vr-dugme');
      item.el.addEventListener('click', () => { if (this.el.object3D.visible) action(); });
      item.el.addEventListener('mouseenter', () => { item.hover = true; });
      item.el.addEventListener('mouseleave', () => { item.hover = false; });
    },

    paint(item) {
      const s = item.content(), key = JSON.stringify(s) + item.hover;
      if (key === item.last) return;
      item.last = key;
      const c = item.canvas.getContext('2d'), W = item.canvas.width, H = item.canvas.height;
      c.clearRect(0, 0, W, H);
      c.fillStyle = s.bg;
      c.beginPath(); c.roundRect(2, 2, W - 4, H - 4, s.button ? 22 : 10); c.fill();
      if (item.hover) { c.lineWidth = 10; c.strokeStyle = '#f47230'; c.beginPath(); c.roundRect(7, 7, W - 14, H - 14, 18); c.stroke(); }
      if (s.text) {
        c.fillStyle = s.ink || '#191919';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        let px = 128 * (s.size || 0.46);
        do { c.font = '600 ' + px + 'px ' + root.Yazi.FONT; px -= 2; } while (c.measureText(s.text).width > W - 24 && px > 12);
        c.fillText(s.text, W / 2, H / 2 + 4);
      }
      item.map.needsUpdate = true;
    },

    tick() {
      const vr = this.el.sceneEl.is('vr-mode'), on = vr || this.forced, o = this.el.object3D;
      if (!this.home) this.home = { y: o.position.y, z: o.position.z, tilt: o.rotation.x };
      // Fırlatıcının yanındayken panel sağa alınır, düzeneğin önünü kapatmaz.
      const view = this.el.sceneEl.components['atis-sahnesi'], turn = vr && view && view.near ? -0.95 : 0;
      // ?panel=1: bilgisayarda kamera panelin altında kaldığı için panel tam karşıya alınır.
      if (vr) o.position.set(this.home.z * Math.sin(turn), this.home.y, this.home.z * Math.cos(turn));
      else o.position.set(0, 0, -2);
      o.rotation.order = 'YXZ';
      o.rotation.set(vr ? this.home.tilt : 0, turn, 0);
      this.el.object3D.visible = on;
      if (on) this.items.forEach(i => this.paint(i));
    }
  });
})(self);
