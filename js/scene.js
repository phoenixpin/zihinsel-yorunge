/* scene.js: deneyin 3B görünümü ve gözlem noktaları. 1 sahne birimi = 1 metre; hareket gerçek
   süresindedir. Saha ve düzenek ortam.js'tedir. */
(function (root) {
  const COLORS = { c1: '#2f80e0', c2: '#ee6a2c', c3: '#8cc63f', c4: '#f1eee2', v: '#8b6cf5', vx: '#12b5a4', vy: '#e5489d', a: '#f7b917' };
  const INKS = { c1: '#9fcbff', c2: '#ffbd9c', c3: '#cdeb9d', c4: '#f4f1e6', v: '#cfc4ff', vx: '#7ce8db', vy: '#ffabd8', a: '#ffdc7d' }; // etiketlerde
  const V_SCALE = 0.14, A_SCALE = 0.2;  // m/s ve m/s² başına ok boyu (ölçek 1 iken m)
  const VR_DISTANCE = 13;               // VR'da yandan bakışın en küçük uzaklığı (m)
  const EYE = 1.65, FOV = 60;           // ayakta duran öğrencinin göz yüksekliği (m) ve görüş açısı (°)
  const NEAR_SCALE = 0.05;              // sahada dururken uzaklığın her metresi için ölçek
  const CHASE_SCALE = 0.2;              // topla birlikte giderken ölçek
  const RAD = Math.PI / 180;
  const PUS = { dunya: '#93a7b5', mars: '#b28d6b', ay: '#3a3937' }; // VR'da yer değişirken inen pusun rengi
  const CALM = 24; // çakıştığı için gizlenen yazının geri gelmeden önce beklediği kare
  const GAP = 0.008, REACH = 0.17; // gözlükte halkadan çekilen yazıyla halkanın arası ve yazının en çok kayabileceği açı (radyan)
  // Bir tutma halkasının örttüğü yerler: daire (üç dikdörtgenle) ve çekilebilecek yönleri gösteren uçlar (tutma.js, icon). q: halkanın yarı eni
  const ringBoxes = (dirs, x, y, q) => {
    const box = (cx, cy, a, b) => [x + (cx - a) * q, y + (cy - b) * q, x + (cx + a) * q, y + (cy + b) * q];
    return [box(0, 0, 0.62, 0.26), box(0, 0, 0.45, 0.45), box(0, 0, 0.26, 0.62), ...dirs.split(',').map(a => {
      const c = Math.round(Math.cos(a * RAD)), s = Math.round(Math.sin(a * RAD));
      return box(0.78 * c, -0.78 * s, s ? 0.27 : 0.2, s ? 0.2 : 0.27);
    })];
  };
  const SETTLE = 0.35;                  // atıştan sonra okların uçuştaki ölçeğine ve duruşuna geçme süresi (s)
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k;
  const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const turn = a => Math.atan2(Math.sin(a), Math.cos(a)); // −180° ile 180° arasına indirger

  /* Yandan bakışta görünecek alan ve ölçek. S: yazı ve okların çarpanı; bakış uzaklığıyla
     orantılıdır, böylece 3 metrelik ve 300 metrelik atışlar aynı okunur. */
  function frame(sim, aspect, vr, gap, old, big) {
    // Önceki atışın izi de sığsın; çok daha büyükse deney küçücük kalmasın diye taşmasına izin verilir.
    const both = (now, before) => Math.max(now, Math.min(before, 1.5 * now)), h = sim.params.h;
    const H = old ? both(sim.maxHeight, old.maxHeight) : sim.maxHeight, X = old ? both(sim.maxRange, old.maxRange) : sim.maxRange;
    const distance = Math.max(VR_DISTANCE, vr ? 0.95 * H : 0.65 * H, vr ? 0.7 * X : 0.65 * X);
    let S = Math.max(0.36, (H + 4) / 25);
    if (sim.planar) S = Math.max(S, X / Math.max(8, 27 * aspect - 9));
    if (vr) S = 0.85 * distance / VR_DISTANCE;
    S *= big;
    const mast = Math.min((sim.planar ? -3.2 : sim.params.compare ? -6.8 : -4.8) * S, h > 0 ? root.Ortam.DECK.x0 - 2.4 - 0.6 * S : -1.6); // kulenin öne taşan köşesi direği örtmesin
    // Balon kadraja girsin ki döşemenin neye asılı olduğu görünsün (balonun boyu ortam.js'te).
    const lift = sim.params.gravity === 'dunya' && h > root.Ortam.KULE && h <= root.Ortam.BALON ? h + 36 : 0;
    const right = sim.planar ? Math.max(8 * S, X + 3.2 * S) : (sim.params.compare ? gap : 0) + 5.5 * S;
    return { S, mast, left: mast - 3 * S, right, distance,
      // Karşılaştırmada topun yanında alt alta dört yazı durur; tepeye onlar için yer bırakılır.
      top: Math.max(lift, !sim.planar && sim.params.compare ? H + 3.6 * S : h > 0 ? Math.max(H + 2.6 * S, h + 2 + 2.2 * S) : H + 2.6 * S), bottom: (sim.planar && sim.params.compare ? -3.3 : h > 0 ? -2.6 : -1.8) * S }; // kulenin öne taşan ayakları ve korkuluğu da sığsın
  }

  // Sahnede gösterilenlerin ilk hâli
  const SHOW = { trace: true, velocity: true, vx: true, vy: true, acceleration: true, ghost: true, letters: true, frozen: false, links: true, circle: true };

  AFRAME.registerComponent('atis-sahnesi', {
    init() {
      const THREE = AFRAME.THREE;
      this.sim = root.deney;
      this.real = this.el.components.ortam;
      this.view = this.sim.four ? 'yan' : 'yakin'; // 'yan', 'yakin', 'dusus' veya 'top'; dört atış en iyi yandan karşılaştırılır
      this.big = this.wish = 1;               // yazı ve okların çarpanı; wish: "Büyük yazı" ayarının istediği
      this.near = this.view !== 'yan';        // yandan bakış dışındakiler sahanın içindedir
      this.eye = new THREE.Vector3(0, 2, 30); // gözün yeri, ekranın sağ ve üst yönü; gozlem-noktasi yazar
      this.right = new THREE.Vector3(1, 0, 0);
      this.up = new THREE.Vector3(0, 1, 0);
      this.axis = { ex: new THREE.Vector3(), ey: new THREE.Vector3(), r: new THREE.Vector3(), u: new THREE.Vector3(), d: new THREE.Vector3() }; // okların eksenleri (axes)
      this.walk = { x: 0, z: 0 };             // öğrencinin yürüdüğü uzaklık
      this.hold = false;                      // ok çekilirken kadraj ve ok ölçeği sabit kalır (tutma.js)
      this.inset = { left: 0, right: 0, top: 0, bottom: 0 }; // panellerin sahneden kapladığı yer (piksel)
      /* letters: yoldaki harfler, frozen: harflerin yanında kalan oklar, links: aynı anı birleştiren çizgiler, circle: dört
         atışın çemberi (anlar.js) */
      this.show = { ...SHOW };
      this.world = new THREE.Group();
      this.ruler = new THREE.Group();
      this.arcs = new THREE.Group();
      this.slips = [[0, 0], [0, 0]];          // açı yazılarının halkadan kaçarken kaydığı yer (dodge)
      this.world.add(this.ruler, this.arcs);
      this.el.object3D.add(this.world);

      this.balls = [0, 1, 2, 3].map(i => {
        const c = 'c' + (i + 1);
        const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32),
          this.real.paint(COLORS[c], 0.36, { transparent: true })); // boyalı demir gülle
        ball.renderOrder = 9; // top, kendi oklarının önünde çizilir
        this.real.shiny.push(ball.material);
        const arrow = (k, order) => root.Vektor.makeArrow(COLORS[k], order), label = k => root.Yazi.makeLabel(1, INKS[k]);
        const objects = { ball, vx: arrow('vx', 7.5), vy: arrow('vy', 7.5), v: arrow('v'), a: arrow('a'),
          vText: label('v'), vxText: label('vx'), vyText: label('vy'), aText: label('a'), name: label(c) };
        this.world.add(...Object.values(objects));
        // at: topun gerçek yeri. Döşeme topu gizleyince çizilen yeri (ball.position) göze yakındır (drawBody).
        return { i, ...objects, at: new THREE.Vector3(), path: new root.Yorunge(this.world, COLORS[c], INKS[c]) };
      });
      this.pin = root.Yazi.makeLabel(1);
      this.pin.write('▾ Atış yeri', 'center');
      this.pin.center.y = -0.1;
      this.pin.visible = false;
      this.el.object3D.add(this.pin);
      this.old = new root.Yorunge(this.world, '#ffffff', '#e4eae5', true); // önceki atış
      this.anlar = new root.Anlar(this);

      this.sim.onChange(what => { if (what !== 'tick') this.layout(); });
      this.el.addEventListener('enter-vr', () => this.layout());
      this.el.addEventListener('exit-vr', () => this.layout());
      this.layout();
    },

    setView(view) {
      if (view === this.view) return;
      this.view = view;
      this.near = view !== 'yan';
      this.walk = { x: 0, z: 0 };
      this.layout();
      this.sim.emit('view');
    },
    // Yeni öğrenci: gizlenen oklar geri gelir, bakış ve durulan yer başa döner.
    fresh() {
      Object.assign(this.show, SHOW);
      this.four = this.view = null; // bakış aynı kalsa da sahne baştan yerleşsin
      this.setView(this.sim.four ? 'yan' : 'yakin');
    },
    setBig(on) {
      this.wish = on ? 1.35 : 1;
      this.layout();
    },
    setInset(inset) {
      this.inset = inset;
      this.layout();
    },
    // Panellerin arasında kalan boş alan (piksel)
    free() {
      const c = this.el.canvas, W = (c && c.clientWidth) || 1, H = (c && c.clientHeight) || 1, i = this.inset;
      return { W, H, w: Math.max(120, W - i.left - i.right), h: Math.max(120, H - i.top - i.bottom) };
    },

    // Yan yana duran iki cismin arası; yandan bakışta büyütülen toplar birbirine değmesin.
    gap() { return this.near ? 1.2 : Math.max(1.2, 0.06 * (this.sim.maxHeight + 4)); },
    // i. cismin atıldığı yer. Yatay ve eğik atışta her cisim öncekinin 45 cm arkasındaki düzenekten çıkar.
    place(i) { return this.sim.planar ? { x: 0, z: -0.45 * i } : { x: i ? this.gap() : 0, z: 0 }; },

    /* Öğrencinin durduğu yer ve ilk baktığı yön. Kuledeyken döşemenin dışına, yerdeyken
       kulenin içine yürünmez. */
    station() {
      const { sim, view, walk } = this, { h, compare } = sim.params, { DECK } = root.Ortam, up = view !== 'dusus' && h > 0;
      let x, z, tx, ty, tz = 0;
      if (view === 'dusus') {
        const R = sim.range(0);
        [x, z] = sim.planar ? [R * 1.05 + 2.4, Math.max(4.2, R * 0.22)] : [3.6, 6.4]; // uzun atışta yolun yandan da görüneceği kadar açılır
        [tx, ty] = sim.planar ? [R * 0.3, Math.max(1.2, sim.top(0) * 0.45)] : [compare ? this.gap() / 2 : 0, Math.min(1.5 + sim.maxHeight * 0.4, 6)];
      } else if (sim.planar) { [x, z] = [-3.2, 3.2]; [tx, ty, tz] = [x + 8.6, h + EYE - 1, z - 5]; }
      else { [x, z] = [-1.7, 3.3]; [tx, ty] = [compare ? 0.55 : 0.1, h + 1.15]; }
      const yaw = Math.atan2(x - tx, z - tz);
      let pitch = Math.atan2(ty - (up ? h : 0) - EYE, Math.hypot(x - tx, z - tz));
      // Aşağıdan bakarken topun atılacağı yer hep kadrajda kalır: yüksekteyse bakış yukarı kalkar.
      if (view === 'dusus') { const e = Math.atan2(h - EYE, Math.hypot(x, z)); pitch = clamp(clamp(pitch, e - 0.3, e + 0.3), -0.4, 1.35); }
      if (up) {
        walk.x = clamp(x + walk.x, DECK.x0 + 0.4, DECK.x1 - 0.4) - x; walk.z = clamp(z + walk.z, DECK.z0 + 0.4, DECK.z1 - 0.4) - z;
      } else {
        walk.x = clamp(x + walk.x, -30, sim.maxRange + 40) - x; walk.z = clamp(z + walk.z, -35, 35) - z;
      }
      return { x: x + walk.x, y: up ? h : 0, z: z + walk.z, yaw, pitch };
    },
    // Işının gösterdiği, gidilebilecek yer: kuledeyken döşeme, yerdeyken zemin. reach: en uzak nokta (m)
    groundAt(ray, reach) {
      if (this.view !== 'yakin' && this.view !== 'dusus') return null;
      const { DECK } = root.Ortam, y = this.stand.y, d = ray.direction, t = (y - ray.origin.y) / d.y;
      if (d.y > -0.03 || t < 0 || t > reach) return null;
      const p = ray.origin.clone().addScaledVector(d, t);
      const ok = y > 0 ? p.x > DECK.x0 + 0.35 && p.x < DECK.x1 - 0.35 && p.z > DECK.z0 + 0.35 && p.z < DECK.z1 - 0.35
        : p.x > -30 && p.x < this.sim.maxRange + 40 && Math.abs(p.z) < 35 && this.canWalk(p.x, p.z);
      return ok ? p : null;
    },
    // VR'da öğrenci döşemeyle birlikte yükseliyorsa değişiklik kısa bir kararmayla olur.
    changeHeight(h) {
      const eye = document.querySelector('[gozlem-noktasi]').components['gozlem-noktasi'];
      if (this.view === 'yakin') eye.blink(() => this.sim.set('h', h)); else this.sim.set('h', h);
    },
    // Yerde (a) noktasından (b) noktasına yürünebilir mi?
    canWalk(x, z) {
      const { DECK } = root.Ortam, { h } = this.sim.params;
      return !(h > 0 && this.view === 'dusus' && x > DECK.x0 - 0.4 && x < DECK.x1 + 0.4 && z > DECK.z0 - 0.4 && z < DECK.z1 + 0.4);
    },

    // (x, y, z) noktasındaki yazı ve ok ölçeği. Sahada dururken uzaklıkla büyür, ekranda aynı boyda görünür.
    scaleAt(x, y, z = 0, e = this.eye) {
      return this.near ? this.big * Math.max(0.1, NEAR_SCALE * Math.hypot(x - e.x, y - e.y, z - e.z)) : this.scale;
    },
    /* Topun çizilen yarıçapı kaç kat büyütülür? Yakından gerçek boyundadır; uzakta görünmez olacağı
       için en az belli bir açıda görünecek kadar büyür. Büyütme her kütlede aynı orandadır. */
    magnify(x, y, z) {
      const e = this.eye, d = Math.hypot(x - e.x, y - e.y, z - e.z), vr = this.el.is('vr-mode');
      const c = this.el.canvas, pixel = this.pixel();
      const size = this.near ? 4 : vr ? 7 : clamp(c.clientHeight * 0.0085, 4.5, 7); // en az yarıçap (piksel)
      return Math.max(1, d * pixel * size / root.Fizik.ironRadius(1));
    },
    // Bir ekran pikselinin gözden görülen açısı (radyan); VR'da eşdeğer bir değer
    pixel() {
      const cam = this.el.camera, c = this.el.canvas;
      return this.el.is('vr-mode') || !cam || !c.clientHeight ? 0.0012 : 2 * Math.tan(cam.fov * RAD / 2) / c.clientHeight;
    },
    // Topun gerçek boyu ve o an kaç kat büyük çizildiği
    scaleNote() {
      const b = this.balls[this.sim.focus], { sayi } = root.Yazi;
      if (!b.k || !this.world.visible) return '';
      const size = 'çapı ' + sayi(root.Fizik.ironRadius(b.mass) * 200, 0) + ' cm';
      return b.k < 1.05 ? `Demir top gerçek boyunda (${size})`
        : `Demir top ${sayi(b.k, b.k < 9.95 ? 1 : 0)} kat büyük çiziliyor (gerçek ${size})`;
    },

    // Değişkenler, bakış yeri veya pencere değişince sahayı, cetveli ve yörüngeleri yeniden yerleştir.
    layout() {
      const { sim } = this, { rate, stopTop, ...rest } = sim.params, f = this.free();
      if (this.four !== sim.four) { this.four = sim.four; this.show.vx = this.show.vy = !sim.four; } // dört topun bütün okları birden kalabalık olur, istenince açılır
      this.real.setPlanet(rest.gravity);
      this.lastSize = f.W + 'x' + f.H;
      this.big = this.el.is('vr-mode') ? 1 : Math.max(this.wish, clamp(Math.max(640 / f.w, 480 / f.h), 1, 1.5)); // küçük ekranda (dik ve yan tutulan telefon) sahnedeki yazılar okunamayacak kadar küçülmesin
      const old = this.show.ghost && rest.tur !== 'serbest' ? sim.ghost : null;
      if (!this.hold) {
        this.frame = frame(sim, f.w / f.h, this.el.is('vr-mode'), this.gap(), old, this.big);
        /* Hız oku, atıştaki en büyük hıza göre küçülür; 1.400 m/s'de de ekrana sığar. Atıştan önce yalnızca ilk hıza
           göre ölçeklenir (setScale): 100 km'den 10 m/s'yle atılacak topun oku yoksa ayarlanamayacak kadar kısa kalırdı.
           Yandan bakarken ucundaki halkayla birlikte kadraja sığacak kadar kısalır. */
        const start = sim.bodies.map(i => sim.at(0, i)), first = Math.max(...start.map(v => v.speed)), fastest = Math.max(first, ...sim.bodies.map(i => sim.at(sim.duration(i), i).speed));
        const { S, top, bottom } = this.frame, knob = this.el.components.tutma, ring = knob ? 0.58 * knob.span * (top - bottom) / f.h : 0; // halkanın yarısı (m)
        const room = this.view === 'yan' && !this.el.is('vr-mode') ? (top - rest.h - ring) / S / Math.max(1e-6, ...start.map(v => v.vy)) : Infinity;
        this.vScale = V_SCALE * Math.min(1, 38 / fastest);
        this.setScale = Math.max(this.vScale, Math.min(room, V_SCALE * Math.min(1, 38 / first)));
      }
      this.long = smooth((Math.max(sim.maxHeight, sim.maxRange) - 60) / 140); // uzun atış mı? (0-1)
      this.scale = this.frame.S;
      const s = this.stand = this.station(), cell = this.near ? [Math.round(this.walk.x / 1.5), Math.round(this.walk.z / 1.5)] : 0;
      const key = JSON.stringify([rest, this.scale, this.big, this.view, cell, old && old.params]);
      if (key === this.key) return;
      this.key = key;
      // Çizgi ve yazı boyları gözün durduğu yere göre bir kez hesaplanır.
      const from = { x: s.x, y: s.y + EYE, z: s.z };
      const at = this.fixed = (x, y, z = 0) => this.view === 'top' ? CHASE_SCALE * this.big : this.scaleAt(x, y, z, from);
      this.arrange();
      this.buildRulers(at);
      this.buildArcs(at, from);
      const edge = this.view === 'yan' ? this.edge() : 0;
      this.balls.forEach(b => {
        const start = sim.launch(b.i), p = this.place(b.i);
        Object.assign(b, { on: sim.bodies.includes(b.i), mass: start.m, x0: p.x, z0: p.z });
        if (b.on) b.path.build(sim, b.i, p.x, p.z, at, edge); else b.path.empty();
      });
      this.anlar.build();
      if (old) this.old.build(old, 0, 0, 0, at, edge);
      else this.old.empty();
      this.hasOld = !!old;
    },

    // Yandan bakışta uzaklık ve menzil yazılarının durduğu çizgi (z): şeridin ön kenarı; kısa atışta göze göre çok önde kalmasın diye daha içeride.
    edge() { return Math.min(root.Ortam.LANE, 0.085 * (this.frame.right - this.frame.left)); },
    // Uzaklık çizgilerinin aralığı ve boyu
    groundScale() {
      if (!this.sim.planar) return { step: 5, part: 1, length: 0 };
      const { niceStep } = root.Yazi, S = this.scale, X = Math.max(this.sim.maxRange, 2 * S);
      const step = niceStep(Math.max(X / 5, 2.8 * S), 1), part = step / 5;
      return { step, part, length: Math.ceil(X / part - 1e-9) * part };
    },
    /* i. topun, atıldığı fırlatıcının üstüne geri döndüğü an; dönmüyorsa sonsuz. Fırlatıcı 0,42 m öne uzanır,
       0,5 m yüksektir. */
    returnTime(i) {
      const { sim } = this, { h } = sim.launch(i), top = sim.topTime(i), T = sim.duration(i);
      for (let k = 0; top > 0 && k <= 60; k++) {
        const t = Math.min(T, top * (1 + k / 60)), s = sim.at(t, i);
        if (s.y < h + 0.65 && (!sim.planar || s.x < 0.6)) return t;
      }
      return Infinity;
    },
    arrange() {
      const { sim } = this, { step, part, length } = this.groundScale(), { tur, h } = sim.params;
      this.real.arrange({ h, tur, length, major: step, minor: part, line: this.near ? 0.05 : Math.max(0.05, 0.02 * this.scale), span: this.frame.right - this.frame.left,
        units: sim.bodies.map(i => {
          const b = sim.launch(i);
          return { ...this.place(i), r: root.Fizik.ironRadius(b.m), angle: b.angle, release: b.v0 === 0, v: b.v0, back: this.returnTime(i) };
        }) });
      this.real.poleLabel.visible = this.view === 'yakin';
    },

    /* Yatay cetvel zemindeki çizgilerdir, burada yalnızca sayıları yazılır. Yükseklik, yandan
       bakarken kırmızı beyaz kuşaklı ölçü direğinden okunur. */
    buildRulers(at) {
      const THREE = AFRAME.THREE, S = this.scale, { sim, near } = this, H = sim.maxHeight, { h } = sim.params;
      const { sayi, birim, makeLabel, niceStep, decimals } = root.Yazi, { step, part, length } = this.groundScale(), { LANE } = root.Ortam;
      // Cetveldeki bütün sayılar aynı birimdedir: en büyüğü 10 km'yi geçiyorsa kilometre.
      const scale = (top, gap) => { const [k, unit] = birim(top); return x => sayi(x / k, decimals(gap / k)) + ' ' + unit; };
      root.Cizim.clear(this.ruler);
      const text = (str, x, y, z, k, align) => {
        const t = makeLabel(0.8 * k);
        t.write(str, align);
        t.position.set(x, y, z);
        t.material.depthTest = near; // kulenin döşemesi arkasındaki yazıyı gizlesin
        this.ruler.add(t);
      };
      if (length) {
        let last = Infinity; // uzaktaki yazılar sıkışır; birbirine değecek olan atlanır
        const e = this.stand, side = near ? -LANE : this.edge(), list = [];
        for (let n = Math.floor(length / step + 1e-9); n >= (near ? 1 : 0); n--) list.push(n * step);
        if (this.view === 'dusus') list.reverse();
        const along = scale(length, step);
        for (const x of list) {
          const k = at(x, 0, side), bearing = Math.atan2(side - e.z, x - e.x);
          if (near && this.view !== 'top' && last !== Infinity && Math.abs(turn(bearing - last)) < 0.15) continue;
          last = bearing;
          text(x ? along(x) : '0', x, near ? 0.5 * k : -0.15 * S, side, k, 'center');
        }
      }
      if (near) return;

      if (length > 1000) { // zemindeki çizgiler bu uzaklıktan görünmez; cetvel ayrıca çizilir
        const list = [[0, 0, 0, length, 0, 0]];
        for (let n = 0; n * part <= length + 1e-6; n++) { const d = (n % 5 ? 0.25 : 0.55) * S; list.push([n * part, 0, -d, n * part, 0, d]); }
        this.ruler.add(root.Cizim.lines(list, { renk: '#ffffff', kalin: 1.8, sira: 2 }));
      }
      const x = this.frame.mast, big = H > 20 ? niceStep(H, 5) : H > 10 ? 5 : H > 4 ? 2 : 1;
      const small = H > 20 ? big / 5 : 1, count = Math.max(1, Math.ceil(H / small - 1e-9)), w = Math.max(0.05, 0.13 * S);
      for (let k = 0; k < count; k++) {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, small, 12), new THREE.MeshLambertMaterial({ color: k % 2 ? '#f4f4ef' : '#cc2a20' }));
        m.position.set(x, (k + 0.5) * small, 0);
        this.ruler.add(m);
      }
      const up = scale(count * small, big);
      const odd = h > 0 && Math.abs(h / big - Math.round(h / big)) > 1e-9; // h, ana çizgilerden birinde değil
      for (let y = 0; y <= count * small + 1e-9; y += big)
        if (!(odd && Math.abs(h - y) < 1.1 * S)) text(up(y), x - 0.35 * S, y, 0, S, 'right');
      if (odd) text(root.Yazi.mesafe(h, h >= 10000 ? 1 : Number.isInteger(h) ? 0 : 1), x - 0.35 * S, h, 0, S, 'right');
      if (h > 0) this.ruler.add(root.Cizim.lines([[x, h, 0, root.Ortam.DECK.x0, h, 0]], { renk: '#ffffff', kalin: 1.8, kesik: 15, opak: 0.85, sira: 2 }));
    },

    // Eğik atışta atış açısını gösteren yaylar (deney başlamadan önce); okların düzleminde durur. eye: öğrencinin gözü
    buildArcs(at, eye) {
      const { sim } = this;
      root.Cizim.clear(this.arcs);
      if (sim.params.tur !== 'egik' && !sim.four) return;
      (sim.four ? [0] : sim.bodies).forEach(i => {
        const { angle, h, m } = sim.launch(i), { x, z } = this.place(i), S = at(x, h, z), rad = angle * RAD, R = (i ? 3 : 1.7) * S, N = 40;
        const y = h + root.Fizik.ironRadius(m), arc = new root.Cizim.Cizgi([2, N + 1], { renk: COLORS['c' + (i + 1)], kalin: 2.6, sira: 7, derinlik: false });
        const { ex, ey } = this.axes(this.balls[i], 0, eye, { x, y, z }), on = (a, b) => [x + ex.x * a + ey.x * b, y + ex.y * a + ey.y * b, z + ex.z * a + ey.z * b];
        arc.put(0, x, y, z, ex.x, ex.y, ex.z); arc.put(1, ...on(R + 0.4 * S, 0), ex.x, ex.y, ex.z);
        for (let k = 0; k <= N; k++) { const c = Math.cos(rad * k / N), s = Math.sin(rad * k / N); arc.put(k + 2, ...on(R * c, R * s), ey.x * c - ex.x * s, ey.y * c - ex.y * s, ey.z * c - ex.z * s); }
        const t = root.Yazi.makeLabel(0.8 * S, INKS['c' + (i + 1)]);
        t.write('θ = ' + angle + '°');
        t.position.set(...on(Math.cos(rad / 2) * R + 0.25 * S, Math.sin(rad / 2) * R + 0.25 * S));
        t.home = t.position.clone(); t.slip = this.slips[i];
        this.arcs.add(arc.mesh, t);
      });
    },

    // Topların o andaki yeri. Yükseklik topun alt noktasına göredir; böylece y = 0 yere değme anıdır.
    locate() {
      const { sim } = this;
      for (const b of this.balls) { const now = sim.at(sim.t, b.i); b.at.set(b.x0 + (sim.planar ? now.x : 0), Math.max(0, now.y) + root.Fizik.ironRadius(b.mass), b.z0); }
    },
    /* Karenin son işi: oklar, halkalar ve yazılar. Boyları gözün topa uzaklığından hesaplanır; bu yüzden kamera o
       karedeki yerine konduktan sonra çizilir (gozlem-noktasi çağırır). Önce çizilirse yükseklik değişince göz bir kare
       boyunca eski yerinde sanılır, oklar binlerce kat büyüyüp bütün ekranı kaplar. */
    present() {
      const knob = this.el.components.tutma;
      this.locate();
      this.draw();
      if (knob) { knob.place(); this.dodge(knob); }
      this.declutter();
    },
    draw() {
      const { sim, show } = this, moving = sim.state !== 'hazir';
      this.arcs.visible = !moving && sim.t === 0;
      const pixel = this.pixel() * (1 + 0.5 * (this.big - 1)); // büyük yazı açıkken çizgiler de kalınlaşır
      this.balls.forEach(b => { if (b.on || b.drawn !== false) this.drawBody(b, moving, pixel); b.drawn = b.on; }); // sahnede olmayan top, gizlemek için bir kez çizilir
      if (this.hasOld) this.old.update(Infinity, true, show.trace, true, this.eye, pixel);
      this.anlar.draw();
      this.real.retract(moving ? sim.t : 0);
      root.Cizim.update(this.eye, pixel);
    },
    /* Topun çevresindeki okların ve yazıların eksenleri. ex ve ey yatay ve düşey bileşenin, r ve u ekranın sağının ve
       yukarısının yönüdür. Yakında ex ve ey gerçek yönlerdir. Top uzaklaştıkça öğrenci atışa yandan değil ucundan bakar:
       düşene tepeden, ileri gidene arkasından. Gerçek yönünde çizilen ok o zaman noktaya döner, vₓ yukarıyı gösterir. Bu
       yüzden atış düzlemi, göze en çok "en" açısı kadar yan duracak biçimde bir bütün olarak çevrilir; okların boyu ve
       aralarındaki açı bozulmaz. Kısa atışlarda vₓ ve vᵧ hep gerçek yönündedir. go: atıştan uçuşa geçişin payı;
       0 iken oklar gerçek yönündedir (ok namlunun ekseninde, ucu halkada), 1 iken uçuştaki duruşundadır. */
    axes(b, go, e = this.eye, p = b.at) {
      // Yan yana düşen iki topun okları birbirine paralel dursun diye ikisine de ortalarından bakılır.
      const { ex, ey, r, u } = this.axis, { planar } = this.sim, { y, z } = p, x = planar ? p.x : this.sim.params.compare ? this.gap() / 2 : 0, dx = e.x - x, dz = e.z - z, flat = Math.hypot(dx, dz) || 1e-6;
      const hx = dx / flat, hz = dz / flat, tilt = Math.atan2(e.y - y, flat), below = this.view === 'dusus'; // yerdeki öğrenci atış yerini hep uzaktan görür
      ex.set(1, 0, 0); ey.set(0, 1, 0);
      if (this.el.is('vr-mode')) { r.set(hz, 0, -hx); u.set(-hx * Math.sin(tilt), Math.cos(tilt), -hz * Math.sin(tilt)); } else { r.copy(this.right); u.copy(this.up); }
      if (!this.near || this.view === 'top' || !(go || below)) return this.axis;
      const k = clamp(Math.log(Math.hypot(flat, e.y - y) / 7) / Math.log(400 / 7), 0, 1); // 7 metrede 0, 400 metrede 1
      const en = RAD * mix(90, planar ? mix(90, 10 + 80 * (1 - k) ** 5, this.long) : 30, below ? 1 : go), over = a => a - clamp(a, -en, en);
      if (planar) {
        // Öğrenci düzlemin öteki yanına geçince x ekseni ters yana bakar; tam üstündeyken baş oynadıkça gidip gelmesin.
        if (!b.side || b.side * dz < -0.3) b.side = dz < 0 ? -1 : 1;
        const turned = over(Math.atan2(b.side * dx, b.side * dz));
        ex.set(Math.cos(turned), 0, -Math.sin(turned));
      }
      const up = over(tilt), s = Math.sin(up), c = Math.cos(up), q = ex.x * hx + ex.z * hz;
      ex.set(ex.x + q * hx * (c - 1), q * s, ex.z + q * hz * (c - 1)); ey.set(-hx * s, c, -hz * s);
      return this.axis;
    },
    /* Kuledeki öğrenci döşemenin altında kalan topa bakarken, gözden döşemeye kadar olan yolun payı; top açıktaysa 1.
       Oklar döşemenin üstüne çizilir. Kendi uzaklıklarında bırakılsalar gözlükte, tahtanın arkasında durup önünde
       görünürler; bu göz yorar ve çift görünür. */
    through(x, y, z) {
      const { DECK } = root.Ortam, { eye: e } = this, { h } = this.sim.params, k = (e.y - h) / (e.y - y);
      if (this.view !== 'yakin' || !(h > 0) || y >= h || e.y <= h) return 1;
      const px = mix(e.x, x, k), pz = mix(e.z, z, k);
      return px > DECK.x0 && px < DECK.x1 && pz > DECK.z0 && pz < DECK.z1 ? 0.88 * k : 1;
    },
    drawBody(b, moving, pixel) {
      const { sim, show, eye } = this, { sayi } = root.Yazi, { planar, four } = sim, { compare, tur, h } = sim.params, { i, on } = b, { ex, ey, r: right, u: top, d } = this.axis;
      const now = sim.at(sim.t, i), { x, y: cy, z } = b.at, real = root.Fizik.ironRadius(b.mass), y = cy - real, go = smooth(sim.t / SETTLE);
      b.k = this.magnify(x, y, z);
      /* Merkez topun gerçek merkezidir: uzaktan büyütülen top da namlunun ekseninde ve yolunun üstünde durur.
         Büyütme alttan yapılsaydı top, okları ve çizgisi fırlatıcıdan ayrı bir yerden çıkardı. */
      const size = real * b.k;
      this.axes(b, Math.min(go, smooth(Math.hypot(planar ? now.x : 0, y - h) / (planar ? 10 : 3))));
      this.real.ballShadow(i, x, cy, z, size, on);
      b.path.update(sim.t, on, show.trace, moving, eye, pixel);
      /* Döşemenin gizlediği top, okları ve yazıları göze doğru aynı görüş çizgisinde, döşemenin hemen üstüne çekilir:
         ekrandaki yeri ve boyu değişmez, top yarı saydam görünür. */
      const near = this.through(x, cy, z), ax = mix(eye.x, x, near), ay = mix(eye.y, cy, near), az = mix(eye.z, z, near), S = this.scaleAt(x, y, z) * near, r = b.r = size * near, rr = r / S;
      b.ball.visible = on;
      b.ball.scale.setScalar(r);
      b.ball.position.set(ax, ay, az);
      b.ball.material.opacity = near < 1 ? 0.5 : 1;

      const flying = on && sim.t < sim.duration(i);  // yere değen cismin okları kalkar
      const put = (o, dx, dy, rt, up) => o.position.set(ax + ex.x * dx + ey.x * dy + (right.x * rt + top.x * up) * S, ay + ex.y * dx + ey.y * dy + (right.y * rt + top.y * up) * S, az + ex.z * dx + ey.z * dy + (right.z * rt + top.z * up) * S);
      const arrow = (o, dx, dy, visible, wide) => { o.point(d.set(0, 0, 0).addScaledVector(ex, dx).addScaledVector(ey, dy), S, wide); o.visible = o.visible && visible; };
      // 1 m/s'nin okta tuttuğu boy (m). Ucundan çekilirken halkanınkidir: ok elin altındaki halkaya kadar uzanır.
      const { held, knobs } = this.el.components.tutma || {}, pulled = held && held.id === 'v' + i, long = pulled ? held.unit : S * mix(this.setScale, this.vScale, go);
      const texts = [b.vText, b.vxText, b.vyText, b.aText, b.name];
      if (b.S !== S) { b.S = S; texts.forEach(t => t.setSize(0.85 * S)); }
      const label = (t, str, visible, align) => { t.visible = visible; if (visible) t.write(str, align, moving && t === b.vText); };
      const speed = 'v = ' + sayi(now.speed, 1) + ' m/s';

      if (planar) {
        /* Oklar cismin merkezinden çıkar (yönleri: axes). Bileşenler uçuş boyunca görünür: tepe noktasında vᵧ
           sıfıra iner, vₓ hiç değişmez. O anda vₓ hız okuyla üst üstedir; biraz kalınlaşıp çevresinden görünür. */
        const dx = now.vx * long, dy = now.vy * long, sgn = dy >= 0 ? 1 : -1;
        const parts = flying && (i === 0 || four), thick = u => 1 + 0.9 * clamp(1 - Math.abs(u) / (0.7 * S), 0, 1);
        for (const o of [b.v, b.vx, b.vy]) put(o, 0, 0, 0, 0);
        arrow(b.v, dx, dy, flying && show.velocity);
        arrow(b.vx, dx, 0, parts && show.vx, thick(dy)); arrow(b.vy, 0, dy, parts && show.vy, thick(dx));
        label(b.vText, speed, flying && show.velocity && !four && !(compare && !moving), 'left'); { const k = this.knobRoom(i, S), q = k && !pulled ? knobs[i].reach : 1; put(b.vText, dx * q, dy * q, Math.max(0.25, k), k ? 0.1 * sgn : 0.4 * sgn); }
        label(b.vxText, 'v_{x}', b.vx.visible && i === 0 && Math.abs(dx) > 0.3 * S, 'left'); put(b.vxText, dx, 0, 0.2, -0.45 * sgn);
        label(b.vyText, 'v_{y}', b.vy.visible && i === 0 && Math.abs(dy) > 0.3 * S, 'right'); put(b.vyText, 0, dy, -0.2, 0.3 * sgn);
        const side = -rr - 0.45;
        put(b.a, 0, 0, side, 0); arrow(b.a, 0, now.ay * A_SCALE * S, flying && show.acceleration);
        label(b.aText, 'a', b.a.visible && i === 0, 'right'); put(b.aText, 0, now.ay * A_SCALE * 0.6 * S, side - 0.25, 0);
      } else {
        // Düşey harekette oklar topun yanında durur; iki cisim varsa her birininki dış yanındadır.
        const side = compare && i === 0 ? -1 : 1, aside = compare ? side : -1, va = rr + 0.35, aa = rr + (compare ? 0.85 : 0.35);
        put(b.v, 0, 0, side * va, 0); arrow(b.v, 0, now.vy * long, flying && show.velocity);
        put(b.a, 0, 0, aside * aa, 0); arrow(b.a, 0, now.ay * A_SCALE * S, flying && show.acceleration);
        const out = Math.max(va, compare ? aa : 0) + 0.3;
        label(b.vText, speed, flying && show.velocity, side > 0 ? 'left' : 'right'); put(b.vText, 0, 0, side * out, 0.4);
        label(b.aText, 'a = ' + sayi(Math.abs(now.ay), 2) + ' m/s²', b.a.visible, aside > 0 ? 'left' : 'right');
        put(b.aText, 0, 0, aside * (compare ? out : aa + 0.3), -0.65);
        b.vx.visible = b.vy.visible = b.vxText.visible = b.vyText.visible = false;
      }

      // Adlar yalnızca iki cisim karşılaştırılırken gerekir.
      const start = sim.launch(i), same = four || sim.params.m1 === sim.params.m2;
      const tag = { serbest: '', dusey: root.Yazi.kisa(start.v0) + ' m/s', yatay: i ? 'Bırakılan' : 'Atılan', egik: (sim.params.v0 === sim.params.v0b ? '' : root.Yazi.kisa(start.v0) + ' m/s, ') + start.angle + '°', dort: root.Deney.DORT[i].split(' ')[0] }[tur];
      const landed = !flying && planar && i % 3 ? 0.95 : 0; // aynı yere düşen iki cismin adı üst üste binmesin
      label(b.name, tag + (tag && same ? '' : (tag ? ', ' : '') + root.Yazi.kisa(start.m) + ' kg'), on && compare && !(planar && !moving), 'center');
      if (planar) put(b.name, 0, 0, 0, flying && now.vy > 0 ? -rr - 0.7 : rr + 0.7 + landed);
      else { // düşey harekette ad, hız ve ivme yazıları topun dış yanında alt alta durur
        b.name.write(tag || root.Yazi.kisa(start.m) + ' kg', i ? 'left' : 'right');
        put(b.name, 0, 0, (i ? 1 : -1) * (flying ? rr + 1.5 : rr + 0.3), flying ? 1.45 : 0.5);
      }
    },

    // Okun ucundaki tutma halkasının yarıçapı (ölçek birimiyle); görünmüyorsa 0. Hız yazısı onun dışından başlar.
    knobRoom(i, S) {
      const t = this.el.components.tutma, k = i < 2 && t && t.knobs && t.knobs[i];
      return k && k.sprite.visible && k.size ? k.size * 0.5 / S : 0;
    },

    /* Gözlükte tutma halkasının örttüğü yazı halkanın dışına alınır (sayfada bunu declutter yapar). Yer, başın duruşuna
       değil gözden topa bakışa göre hesaplanır ve yazının kendisi taşınır; baş çevrilince yazı oynamaz. Seçilen yer, yazı
       orada okunduğu sürece korunur: öğrenci hafifçe sallandıkça yazı iki yer arasında gidip gelmez. */
    dodge(knob) {
      const angles = this.arcs.children.filter(o => o.home), { sim, eye } = this;
      for (const o of angles) o.position.copy(o.home);
      if (!this.el.is('vr-mode')) return;
      const [V, X, Y, Z] = this.look || (this.look = [0, 0, 0, 0].map(() => new AFRAME.THREE.Vector3())), first = this.balls[sim.focus];
      Z.copy(eye).sub(first.at).normalize(); X.set(Z.z, 0, -Z.x).normalize(); Y.crossVectors(Z, X); // X sağ, Y yukarı, Z toptan göze
      const see = p => { V.copy(p).sub(eye); const depth = -V.dot(Z); return [V.dot(X) / depth, -V.dot(Y) / depth, depth]; };
      const rings = knob.knobs.filter(k => k.sprite && k.sprite.visible).flatMap(k => { const [x, y, depth] = see(k.at); return depth > 0.05 ? ringBoxes(k.dirs, x, y, 0.46 * k.size / depth) : []; }); // ucu ucuna değen yazı yerinde kalır
      if (!rings.length) return;
      const taken = [], pair = [first, ...this.balls.filter(b => b !== first && b.on)];
      const list = ['vText', 'name', 'aText', 'vxText', 'vyText'].flatMap(n => pair.map(b => b[n])).filter(o => o.visible).concat(this.arcs.visible ? angles : [], knob.label.visible ? knob.label : []);
      for (const o of list) {
        const [x, y, depth] = see(o.position);
        if (depth < 0.05) continue;
        const h = o.scale.y / depth, w = o.scale.x * o.frac / depth, x0 = x - o.base * o.scale.x / depth, y0 = y - 0.4 * h, y1 = y + 0.4 * h, slip = o.slip || (o.slip = [0, 0]);
        const free = ([a, b], gap) => ![rings, taken].some(l => l.some(t => x0 + a - gap < t[2] && x0 + a + w + gap > t[0] && y0 + b - gap < t[3] && y1 + b + gap > t[1])), far = ([a, b]) => Math.abs(a) + Math.abs(b);
        let best = free([0, 0], GAP) ? [0, 0] : null;
        if (!best) for (const t of [...rings, ...taken]) for (const way of [[t[2] + GAP - x0, 0], [t[0] - GAP - x0 - w, 0], [0, t[3] + GAP - y0], [0, t[1] - GAP - y1]]) if (far(way) < (best ? far(best) : REACH) && free(way, 0.98 * GAP)) best = way;
        if (!free(slip, 0) || (best && far(slip) > far(best) + 0.025)) [slip[0], slip[1]] = best || [0, 0];
        o.position.addScaledVector(X, slip[0] * depth).addScaledVector(Y, -slip[1] * depth);
        taken.push([x0 + slip[0], y0 + slip[1], x0 + slip[0] + w, y1 + slip[1]]);
      }
    },

    /* Yazı düzeni: çakışan yazılardan önemsiz olan gizlenir, kenarda kesilen içeri çekilir.
       Önem sırası: hız, ad, ivme, bileşenler, açı, menzil ve tepe, önceki atış, cetvel. */
    declutter() {
      const cam = this.el.camera, B = this.balls;
      if (!cam || !this.world.visible) return;
      // VR'da ekran kenarı yoktur; yazılar göze göre açılarıyla karşılaştırılır.
      const vr = this.el.is('vr-mode'), f = vr ? { W: 2000, H: 2000 } : this.free(), i = vr ? { left: -1e6, right: -1e6, top: -1e6, bottom: -1e6 } : this.inset, px = vr ? 900 : f.H / 2 / Math.tan(cam.fov * RAD / 2), V = this.point || (this.point = new AFRAME.THREE.Vector3());
      const L = i.left + 6, R = f.W - i.right - 6, T = i.top + 6, D = f.H - i.bottom - 6;
      // Sayfanın sahne üstündeki yazıları; yerleri arada bir ölçülür.
      if (vr) this.boxes = [];
      else if (!this.boxes || (this.count = (this.count || 0) + 1) % 15 === 0) {
        const o = this.el.canvas.getBoundingClientRect();
        this.boxes = ['olcek', 'irtifa', 'mini', 'gizle', 'ipucu', 'acilis'].map(id => document.getElementById(id)).filter(e => e && e.offsetWidth && !e.classList.contains('sonuk')).map(e => { const b = e.getBoundingClientRect(); return [b.left - o.left, b.top - o.top, b.right - o.left, b.bottom - o.top]; });
      }
      const knob = this.el.components.tutma, rings = [], taken = this.boxes.slice(), screen = depth => { if (vr) V.set(V.x * px / depth / 1000, V.y * px / depth / 1000, 0); else V.applyMatrix4(cam.projectionMatrix); };
      // Tutma halkalarının ekranda kapladığı yer. Gözlükte halkadan kaçmayı dodge yapar.
      if (!vr && knob) for (const k of knob.knobs) if (k.sprite && k.sprite.visible) {
        V.copy(k.at).applyMatrix4(cam.matrixWorldInverse);
        const depth = -V.z, q = k.size / 2 * px / depth;
        if (depth < 0.05) continue;
        screen(depth);
        rings.push(...ringBoxes(k.dirs, (V.x + 1) / 2 * f.W, (1 - V.y) / 2 * f.H, q));
      }
      const pole = this.real.poleLabel, place = (o, fixed, ruler) => {
        if (!o.isSprite) return;
        const was = o.wait || 0; // gizlenen yazı, yeri bir süre boş kalınca geri gelir; art arda yanıp sönmez
        if (fixed) o.visible = true;
        if (o.baseY === undefined) o.baseY = o.center.y;
        if (!o.visible) { o.wait = 0; return; }
        (o === pole ? o.getWorldPosition(V) : V.copy(o.position)).applyMatrix4(cam.matrixWorldInverse);
        const depth = -V.z;
        if (depth < 0.05) return;
        screen(depth);
        const x = (V.x + 1) / 2 * f.W, y = (1 - V.y) / 2 * f.H, full = o.scale.x * px / depth, w = full * o.frac, h = o.scale.y * px / depth;
        let x0 = x - o.base * full, y0 = y - (1 - o.baseY) * h, dx = 0, dy = 0;
        if (ruler) { // cetvel sayısı çizgisinden ayrılmaz; sığmıyorsa hiç yazılmaz
          if (x0 < L || x0 + w > R || y0 < T || y0 + h > D) { o.visible = false; o.wait = was && CALM; return; }
        } else {
          if (x0 < L && x > L - w) dx = L - x0; else if (x0 + w > R && x < R + w) dx = R - x0 - w;
          if (fixed) { if (y0 < T && y > T - 2 * h) dy = T - y0; else if (y0 + h > D && y < D + 2 * h) dy = D - y0 - h; }
        }
        o.center.x = o.base - dx / full;
        o.center.y = o.baseY + dy / h;
        x0 += dx; y0 += dy;
        if (!ruler) for (const b of this.boxes) { // sayfanın sabit yazısına değen etiket onun altına iner, yer yoksa üstüne çıkar
          if (x0 > b[2] + 4 || x0 + w < b[0] - 4 || y0 + 0.9 * h < b[1] - 4 || y0 + 0.1 * h > b[3] + 4) continue;
          const down = b[3] + 4 - y0 - 0.1 * h, move = y0 + down + h < D ? down : b[1] - 4 - y0 - 0.9 * h;
          if (Math.abs(move) < (fixed ? 2 : 6) * h) { y0 += move; o.center.y += move / h; }
        }
        const hits = (list, x, y) => list.some(t => x < t[2] && x + w > t[0] && y + 0.1 * h < t[3] && y + 0.9 * h > t[1]);
        if (!ruler && hits(rings, x0, y0)) { // halkanın örttüğü yazı en kısa yoldan dışına çekilir
          let best = null;
          for (const t of rings) for (const [a, b] of [[t[2] + 1 - x0, 0], [t[0] - 1 - x0 - w, 0], [0, t[3] + 1 - y0 - 0.1 * h], [0, t[1] - 1 - y0 - 0.9 * h]]) {
            const x = x0 + a, y = y0 + b, far = Math.abs(a) + Math.abs(b);
            if (far < (best ? best[2] : 4 * h) && x >= L && x + w <= R && y >= T && y + h <= D && !hits(rings, x, y) && !hits(taken, x, y)) best = [a, b, far];
          }
          if (best) { x0 += best[0]; y0 += best[1]; o.center.x -= best[0] / full; o.center.y += best[1] / h; }
        }
        const r = [x0, y0 + 0.1 * h, x0 + w, y0 + 0.9 * h], over = hits(taken, x0, y0) || (ruler && hits(rings, x0, y0));
        o.wait = over ? CALM : Math.max(0, was - 1);
        if (o.wait) o.visible = false; else taken.push(r);
      };
      const k = this.sim.focus, pair = [B[k], ...B.filter(b => b.i !== k && b.on)], { marks, radius } = this.anlar;
      for (const n of ['vText', 'name', 'aText', 'vxText', 'vyText']) for (const b of pair) place(b[n]);
      const group = (g, ruler) => { if (g.visible) g.children.forEach(o => place(o, true, ruler)); };
      group(this.arcs);
      marks.forEach(m => place(m.letter));
      place(radius);
      for (const b of pair) { group(b.path.landing); group(b.path.apex); }
      if (this.hasOld) { group(this.old.landing); group(this.old.apex); }
      // Cetvel sayısı topun üstüne binmesin.
      for (const b of pair) if (b.ball.visible) {
        V.copy(b.ball.position).applyMatrix4(cam.matrixWorldInverse);
        const depth = -V.z, q = b.r * px / depth + 3;
        if (depth < 0.05) continue;
        screen(depth);
        const x = (V.x + 1) / 2 * f.W, y = (1 - V.y) / 2 * f.H;
        taken.push([x - q, y - q, x + q, y + q]);
      }
      if (knob) place(knob.label);
      if (this.view === 'yakin') place(pole, true);
      group(this.ruler, true);
    },

    // Yere değen cisim: toz, çukur ve ses. Zaman geri sarılınca iz kalkar.
    contact(b, running) {
      const { sim } = this, D = sim.duration(b.i), down = b.on && sim.state !== 'hazir' && sim.t >= D;
      if (down === b.down) return;
      b.down = down;
      if (!down) { this.real.clearImpact(b.i); return; }
      const end = sim.at(D, b.i), x = b.x0 + (sim.planar ? end.x : 0);
      if (running) {
        this.real.impact(b.i, x, b.z0, b.mass, end.speed, sim.g);
        if (root.Kumanda && end.speed) root.Kumanda.pulseAll(Math.min(0.7, 0.15 + 0.02 * end.speed), 70);
        root.Ses.impact(b.mass, end.speed, Math.hypot(x - this.eye.x, this.eye.y, b.z0 - this.eye.z), sim.params.gravity);
      } else this.real.crater(b.i, x, b.z0, 0.12);
    },

    tick(time, delta) {
      const f = this.free(), { sim } = this, running = sim.state === 'calisiyor', started = sim.t === 0;
      if (f.W + 'x' + f.H !== this.lastSize) this.layout();
      // Sekme arka plandayken biriken uzun süreyi tek karede atlatma.
      const seconds = Math.min(delta, 250) / 1000;
      const knob = this.el.components.tutma;
      if (knob) { if (knob.held && running) knob.end(); knob.apply(); }
      sim.step(seconds);
      if (running && started && sim.t > 0) { root.Ses.launch(sim.launch(0).v0, sim.params.gravity, sim.params.h); if (root.Kumanda) root.Kumanda.pulseAll(0.9, 90); }
      this.locate();
      this.balls.forEach(b => this.contact(b, running));
      this.real.blow(seconds * sim.params.rate);
      sim.emit('tick');
    }
  });

  /* Gözlem noktası.
     yan: deneyin çevresinde dönülür, tekerlekle yaklaşılır.
     yakin ve dusus: öğrenci ayaktadır; çevresine bakar, W A S D ile veya yere dokunarak yürür. Atış sürerken bakış topu
     kendiliğinden izler, öğrenci sürükleyince bırakır.
     top: kamera topla birlikte gider.
     VR'da bakış yönünü ve göz yüksekliğini gözlük verir. */
  AFRAME.registerComponent('gozlem-noktasi', {
    init() {
      this.fit = 30; // yandan bakışta deneyin sığdığı uzaklık (m)
      this.orbit = { yaw: root.deney.planar ? 0.14 : 0.24, pitch: -0.04, zoom: 1 };
      this.look = { yaw: 0, pitch: 0, zoom: 1, free: false };
      this.queue = []; this.dark = 0; this.local = { x: 0, y: EYE, z: 0, yaw: 0 }; this.front = 0; this.raise = 0;
      const THREE = AFRAME.THREE, haze = new THREE.MeshBasicMaterial({ color: PUS.dunya, transparent: true, opacity: 0, depthTest: false, depthWrite: false, side: THREE.BackSide });
      /* VR'da yer değişirken inen pus. Siyah değildir: aydınlık sahada siyah bir an, görüntü bozuldu sanılır.
         Bütün dünyayı örter ama elden ve panelden önce çizilir; öğrenci elini ve panelini görmeyi sürdürür. */
      this.lid = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), haze);
      this.lid.renderOrder = 19; this.lid.visible = false; this.lid.frustumCulled = false;
      this.foot = root.Tutma.spot(); this.foot.scale.setScalar(2.6); // yüksekten bakarken ayak altındaki halka
      this.el.object3D.add(this.lid, this.foot);
      this.spot = root.Tutma.spot();
      this.el.sceneEl.object3D.add(this.spot);
      this.el.sceneEl.addEventListener('enter-vr', () => {
        this.frames = 0; this.rig = null; this.goal = null; this.spot.visible = false; this.dark = 1; this.raise = 0; // sahne yerleşene kadar pus kalkmaz
        const space = this.el.sceneEl.renderer.xr.getReferenceSpace(); // gözlükte görünüm ortalanınca saha da yeniden kurulur
        if (space && space.addEventListener) space.addEventListener('reset', () => { this.rig = null; });
      });
      this.el.sceneEl.addEventListener('exit-vr', () => { this.lid.visible = this.foot.visible = false; this.queue = []; this.dark = 0; this.lens = null; this.view = null; this.now = null; this.scene().walk = { x: 0, z: 0 }; });
      this.keys = new Set();
      this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const ready = () => this.listen(this.el.sceneEl.canvas);
      if (this.el.sceneEl.canvas) ready();
      else this.el.sceneEl.addEventListener('render-target-loaded', ready);
      root.deney.onChange(what => { if (what === 'state' && root.deney.t === 0) this.look.free = false; });
    },
    scene() { return this.el.sceneEl.components['atis-sahnesi']; },

    listen(c) {
      c.style.touchAction = 'none';
      const pointers = new Map();
      const spread = () => { const [p, q] = [...pointers.values()]; return Math.hypot(p[0] - q[0], p[1] - q[1]); };
      const zoomBy = k => {
        if (this.scene().near) this.look.zoom = clamp(this.look.zoom * k, 0.3, 1.25);
        // Yandan bakarken uzaklaşma atmosfer sınırına kadar sürer; ilerledikçe hızlanır.
        else { const z = this.orbit.zoom; this.orbit.zoom = clamp(z * (z > 1.8 || (z > 1.7 && k > 1) ? k ** 3 : k), 0.35, Math.max(1.8, 2.8 * root.Fizik.LIMIT / this.fit)); }
      };
      const T = () => this.el.sceneEl.components.tutma;
      c.addEventListener('pointerdown', e => {
        if (document.activeElement) document.activeElement.blur();
        pointers.set(e.pointerId, [e.clientX, e.clientY]); c.setPointerCapture(e.pointerId);
        this.tap = pointers.size === 1 && !e.button ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null;
        // Okun ucu veya yükseklik halkası tutulduysa bakış değil, değer değişir.
        const ray = T().screenRay(e.clientX, e.clientY), id = this.tap && T().pick(ray);
        if (id) { T().hover(id); T().start(id, ray, e.clientY); this.pull = e.pointerId; this.tap = null; this.goal = null; c.dispatchEvent(new CustomEvent('tutuldu', { bubbles: true })); }
      });
      c.addEventListener('pointermove', e => {
        const last = pointers.get(e.pointerId);
        if (!last) {
          if (e.pointerType !== 'mouse') return;
          const id = T().pick(T().screenRay(e.clientX, e.clientY));
          T().hover(id); c.style.cursor = id ? 'pointer' : '';
          return;
        }
        if (this.pull === e.pointerId) { T().move(T().screenRay(e.clientX, e.clientY), e.clientY); return; }
        if (this.tap && Math.hypot(e.clientX - this.tap.x, e.clientY - this.tap.y) > 6) this.tap = null;
        const before = pointers.size === 2 ? spread() : 0;
        pointers.set(e.pointerId, [e.clientX, e.clientY]);
        // İki parmak yaklaştırır, tek parmak veya fare çevirir.
        if (before) { zoomBy(before / Math.max(1, spread())); return; }
        if (pointers.size > 1 || this.tap) return;
        const dx = e.clientX - last[0], dy = e.clientY - last[1], { look, orbit } = this;
        if (this.scene().near) { // yerinde durup çevreye bakma: görüntü parmağı izler
          const speed = 0.0032 * look.zoom;
          look.free = true;
          look.yaw = turn(look.yaw + dx * speed);
          look.pitch = clamp(look.pitch + dy * speed, -1.45, 1.45);
        } else {
          orbit.yaw = clamp(orbit.yaw - dx * 0.006, -1.3, 1.3);
          orbit.pitch = clamp(orbit.pitch + dy * 0.005, -0.3, 1.2);
        }
        c.dispatchEvent(new CustomEvent('bakildi', { bubbles: true }));
      });
      const end = e => {
        pointers.delete(e.pointerId);
        if (this.pull === e.pointerId) { this.pull = null; T().end(); if (e.pointerType !== 'mouse') T().hover(null); }
        else if (e.type === 'pointerup' && this.tap && e.timeStamp - this.tap.t < 350) { // yere dokununca oraya yürünür
          const p = this.scene().groundAt(T().screenRay(e.clientX, e.clientY), 60);
          if (p) this.goTo(p);
        }
        this.tap = null;
      };
      c.addEventListener('pointerup', end);
      c.addEventListener('pointercancel', end);
      c.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(e.deltaY * 0.001)); }, { passive: false });
      c.addEventListener('dblclick', () => this.home());
      const MOVES = { KeyW: 'ileri', ArrowUp: 'ileri', KeyS: 'geri', ArrowDown: 'geri', KeyA: 'sol', ArrowLeft: 'sol', KeyD: 'sag', ArrowRight: 'sag',
        ShiftLeft: 'kos', ShiftRight: 'kos' };
      addEventListener('keydown', e => {
        if (!MOVES[e.code] || e.ctrlKey || e.metaKey || e.altKey || (e.target.closest && e.target.closest('input, select, textarea, [role=tab]'))) return;
        if (e.code.startsWith('Arrow') && this.scene().near) e.preventDefault();
        this.keys.add(MOVES[e.code]);
      });
      addEventListener('keyup', e => this.keys.delete(MOVES[e.code]));
      addEventListener('blur', () => this.keys.clear());
    },
    // Bakışı ilk hâline döndürür.
    home() {
      Object.assign(this.orbit, { yaw: root.deney.planar ? 0.14 : 0.24, pitch: -0.04, zoom: 1 });
      Object.assign(this.look, { zoom: 1, free: false });
      this.goal = null;
      this.scene().walk = { x: 0, z: 0 };
      this.scene().layout();
    },

    step(seconds) {
      const s = this.scene(), k = this.keys, f = (k.has('ileri') ? 1 : 0) - (k.has('geri') ? 1 : 0), r = (k.has('sag') ? 1 : 0) - (k.has('sol') ? 1 : 0);
      this.spot.visible = !!this.goal;
      if (!s.near || s.view === 'top') { this.goal = null; return; }
      if (f || r) this.goal = null;
      else if (this.goal) {
        const dx = this.goal.x - s.stand.x, dz = this.goal.z - s.stand.z, d = Math.hypot(dx, dz), go = Math.max(1.6, d * 3) * seconds, k = Math.min(1, go / Math.max(d, 1e-6));
        this.spot.position.set(this.goal.x, s.stand.y + 0.02, this.goal.z);
        const x = s.stand.x + dx * k, z = s.stand.z + dz * k, free = s.canWalk(x, z);
        if (free) { s.walk.x += dx * k; s.walk.z += dz * k; }
        if (!free || k === 1) this.goal = null;
        this.look.free = this.look.free || root.deney.state === 'hazir';
        s.layout();
        return;
      }
      if (!f && !r) return;
      const v = (k.has('kos') ? 7 : 2.4) * seconds / Math.hypot(f, r), sin = Math.sin(this.look.yaw), cos = Math.cos(this.look.yaw);
      const dx = (-sin * f + cos * r) * v, dz = (-cos * f - sin * r) * v;
      if (s.canWalk(s.stand.x + dx, s.stand.z)) s.walk.x += dx;
      if (s.canWalk(s.stand.x, s.stand.z + dz)) s.walk.z += dz;
      this.look.free = this.look.free || root.deney.state === 'hazir';
      s.layout();
    },

    // Gösterilen yere git: bilgisayarda yürüyerek, VR'da kısa bir kararmayla.
    goTo(p) {
      const s = this.scene();
      if (!this.el.sceneEl.is('vr-mode')) { this.goal = { x: p.x, z: p.z }; return; }
      this.blink(() => { s.walk.x += p.x - s.stand.x; s.walk.z += p.z - s.stand.z; s.layout(); this.rig = { ...this.target(), key: this.rig && this.rig.key }; this.recenter(this.rig, this.el.object3D.rotation.y); });
    },

    // ---- VR ----
    // fn'i görüntü kararınca çalıştırır; bilgisayarda beklemeden.
    blink(fn) { if (this.el.sceneEl.is('vr-mode')) this.queue.push(fn); else fn(); },
    // Başın, durulan yere göre konumu ve yönü
    head() { return this.local; },
    // Öğrencinin duracağı yer. Yandan bakışta deneyin karşısı; büyük atışta biraz yüksekten bakılır.
    target() {
      const s = this.scene(), { left, right, distance } = s.frame;
      return s.view === 'yan' ? { x: (left + right) / 2, y: s.sim.maxHeight > 60 ? 0.2 * s.sim.maxHeight : 0, z: distance, yaw: 0 } : s.stand;
    },
    /* Baş tam t noktasına gelecek biçimde yeri kaydırır; odada nerede durulduğu fark etmez. yaw verilmezse deney,
       öğrencinin odadaki ön yönüne (front) kurulur. Ön yön VR açılırken belirlenir ve panele dönüp düğmeye basmakla
       değişmez; yoksa her değişiklikte biraz daha dönülür, panel de deneyin önüne gelirdi. */
    recenter(t, yaw = t.yaw - this.front) {
      const h = this.local, o = this.el.object3D, cos = Math.cos(yaw), sin = Math.sin(yaw);
      o.rotation.set(0, yaw, 0);
      o.position.set(t.x - (h.x * cos + h.z * sin), t.y + this.raise, t.z - (h.z * cos - h.x * sin));
    },
    /* Gözlüğü oturarak takan öğrencinin gözü yaklaşık 1,2 metrededir: kumanda kutusu fırlatıcıyı örter, korkuluk göz
       hizasında kalır. Saha o kadar alçaltılır ki ayakta duruyormuş gibi görsün; eli ve paneli kendisiyle gelir. Sonradan
       oturunca veya kalkınca da değişir; bir şeye bakmak için kısa süre eğilmek oturmak sayılmaz. */
    posture(seconds) {
      const low = this.local.y < (this.raise ? 1.45 : 1.33), fit = () => { this.raise = low ? EYE - this.local.y : 0; };
      if (!this.rig) { fit(); this.odd = 0; return; }
      this.odd = low === !!this.raise ? 0 : (this.odd || 0) + seconds;
      if (this.odd < (low ? 4 : 1.5) || this.queue.length || this.scene().hold) return;
      this.odd = 0;
      this.blink(fit);
    },
    // Çubukla dönüş: baş olduğu yerde kalır.
    snap(deg) {
      const o = this.el.object3D, e = this.scene().eye;
      this.recenter({ x: e.x, y: o.position.y - this.raise, z: e.z }, o.rotation.y + deg * RAD);
    },
    inVR(seconds) {
      const s = this.scene(), cam = this.el.sceneEl.camera, o = this.el.object3D, THREE = AFRAME.THREE;
      if (cam.view) cam.clearViewOffset();
      if (cam.near !== 0.05) { cam.near = 0.05; cam.updateProjectionMatrix(); }
      if (s.view === 'top') s.setView('yakin'); // topla birlikte uçmak VR'da baş döndürür
      o.updateWorldMatrix(true, false);
      const m = o.matrixWorld.clone().invert().multiply(cam.matrixWorld), p = new THREE.Vector3().setFromMatrixPosition(m), d = new THREE.Vector3(0, 0, -1).transformDirection(m);
      this.local = { x: p.x, y: p.y, z: p.z, yaw: Math.atan2(-d.x, -d.z) };
      this.frames = (this.frames || 0) + 1;

      // Pus: önce iner, sırada bekleyen değişiklik yapılır, sonra kalkar.
      if (this.queue.length) { this.dark = Math.min(1, this.dark + seconds / 0.16); if (this.dark === 1) this.queue.splice(0).forEach(f => f()); }
      else if (this.frames > 24) this.dark = Math.max(0, this.dark - Math.min(seconds, 0.03) / 0.38); // takılan kareden sonra birden açılmaz
      this.lid.visible = this.dark > 0; this.lid.material.color.set(PUS[s.sim.params.gravity]); this.lid.material.opacity = this.dark * this.dark * (3 - 2 * this.dark); this.lid.position.copy(p);

      const t = this.target(), key = s.view + s.sim.params.tur, panel = this.el.querySelector('[vr-panel]').components['vr-panel'];
      if (this.frames > 3) this.posture(seconds);
      if (this.frames > 3 && (!this.rig || this.rig.key !== key)) { // VR açıldı, bakış yeri veya atış türü değişti
        if (!this.rig) panel.place(); // paneli yana koyar, bakılan yönü ön yön yapar
        this.recenter(t); this.rig = { ...t, key }; this.still = 0;
      } else if (this.rig) {
        const side = s.view === 'yan';
        o.position.y = (side ? this.rig.y : t.y) + this.raise;
        /* Menzil değişince duracağı yer de değişir. Küçük değişiklikte öğrenci yerinde kalır, deney yine görüşün
           içindedir; büyük değişiklikte, değer çekilirken değil durulunca, bir kez yeni yere geçilir. */
        const off = Math.hypot(t.x - this.rig.x, t.z - this.rig.z) + Math.abs(t.y - this.rig.y) * side, far = Math.hypot(t.x, t.z);
        if (off < (side ? 0.22 * Math.max(VR_DISTANCE, far) : 1.2 + 0.03 * far)) this.still = 0;
        else if (!this.queue.length && !s.hold) {
          const at = [t.x, t.z].join(); this.still = at === this.aimed ? this.still + seconds : 0; this.aimed = at;
          if (this.still > 0.7) this.blink(() => { const n = this.target(); this.recenter(n, o.rotation.y); this.rig = { ...n, key }; });
        }
      }
      const yaw = o.rotation.y, cos = Math.cos(yaw), sin = Math.sin(yaw), h = this.local;
      s.eye.set(o.position.x + h.x * cos + h.z * sin, o.position.y + h.y, o.position.z + h.z * cos - h.x * sin);
      // Yazıların sağı ve solu, gözden topa bakışa göredir; baş çevrilince yazılar oynamaz.
      const b = s.balls[s.sim.focus].at, bx = b.x - s.eye.x, bz = b.z - s.eye.z, L = Math.hypot(bx, bz) || 1;
      s.right.set(-bz / L, 0, bx / L); s.up.set(0, 1, 0);
      this.foot.visible = s.view === 'yan' && t.y > 0; this.foot.position.set(h.x, -this.raise, h.z);
      s.world.visible = true; s.pin.visible = false; s.lift = 0;
      if (!s.ruler.visible) { s.ruler.visible = true; s.old.show(true); }
      s.real.follow(s.eye, t.y === 0 && s.view !== 'yan', s.view === 'yan' ? { x: s.sim.maxRange / 2, z: 0 } : { x: s.eye.x, z: s.eye.z });
      // Öğrencinin yeri bu karede değiştiyse yazılar (declutter) yeni yere göre karşılaştırılsın.
      o.updateWorldMatrix(true, false); cam.matrixWorld.multiplyMatrices(o.matrixWorld, m); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    },

    // Topu izleyen bakış: atılan (veya hâlâ havada olan) cisme döner.
    aimAt(eye, seconds, base) {
      const { look } = this, { sim, balls } = this.scene();
      if (look.free) return;
      let goal = base;
      if (sim.state !== 'hazir') {
        const p = (balls.find(q => q.on && sim.t < sim.duration(q.i)) || balls[0]).at;
        const flat = Math.hypot(p.x - eye.x, p.z - eye.z);
        goal = { yaw: Math.atan2(eye.x - p.x, eye.z - p.z), pitch: clamp(Math.atan2(p.y - eye.y, flat), -1.3, 1.35) };
      }
      const k = 1 - Math.exp(-seconds * (sim.state === 'hazir' ? 5 : 9));
      look.yaw = turn(look.yaw + turn(goal.yaw - look.yaw) * k);
      look.pitch += (goal.pitch - look.pitch) * k;
    },

    // Bakış yerinin istediği kamera: yer, yön ve görüş açısı
    pose(seconds) {
      const s = this.scene(), { sim } = s, f = s.free(), { orbit, look } = this;
      if (s.view === 'yan') {
        if (s.hold && this.kept) return this.kept; // ok çekilirken kadraj yerinde kalır
        const { left, right, top, bottom } = s.frame, tan = Math.tan(22.5 * RAD), tv = tan * f.h / f.H, th = tan * f.w / f.H;
        // Uzaklık ve menzil yazıları şeridin ön kenarındadır; göze daha yakın oldukları için ekranda dışa kayar.
        const over = sim.maxRange - (left + right) / 2, y0 = 0.14, LANE = s.edge();
        const labels = sim.planar ? (over * Math.cos(y0) - LANE * Math.sin(y0) + 2.2 * s.scale) / th + over * Math.sin(y0) + LANE * Math.cos(y0) : 0;
        // Yüksekten atışta tutma halkaları, sayfanın üst köşelerindeki yazıların (ölçek, yükseklik) altında durur.
        const { h } = sim.params, room = f.W > 980 ? Math.min((h < 100 ? 72 : 96) / f.h, 0.25) : 0;
        // Menzil yazısı zemin çizgisinin altında, kadrajın içinde kalmalı.
        const below = sim.planar ? (sim.params.compare ? 2.8 : 1.75) * s.scale / (0.45 * tv) + LANE : 0;
        const fit = Math.max((top - bottom) / 2 / tv, (h - bottom) / 2 / tv / (1 - room), (right - left) / 2 / th, labels, below, 5.6) * 1.03, dist = fit * orbit.zoom, half = fit * tv;
        this.fit = fit;
        // Çok uzaklaşınca göz yükselir ve atış yerine yukarıdan bakar.
        const far = clamp(Math.log(orbit.zoom / 1.8) / Math.log(12), 0, 1), climb = orbit.pitch + 0.4 * far * far * (3 - 2 * far);
        const cy = mix(Math.max(top - half, h - half * (1 - 2 * room), half * 0.52), 0, far); // zemin çizgisi alt dörtte bire gelir, üstte gökyüzü kalır
        return this.kept = { x: (left + right) / 2 + Math.sin(orbit.yaw) * Math.cos(climb) * dist, y: Math.max(1.2, cy + Math.sin(climb) * dist),
          z: Math.cos(orbit.yaw) * Math.cos(climb) * dist, yaw: orbit.yaw, pitch: -climb, fov: 45, ground: dist < 25, dist };
      }
      // Dar ekranda görüş açısı büyür ki düzenek de topun yolu da kadraja girsin.
      const wide = clamp(Math.max(Math.tan(FOV * RAD / 2), 0.5 * f.H / f.w), 0.4, 0.9), fov = 2 * Math.atan(wide * look.zoom) / RAD;
      if (s.view === 'top') {
        const p = s.balls[sim.focus].at, off = sim.planar ? [-3, 0.95, 1.7] : [0.9, 0.55, 3.3];
        const x = p.x + off[0], y = Math.max(0.9, p.y + off[1]), z = p.z + off[2], aim = sim.planar ? [p.x + 2.5, p.y, p.z - 0.4] : [p.x + 0.1, p.y, p.z];
        const yaw = Math.atan2(x - aim[0], z - aim[2]), pitch = Math.atan2(aim[1] - y, Math.hypot(x - aim[0], z - aim[2]));
        if (!look.free) { look.yaw = yaw; look.pitch = pitch; }
        return { x, y, z, yaw: look.yaw, pitch: look.pitch, fov, ground: y < 12 };
      }
      const st = s.stand, eye = { x: st.x, y: st.y + EYE, z: st.z };
      /* Kuledeyken top döşemenin altına inince öğrenci korkuluğa yaklaşıp aşağı eğilir;
         yoksa döşeme topu gizler. Kendisi yürüdüyse yerinde kalır. */
      const now = sim.watched, still = !s.walk.x && !s.walk.z;
      const over = s.view === 'yakin' && st.y > 0 && still && sim.state !== 'hazir' && now.vy <= 0 && now.y < st.y + 1.6 ? 1 : 0;
      this.lean = (this.lean || 0) + (over - (this.lean || 0)) * (1 - Math.exp(-seconds * (over ? 6 : 3)));
      const k = this.lean, edge = root.Ortam.DECK.x1;
      eye.x = mix(eye.x, edge + 0.2, k); eye.z = mix(eye.z, sim.planar ? 2.2 : 1.3, k); eye.y = mix(eye.y, st.y + 1.5, k);
      this.aimAt(eye, seconds, st);
      return { ...eye, yaw: look.yaw, pitch: look.pitch, fov, ground: st.y === 0 };
    },

    /* Yükseklik değişince öğrenci döşemeyle birlikte yükselir: yer altından uzaklaşır, bulutların içinden
       geçilir. Hız yükseklikle artar, 100 km birkaç saniye sürer. Görünen yüksekliğin gerçeğinden farkını
       verir; deney baştan yeni yüksekliktedir. */
    rise(seconds) {
      const s = this.scene(), h = s.stand.y, u = this.up || (this.up = { x: 0, v: 0, at: '' }), goal = Math.log(h + 30), at = s.view + s.sim.params.gravity;
      if (s.view !== 'yakin' || this.calm || u.at !== at) { Object.assign(u, { x: goal, v: 0, at }); return 0; }
      const fast = s.sim.state === 'hazir' ? 1 : 5, want = clamp(2.6 * fast * (goal - u.x), -2.8 * fast, 1.7 * fast);
      u.v += clamp(want - u.v, -7 * fast * seconds, (u.v < 0 ? 7 : 1.5) * fast * seconds);
      u.x += u.v * seconds;
      if (Math.abs(goal - u.x) < 4e-4 && Math.abs(u.v) < 0.01) { u.x = goal; u.v = 0; return 0; }
      return Math.exp(u.x) - 30 - h;
    },

    tick(time, delta) {
      const s = this.scene(), el = this.el.sceneEl, cam = el.camera, o = this.el.object3D;
      if (!s || !s.frame || !cam) return;
      const seconds = Math.min(delta, 100) / 1000;
      o.rotation.order = 'YXZ';
      if (el.is('vr-mode')) { this.inVR(seconds); s.present(); return; }
      if (this.focus !== s.sim.focus) { // birinci top yere değdi, ikincisi izleniyor
        this.focus = s.sim.focus;
        if (s.view === 'top' && this.now && !this.calm) { this.from = this.now; this.k = 0; }
      }
      if (this.view !== s.view) { // bakış yeri değişti: kamera yeni yerine yumuşakça gider
        this.view = s.view;
        Object.assign(this.look, { yaw: s.stand.yaw, pitch: s.stand.pitch, zoom: 1, free: false });
        if (this.now && !this.calm) { this.from = this.now; this.k = 0; }
      }
      this.step(seconds);
      const goal = this.pose(seconds);
      let p = goal;
      const blend = (a, k) => ({ x: mix(a.x, goal.x, k), y: mix(a.y, goal.y, k), z: mix(a.z, goal.z, k), yaw: a.yaw + turn(goal.yaw - a.yaw) * k,
        pitch: mix(a.pitch, goal.pitch, k), fov: mix(a.fov, goal.fov, k), ground: goal.ground, dist: goal.dist });
      if (this.from) {
        this.k = Math.min(1, this.k + seconds / 0.9);
        p = blend(this.from, this.k * this.k * (3 - 2 * this.k));
        if (this.k === 1) this.from = null;
      } else if (this.now && s.view === 'yan' && !this.calm) p = blend(this.now, 1 - Math.exp(-seconds * 12));
      this.now = p;
      o.position.set(p.x, p.y, p.z);
      o.rotation.set(p.pitch, p.yaw, 0);
      s.eye.copy(o.position);
      s.right.set(Math.cos(p.yaw), 0, -Math.sin(p.yaw));
      s.up.set(Math.sin(p.yaw) * Math.sin(p.pitch), Math.cos(p.pitch), Math.cos(p.yaw) * Math.sin(p.pitch));

      // Görüntünün ortası, panellerin arasında kalan boş alanın ortasına kaydırılır.
      const f = s.free(), i = s.inset, off = this.off || (this.off = { x: (i.right - i.left) / 2, y: (i.bottom - i.top) / 2 });
      const glide = this.calm ? 1 : 1 - Math.exp(-seconds * 11); // panel açılıp kapanınca görüntü sıçramaz, kayar
      off.x += ((i.right - i.left) / 2 - off.x) * glide; off.y += ((i.bottom - i.top) / 2 - off.y) * glide;
      const ox = Math.round(off.x), oy = Math.round(off.y);
      const near = this.from || !p.dist ? 0.05 : Math.max(0.05, p.dist * 1e-3);
      const key = [f.W, f.H, ox, oy, p.fov.toFixed(3), near.toPrecision(2)].join();
      if (key !== this.lens || !cam.view) {
        this.lens = key;
        cam.fov = p.fov; cam.near = near;
        cam.setViewOffset(f.W, f.H, ox, oy, f.W, f.H);
      }
      // Çok uzaktan deney tek nokta kalır; yerini bir etiket gösterir.
      const afar = !!p.dist && this.orbit.zoom >= 9;
      s.world.visible = !afar; s.pin.visible = afar;
      if (afar) s.pin.setSize(0.034 * p.dist);
      const lift = s.lift = this.rise(seconds), apart = Math.abs(lift) > 1;
      if (!apart !== s.ruler.visible) { s.ruler.visible = !apart; s.old.show(!apart); } // yerdeki çizgi ve sayılar yer oturunca görünür; topun yolu döşemeden başlar, hep görünür
      s.real.follow(s.eye, p.ground && p.y < 14, s.view === 'yan' ? { x: s.sim.maxRange / 2, z: 0 } : { x: s.eye.x, z: s.eye.z }, lift);
      cam.updateWorldMatrix(true, false);
      s.present();
    }
  });

  root.Sahne = { COLORS, INKS, A_SCALE };
})(self);
