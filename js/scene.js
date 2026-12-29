/* scene.js: 3B laboratuvar. 1 sahne birimi = 1 metre; hareket gerçek süresindedir. */
(function (root) {
  const COLORS = { c1: '#257de0', c2: '#f47230', v: '#6a4ce2', vx: '#0b7f74', vy: '#b8327c', a: '#191919' };
  const INKS = ['#1b5fae', '#b04a12'];  // cisim renklerinin yazıda okunan koyuları
  const V_SCALE = 0.17, A_SCALE = 0.22; // m/s ve m/s² başına ok boyu (m)
  const V_SCALE_PLANAR = 0.14;         // yatay ve eğik atışta hız oku
  const VR_DISTANCE = 13;              // VR'da gözlem noktasının en küçük uzaklığı (m)
  const RULER_X = -6;
  // Fırlatıcının yanındaki gözlem noktası: yer, göz yüksekliği (m), bakış yönü ve görüş açısı
  const NEAR = { x: -3.4, z: 3.2, eye: 1.65, yaw: -67 * Math.PI / 180, fov: 60 };
  const NEAR_SCALE = 0.062;            // yakından bakarken uzaklığın her metresi için ölçek

  // Ortamı henüz olmayan sayfalarda: aynı yoğunlukta, büyütülmüş küreler.
  const radius = m => 0.28 * Math.cbrt(m);

  /* Görünecek alan ve ölçek. scale: yazı, ok ve cisim boylarının çarpanı; bakış
     uzaklığıyla orantılıdır, böylece 3 metrelik ve 300 metrelik atışlar aynı okunur. */
  function frame(sim, aspect, vr) {
    const H = sim.maxHeight, X = sim.maxRange;
    const distance = Math.max(VR_DISTANCE, 0.65 * H, 0.65 * X);
    let S = Math.max(0.42, (H + 4) / 24);
    if (sim.planar) S = Math.max(S, X / Math.max(8, 27 * aspect - 8));
    if (vr) S = 0.85 * distance / VR_DISTANCE;
    // En sağdaki hız oku da görüntüye sığmalı.
    const fastest = Math.max(...sim.bodies.map(i => sim.at(0, i).vx));
    const wide = 9 * Math.max(S, 0.55);
    const left = sim.planar ? -(sim.params.tur === 'yatay' ? 7.6 : 6) * S : -wide;
    const right = sim.planar ? Math.max(8 * S, X + (2.4 + fastest * V_SCALE_PLANAR) * S) : wide;
    return { S, left, right, top: H + 2.6 * S, bottom: -5 * S, distance };
  }

  AFRAME.registerComponent('atis-sahnesi', {
    init() {
      const THREE = AFRAME.THREE;
      this.sim = root.deney;
      this.real = this.el.components.ortam || null; // gerçekçi saha (varsa)
      this.near = false;                            // gözlemci fırlatıcının yanında mı?
      this.eye = new THREE.Vector3(0, 2, 30);       // gözün yeri; gozlem-noktasi yazar
      this.show = { trace: true, velocity: true, components: true, acceleration: true };
      this.world = new THREE.Group();
      this.ruler = new THREE.Group();
      this.arcs = new THREE.Group();
      this.world.add(this.ruler, this.arcs);
      this.el.object3D.add(this.world);

      this.balls = [0, 1].map(i => {
        const color = COLORS['c' + (i + 1)];
        const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32),
          new THREE.MeshStandardMaterial({ color, roughness: 0.45 }));
        if (this.real) { // top, kendi oklarının önünde çizilir
          ball.material.transparent = true; ball.renderOrder = 9;
          ball.material.roughness = 0.35; ball.material.metalness = 0.25;
          this.real.shiny.push(ball.material);
        }
        const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 40),
          new THREE.MeshBasicMaterial({ color: '#23301f', transparent: true, depthWrite: false }));
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.y = 0.012;
        const arrow = c => root.Vektor.makeArrow(COLORS[c]), label = c => root.Yazi.makeLabel(0.8, COLORS[c]);
        const b = { i, ball, shadow, vx: arrow('vx'), vy: arrow('vy'), v: arrow('v'), a: arrow('a'),
          vText: label('v'), vxText: label('vx'), vyText: label('vy'), aText: label('a'), name: root.Yazi.makeLabel(0.8) };
        const { i: _, ...objects } = b;
        this.world.add(...Object.values(objects));
        b.path = new root.Yorunge(this.world, color, INKS[i]);
        return b;
      });

      this.sim.onChange(what => { if (what !== 'tick') this.layout(); });
      this.el.addEventListener('enter-vr', () => this.layout());
      this.el.addEventListener('exit-vr', () => this.layout());
      this.layout();
    },

    aspect() {
      const c = this.el.canvas;
      return c && c.clientHeight ? c.clientWidth / c.clientHeight : 1;
    },

    setNear(near) {
      if (!this.real || near === this.near) return;
      this.near = near;
      this.layout();
      this.sim.emit('view');
    },
    // Ölçeklerin hesaplandığı göz yeri; yakın noktada sabittir, baş hareketiyle yazılar oynamaz.
    observer() { return this.near ? { x: NEAR.x, y: this.sim.params.h + NEAR.eye, z: NEAR.z } : this.eye; },
    /* (x, y) noktasındaki yazı, ok ve çizgi ölçeği. Yandan bakışta her yerde aynıdır;
       yakından bakışta uzaklıkla büyür, böylece ekranda aynı boyda görünür. */
    scaleAt(x, y) {
      if (!this.near) return this.scale;
      const e = this.observer();
      return Math.max(0.12, NEAR_SCALE * Math.hypot(x - e.x, y - e.y, e.z));
    },
    /* Topun çizilen yarıçapı. Yakından gerçek boyundadır; uzakta görünmez olacağı için
       en az belli bir açıda görünecek kadar büyütülür. Büyütme her kütlede aynı orandadır. */
    magnify(x, y) {
      const e = this.observer(), d = Math.hypot(x - e.x, y - e.y, e.z), vr = this.el.is('vr-mode');
      const cam = this.el.camera, c = this.el.canvas;
      const pixel = vr || !cam || !c.clientHeight ? 0.0012 : 2 * Math.tan(cam.fov * Math.PI / 360) / c.clientHeight;
      const size = this.near ? 3 : vr ? 7 : Math.max(4.5, Math.min(7, c.clientHeight * 0.0085)); // en az yarıçap (piksel)
      return Math.max(1, d * pixel * size / root.Fizik.ironRadius(1));
    },
    // Topun gerçek boyu ve o an kaç kat büyük çizildiği
    scaleNote() {
      const b = this.balls[0], { sayi } = root.Yazi;
      if (!this.real || !b.k) return '';
      const size = 'çapı ' + sayi(root.Fizik.ironRadius(b.mass) * 200, 0) + ' cm';
      return b.k < 1.05 ? `Demir top gerçek boyunda (${size})`
        : `Demir top ${sayi(b.k, b.k < 9.95 ? 1 : 0)} kat büyük çiziliyor (gerçek ${size})`;
    },

    // Değişkenler veya pencere değişince cetveli, topları ve yörüngeleri yeniden yerleştir.
    layout() {
      const vr = this.el.is('vr-mode'), { rate, stopTop, ...rest } = this.sim.params;
      this.lastAspect = this.aspect();
      this.frame = frame(this.sim, this.lastAspect, vr);
      this.scale = this.frame.S;
      if (this.real) this.arrange();
      const key = JSON.stringify([rest, this.scale, this.near]);
      if (key !== this.key) {
        this.key = key;
        this.buildRulers();
        this.buildArcs();
        this.balls.forEach(b => this.buildBall(b));
      }
      const ground = document.getElementById('zemin');
      if (ground) {
        const k = Math.max(1, this.scale, (this.frame.right - this.frame.left) / 40);
        ground.object3D.scale.set(k, k, 1);
        ground.object3D.position.x = this.center();
        // Zemin önce çizilir ve derinlik yazmaz; uzaktan bakınca gölgelerle titreşmez.
        const mesh = ground.getObject3D('mesh');
        if (mesh) mesh.renderOrder = -1;
      }
      this.draw();
    },
    center() { return (this.frame.left + this.frame.right) / 2; },

    // Uzaklık çizgilerinin aralığı ve boyu
    groundScale() {
      const { niceStep } = root.Yazi, S = this.scale, X = Math.max(this.sim.maxRange, 2 * S);
      const step = niceStep(Math.max(X / 5, 2.8 * S), 1), part = step / 5;
      return { step, part, length: Math.ceil(X / part - 1e-9) * part };
    },
    arrange() {
      const { sim } = this, { step, part, length } = this.groundScale();
      const i = sim.bodies, r = k => root.Fizik.ironRadius(sim.launch(k).m);
      this.real.arrange({ h: sim.params.h, launches: i.map(k => sim.launch(k).angle), radii: i.map(r), length, major: step, minor: part,
        line: Math.max(0.05, 0.02 * this.scale), span: this.frame.right - this.frame.left });
      this.real.poleLabel.visible = this.near;
    },

    buildRulers() {
      if (this.real) { this.buildRealRulers(); return; }
      const THREE = AFRAME.THREE, S = this.scale, { sim } = this, { h, tur } = sim.params;
      const { sayi, makeLabel, niceStep, decimals } = root.Yazi, H = sim.maxHeight;
      root.Cizim.clear(this.ruler);
      const box = (w, hh, x, y, color) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, 0.05 * S),
          new THREE.MeshBasicMaterial({ color }));
        m.position.set(x, y, 0);
        this.ruler.add(m);
      };
      const text = (str, x, y, centered) => {
        const t = makeLabel(0.85 * S, '#33403a');
        t.write(str, centered);
        t.position.set(x, y, 0);
        this.ruler.add(t);
      };

      // Yükseklik cetveli
      const x = sim.planar ? (tur === 'yatay' ? -5 : -3.4) * S : RULER_X * Math.max(S, 0.55);
      const big = H > 20 ? niceStep(H, 5) : H > 10 ? 5 : H > 4 ? 2 : 1;
      const small = H > 20 ? big / 5 : 1;
      const count = Math.max(1, Math.ceil(H / small - 1e-9)), height = count * small;
      const odd = Math.abs(h / big - Math.round(h / big)) > 1e-9; // h, ana çizgilerden birinde değil
      box(0.08 * S, height, x, height / 2, '#4d5a52');
      for (let k = 0; k <= count; k++) {
        const y = k * small, main = k % Math.round(big / small) === 0;
        box((main ? 0.7 : 0.35) * S, 0.05 * S, x - (main ? 0.35 : 0.175) * S, y, '#4d5a52');
        if (main && !(odd && Math.abs(h - y) < big * 0.6 && Math.abs(h - y) < 1.2 * S)) text(sayi(y, decimals(big)) + ' m', x - 2.6 * S, y);
      }
      // Bırakılma veya atılma yüksekliği
      if (h > 0) {
        root.Cizim.dashes(this.ruler, x, h, sim.planar ? 1.5 * S : 4.6 * Math.max(S, 0.55), h, S, '#7d8a82');
        if (odd) text(sayi(h, 0) + ' m', x - 2.6 * S, h);
      }

      // Yatay uzaklık cetveli
      if (!sim.planar) return;
      const X = Math.max(sim.maxRange, 2 * S), step = niceStep(Math.max(X / 5, 2.8 * S), 1), part = step / 5;
      const n = Math.ceil(X / part - 1e-9), length = n * part;
      box(length, 0.08 * S, length / 2, 0, '#4d5a52');
      for (let k = 0; k <= n; k++) {
        const main = k % 5 === 0, len = (main ? 0.6 : 0.3) * S;
        box(0.05 * S, len, k * part, -len / 2, '#4d5a52');
        if (main) text(sayi(k * part, decimals(step)) + (k ? ' m' : ''), k * part, -1.15 * S, true);
      }
    },

    /* Sahada yatay cetvel zemindeki boyalı çizgilerdir, burada yalnızca sayıları yazılır.
       Yükseklik, kırmızı beyaz kuşaklı ölçü direğinden okunur (yandan bakarken). */
    buildRealRulers() {
      const THREE = AFRAME.THREE, S = this.scale, { sim } = this, H = sim.maxHeight;
      const { sayi, makeLabel, niceStep, decimals } = root.Yazi, { step, length } = this.groundScale();
      root.Cizim.clear(this.ruler);
      const text = (str, x, y, z, k, centered) => {
        const t = makeLabel(0.85 * k, '#1f2a24');
        t.write(str, centered);
        t.position.set(x, y, z);
        t.material.depthTest = !this.near; // kulenin döşemesi arkasındaki yazıyı gizlesin
        this.ruler.add(t);
      };
      const { LANE } = root.Ortam;
      let last = Infinity; // yakından bakışta uzaktaki yazılar sıkışır; birbirine değecek olan atlanır
      for (let n = Math.floor(length / step + 1e-9); n >= (this.near ? 1 : 0); n--) {
        const x = n * step, bearing = Math.atan2(LANE + NEAR.z, x - NEAR.x);
        if (this.near && last !== Infinity && bearing - last < 0.13) continue;
        last = bearing;
        const k = this.near ? NEAR_SCALE * Math.hypot(x - NEAR.x, LANE + NEAR.z, sim.params.h) : S;
        text(sayi(x, decimals(step)) + (x ? ' m' : ''), x, this.near ? 0.5 * k : -0.1 * S, this.near ? -LANE : LANE, k, true);
      }
      if (this.near) return;

      const x = this.mastX(), big = H > 20 ? niceStep(H, 5) : H > 10 ? 5 : H > 4 ? 2 : 1;
      const small = H > 20 ? big / 5 : 1, count = Math.max(1, Math.ceil(H / small - 1e-9)), w = Math.max(0.05, 0.13 * S);
      for (let k = 0; k < count; k++) {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, small, 12),
          new THREE.MeshLambertMaterial({ color: k % 2 ? '#f4f4ef' : '#cc2a20' }));
        m.position.set(x, (k + 0.5) * small, 0);
        this.ruler.add(m);
      }
      for (let y = 0; y <= count * small + 1e-9; y += big) text(sayi(y, decimals(big)) + ' m', x - 2.9 * S, y, 0, S);
    },
    // Ölçü direği kulenin solunda kalır.
    mastX() { return Math.min(-3.4 * this.scale, this.sim.params.h > 0 ? root.Ortam.DECK.x0 - 0.5 * this.scale : -1.6); },

    // Eğik atışta atış açısını gösteren yaylar (deney başlamadan önce)
    buildArcs() {
      const THREE = AFRAME.THREE, { sim } = this, S = this.scaleAt(0, sim.params.h);
      root.Cizim.clear(this.arcs);
      if (sim.params.tur !== 'egik') return;
      sim.bodies.forEach(i => {
        const { angle, h } = sim.launch(i), rad = angle * Math.PI / 180, R = (i ? 3.9 : 1.7) * S;
        const y = h + (this.real ? root.Fizik.ironRadius(sim.params.m1) * this.magnify(0, h) : radius(sim.params.m1) * Math.max(S, 0.45));
        const mat = () => new THREE.MeshBasicMaterial({ color: COLORS['c' + (i + 1)], depthTest: false, transparent: true });
        const arc = new THREE.Mesh(new THREE.RingGeometry(R - 0.04 * S, R + 0.04 * S, 48, 1, 0, rad), mat());
        const base = new THREE.Mesh(new THREE.PlaneGeometry(R + 0.6 * S, 0.05 * S), mat());
        arc.position.set(0, y, 0); base.position.set((R + 0.6 * S) / 2, y, 0);
        arc.renderOrder = base.renderOrder = 7;
        this.arcs.add(arc, base);
        const t = root.Yazi.makeLabel(0.8 * S, INKS[i]);
        t.write('θ = ' + angle + '°');
        t.position.set(Math.cos(rad / 2) * R + 0.3 * S, y + Math.sin(rad / 2) * R + (this.real ? 0.3 * S : 0), 0);
        this.arcs.add(t);
      });
    },

    buildBall(b) {
      const S = this.scale, { sim } = this, { compare, tur, m1, m2 } = sim.params, { sayi } = root.Yazi;
      const start = sim.launch(b.i);
      b.on = b.i === 0 || compare;
      b.mass = start.m;
      b.r = this.real ? root.Fizik.ironRadius(b.mass) * this.magnify(0, start.h) : radius(b.mass) * Math.max(S, 0.45);
      const w = Math.max(S, 0.55);
      if (sim.planar) b.x0 = b.i && tur === 'yatay' ? -2.2 * S : 0;
      else b.x0 = compare ? (b.i ? 3.4 : -1.4) * w : 0;
      b.ball.scale.setScalar(b.r);
      b.ball.position.z = b.i && tur === 'egik' ? -0.2 * b.r : 0;
      let name = sayi(start.m, 0) + ' kg';
      if (compare && tur !== 'serbest') {
        const tag = { dusey: start.v0 + ' m/s', yatay: b.i ? 'Bırakılan' : 'Atılan', egik: start.angle + '°' }[tur];
        name = m1 === m2 ? tag : tag + ', ' + name;
      }
      b.name.write(name, sim.planar);
      b.path.build(sim, b.i, b.x0, b.r, (x, y) => this.scaleAt(x, y), this.real && !this.near ? root.Ortam.LANE : 0);
    },

    // Yükseklik topun alt noktasına göredir; böylece y = 0 yere değme anıdır.
    draw() {
      const { sim, show } = this, { sayi } = root.Yazi, moving = sim.state !== 'hazir';
      this.arcs.visible = !moving;
      this.balls.forEach(b => {
        const on = b.on, now = sim.at(sim.t, b.i);
        const y = Math.max(0, now.y), x = b.x0 + (sim.planar ? now.x : 0), S = this.scaleAt(x, y);
        if (this.real) {
          b.k = this.magnify(x, y);
          b.r = root.Fizik.ironRadius(b.mass) * b.k;
          b.ball.scale.setScalar(b.r);
          this.real.ballShadow(b.i, x, y, b.r, on);
        }
        if (b.S !== S) {
          b.S = S;
          [b.name, b.vText, b.vxText, b.vyText, b.aText].forEach(t => t.scale.set(0.8 * S * 512 / 96, 0.8 * S, 1));
        }
        const cy = y + b.r;
        b.ball.visible = b.name.visible = on;
        b.shadow.visible = on && !this.real;
        b.ball.position.x = b.shadow.position.x = x;
        b.ball.position.y = cy;
        const near = Math.max(0, 1 - y / sim.maxHeight);
        b.shadow.scale.setScalar(b.r * (1.5 - 0.4 * near));
        b.shadow.material.opacity = 0.12 + 0.28 * near;
        b.path.update(sim.t, on, show.trace, moving);

        // Yükselirken hız oku yukarıdadır; ad cismin altına geçer.
        // Aynı yere düşen iki cismin adı üst üste binmesin.
        const landed = b.i && sim.planar && sim.t >= sim.duration(1) ? 0.8 * S : 0;
        const nameY = now.vy > 0 ? cy - b.r - 0.5 * S : cy + b.r + 0.5 * S + landed;
        // Yatay ve eğik atışta yere değen cismin okları kalkar, menzil yazısına yer açılır.
        const flying = on && !(sim.planar && sim.t >= sim.duration(b.i));
        const ax = x - b.r - 0.3 * S;
        b.a.position.set(ax, cy, 0.01);
        b.a.setLength(now.ay * A_SCALE * S, S);
        b.a.visible = flying && show.acceleration;
        b.aText.visible = flying && show.acceleration && !(sim.planar && b.i);
        if (sim.planar) {
          b.aText.write('a');
          b.aText.position.set(ax - 0.75 * S, cy + now.ay * A_SCALE * S * (this.real ? 0.3 : 0.6), 0);
          this.drawPlanarVelocity(b, now, x, cy, flying, nameY);
          return;
        }
        b.aText.write('a = ' + sayi(Math.abs(now.ay), 2) + ' m/s²');
        b.aText.position.set(ax - 3.3 * S, cy + now.ay * A_SCALE * S - 0.5 * S, 0);

        const vx = x + b.r + 0.3 * S;
        b.name.position.set(x - b.r * 0.6, nameY, 0);
        b.v.position.set(vx, cy, 0.01);
        b.v.setLength(now.vy * V_SCALE * S, S);
        b.v.visible = b.v.visible && on && show.velocity;
        b.vText.visible = on && show.velocity;
        b.vText.write('v = ' + sayi(Math.abs(now.vy), 1) + ' m/s');
        b.vText.position.set(vx + 0.25 * S, cy + 0.35 * S, 0);
        b.vx.visible = b.vy.visible = b.vxText.visible = b.vyText.visible = false;
      });
    },

    // Yatay ve eğik atış: hız oku cismin merkezinden, bileşenleriyle birlikte çizilir.
    drawPlanarVelocity(b, now, x, cy, flying, nameY) {
      const S = b.S, k = V_SCALE_PLANAR * S, { show, sim } = this, first = b.i === 0;
      const dx = now.vx * k, dy = now.vy * k;
      b.name.position.set(now.vy > 0 ? x + 0.6 * S : x, nameY, 0);
      // Eğik atışta iki cisim aynı yerden çıkar; başlarken adlar üst üste binmesin.
      const waiting = sim.params.tur === 'egik' && sim.state === 'hazir';
      if (this.near) { this.drawNearVelocity(b, now, x, cy, flying); return; }
      b.a.position.z = 0.01; b.aText.position.z = b.name.position.z = b.vText.position.z = b.vxText.position.z = b.vyText.position.z = 0;
      if (waiting) b.name.visible = false;
      const arrow = (a, ux, uy, on) => {
        a.position.set(x, cy, 0.01);
        a.setVector(ux, uy, S);
        a.visible = a.visible && flying && on;
      };
      arrow(b.v, dx, dy, show.velocity);
      const parts = show.components && first && Math.abs(dx) > 0.02 && Math.abs(dy) > 0.02;
      arrow(b.vx, dx, 0, parts);
      arrow(b.vy, 0, dy, parts);
      b.vText.visible = b.v.visible && first && !(waiting && sim.params.compare);
      b.vText.write('v = ' + root.Yazi.sayi(now.speed, 1) + ' m/s', true);
      const side = dy > 0 ? 1 : -1;
      // Dik inişte yazı, vᵧ yazısının üstüne gelmesin diye sağa kayar.
      b.vText.position.set(parts ? Math.max(x + dx, x + 2.3 * S) : x + dx, cy + dy + 0.55 * side * S, 0);
      b.vxText.visible = b.vx.visible; b.vyText.visible = b.vy.visible;
      b.vxText.write('vₓ'); b.vyText.write('vᵧ', true);
      b.vxText.position.set(x + dx + 0.1 * S, cy, 0);
      b.vyText.position.set(x, cy + dy + 0.4 * side * S, 0);
    },

    /* Fırlatıcının yanından bakınca x ekseni gözden uzağa gider. Oklar gerçek yönlerinde kalır;
       yazılar üst üste binmesin diye gözlemcinin sağına ve soluna dağıtılır. */
    drawNearVelocity(b, now, x, cy, flying) {
      const S = b.S, k = V_SCALE_PLANAR * S, { show, sim } = this, first = b.i === 0;
      const rx = Math.cos(NEAR.yaw), rz = -Math.sin(NEAR.yaw), dx = now.vx * k, dy = now.vy * k;
      const put = (o, px, py, right, up) => o.position.set(px + rx * right * S, py + up * S, rz * right * S);
      const arrow = (a, ux, uy, on) => {
        a.position.set(x, cy, 0);
        a.setVector(ux, uy, S);
        a.visible = a.visible && flying && on;
      };
      const parts = show.components && first && Math.abs(dx) > 0.12 * S && Math.abs(dy) > 0.12 * S;
      arrow(b.v, dx, dy, show.velocity); arrow(b.vx, dx, 0, parts); arrow(b.vy, 0, dy, parts);
      const gap = -b.r / S - 0.35;
      put(b.a, x, cy, gap, 0);
      put(b.aText, x, cy, gap - 0.6, now.ay * A_SCALE * 0.8);
      put(b.name, x, cy, gap - 1.9, 0.1 + (b.i && !flying ? 0.8 : 0));
      b.name.visible = b.name.visible && sim.state !== 'hazir';
      b.vText.visible = b.v.visible && first;
      b.vxText.visible = b.vx.visible; b.vyText.visible = b.vy.visible;
      b.vText.write('v = ' + root.Yazi.sayi(now.speed, 1) + ' m/s');
      b.vText.center.set(0, 0.5);
      b.vxText.write('vₓ'); b.vyText.write('vᵧ', true);
      put(b.vText, x + dx, cy + dy, 0.35, dy > 0 ? 0.35 : -0.35);
      put(b.vxText, x + dx, cy, 0.2, dy > 0 ? -0.35 : 0.35);
      put(b.vyText, x, cy + dy, -0.35, dy > 0 ? 0.35 : -0.35);
    },

    tick(time, delta) {
      if (Math.abs(this.aspect() - this.lastAspect) > 0.01) this.layout();
      // Sekme arka plandayken biriken uzun süreyi tek karede atlatma.
      this.sim.step(Math.min(delta, 250) / 1000);
      this.draw();
      this.sim.emit('tick');
    }
  });

  /* Gözlem noktası. Bilgisayarda: sürükleyerek çevresinde dön, tekerlekle yaklaş.
     VR'da: sabit nokta; bakış yönünü ve göz yüksekliğini gözlük verir. */
  AFRAME.registerComponent('gozlem-noktasi', {
    init() {
      this.real = this.el.sceneEl.hasAttribute('ortam');
      this.yaw = root.deney.planar ? 0.14 : 0.32; this.pitch = this.real ? -0.05 : 0.1; this.zoom = 1;
      this.look = { yaw: 0, pitch: 0.02, zoom: 1 }; // yakından bakarken baş yönü
      const canvasReady = () => {
        const c = this.el.sceneEl.canvas;
        c.style.touchAction = 'none';
        const pointers = new Map();
        const spread = () => { const [p, q] = [...pointers.values()]; return Math.hypot(p[0] - q[0], p[1] - q[1]); };
        const near = () => (this.el.sceneEl.components['atis-sahnesi'] || {}).near;
        const zoomBy = k => {
          if (near()) { this.look.zoom = Math.max(0.35, Math.min(1.25, this.look.zoom * k)); return; }
          this.zoom = Math.max(0.4, Math.min(1.8, this.zoom * k));
        };
        c.addEventListener('pointerdown', e => { pointers.set(e.pointerId, [e.clientX, e.clientY]); c.setPointerCapture(e.pointerId); });
        c.addEventListener('pointermove', e => {
          const last = pointers.get(e.pointerId);
          if (!last) return;
          const before = pointers.size === 2 ? spread() : 0;
          pointers.set(e.pointerId, [e.clientX, e.clientY]);
          // İki parmak yaklaştırır, tek parmak veya fare çevirir.
          if (before) { zoomBy(before / Math.max(1, spread())); return; }
          if (pointers.size > 1) return;
          if (near()) { // yerinde durup çevreye bakma: görüntü parmağı izler
            const speed = 0.0032 * this.look.zoom;
            this.look.yaw += (e.clientX - last[0]) * speed;
            this.look.pitch = Math.max(-1.3, Math.min(1.4, this.look.pitch + (e.clientY - last[1]) * speed));
            return;
          }
          this.yaw = Math.max(-1.2, Math.min(1.2, this.yaw - (e.clientX - last[0]) * 0.006));
          this.pitch = Math.max(this.real ? -0.3 : 0.02, Math.min(1.2, this.pitch + (e.clientY - last[1]) * 0.005));
        });
        const end = e => pointers.delete(e.pointerId);
        c.addEventListener('pointerup', end);
        c.addEventListener('pointercancel', end);
        c.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(e.deltaY * 0.001)); }, { passive: false });
      };
      if (this.el.sceneEl.canvas) canvasReady();
      else this.el.sceneEl.addEventListener('render-target-loaded', canvasReady);
    },
    tick() {
      const o = this.el.object3D, scene = this.el.sceneEl;
      const view = scene.components['atis-sahnesi'];
      if (!view || !view.frame) return;
      const { left, right, top, bottom, distance } = view.frame, cx = view.center();
      const cam = scene.camera, vr = scene.is('vr-mode'), h = root.deney.params.h;
      if (!cam) return;
      o.rotation.order = 'YXZ';
      if (vr) {
        if (view.near) { o.position.set(NEAR.x, h, NEAR.z); o.rotation.set(0, NEAR.yaw, 0); }
        else { o.position.set(cx, 0, distance); o.rotation.set(0, 0, 0); }
        cam.getWorldPosition(view.eye);
        if (view.real) view.real.follow(view.eye, !view.near || h === 0);
        return;
      }
      // Dar ekranda görüş açısı büyür ki fırlatıcı da düşme yeri de kadraja girsin.
      const wide = Math.min(0.87, Math.max(Math.tan(NEAR.fov * Math.PI / 360), 0.56 / cam.aspect));
      const fov = view.near ? 2 * Math.atan(wide * this.look.zoom) * 180 / Math.PI : 45;
      if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
      if (view.near) {
        o.position.set(NEAR.x, h + NEAR.eye, NEAR.z);
        o.rotation.set(this.look.pitch, NEAR.yaw + this.look.yaw, 0);
        view.eye.copy(o.position);
        view.real.follow(view.eye, h === 0);
        return;
      }
      const tan = Math.tan(cam.fov * Math.PI / 360);
      const dist = Math.max((top - bottom) / 2 / tan, (right - left) / 2 / (tan * cam.aspect)) * 1.04 * this.zoom;
      // Geniş atışlarda ekranın altı üstü boş kalır; cismin yolu ortaya alınır.
      const half = dist / 1.04 / this.zoom * tan;
      // Sahada zemin çizgisi ekranın alt üçte birine gelir; üstte gökyüzü kalır.
      const cy = this.real ? Math.max(top - half, half * 0.42) : root.deney.planar ? Math.max(top - half, Math.min(bottom + half, root.deney.maxHeight / 2)) : (top + bottom) / 2;
      o.rotation.set(-this.pitch, this.yaw, 0);
      o.position.set(
        cx + Math.sin(this.yaw) * Math.cos(this.pitch) * dist,
        Math.max(this.real ? 1.2 : 0.3, cy + Math.sin(this.pitch) * dist),
        Math.cos(this.yaw) * Math.cos(this.pitch) * dist);
      view.eye.copy(o.position);
      if (view.real) view.real.follow(view.eye, dist < 25);
    }
  });

  root.Sahne = { COLORS };
})(self);
