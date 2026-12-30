/* vr-panel.js: VR'daki kontrol paneli. Öğrencinin kolunun ucunda duran bir saha tabletidir: atış türü, gezegen,
   değerler, bakış yeri, ölçümler ve grafikler. Parmakla dokunularak veya uzaktan ışınla kullanılır; altındaki
   koldan tutulup istenen yere taşınır ve orada kalır. Ekranı tek bir tuvaldir, düğmelerin yeri çizilirken
   kaydedilir. Bilgisayarda görmek için adrese ?panel=1 eklenir. */
(function (root) {
  const W = 1280, H = 990, SIZE = 0.56;      // tuval (piksel) ve ekranın genişliği (m)
  const LIVE = { x: 756, y: 194, w: 512, h: 676 }; // atış sürerken değişen bölüm: ölçümler ve grafikler (piksel)
  const SPOT = { a: -46, d: 0.64, y: -0.36 }; // ilk yeri: önden sağa açı (°), yatay uzaklık (m), gözden aşağı (m)
  const EDGE = 0.017, BAR = { w: 0.2, h: 0.03, y: 0.05 }; // çerçeve ve tutma kolu (m); y: kolun ekranın altına uzaklığı
  const RAD = Math.PI / 180, TALL = SIZE * H / W, TAB = [0.2, 0.05];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), turn = a => Math.atan2(Math.sin(a), Math.cos(a));
  const C = { zemin: '#161c1a', kat: '#252d2a', kat2: '#36403c', ink: '#eef2ee', soft: '#bac5be', sari: '#f2c230', koyu: '#1b1a10', acik: '#f3f1e6', c1: '#4a96f0', c2: '#ef7a45' };
  const TUR = [['serbest', 'Serbest düşme'], ['dusey', 'Düşey atış'], ['yatay', 'Yatay atış'], ['egik', 'Eğik atış']];
  const YER = [['dunya', 'Dünya'], ['mars', 'Mars'], ['ay', 'Ay']], HIZ = [[0.25, '×0,25'], [0.5, '×0,5'], [1, 'Gerçek hız'], [5, '×5'], [20, '×20']];
  const HAZIR = [[20, '20 m'], [1000, '1 km'], [10000, '10 km'], [40000, '40 km'], [100000, '100 km']];

  AFRAME.registerComponent('vr-panel', {
    init() {
      const THREE = AFRAME.THREE;
      this.sim = root.deney; this.who = 0; this.items = []; this.marks = [null, null]; this.shown = true;
      this.canvas = document.createElement('canvas'); this.canvas.width = W; this.canvas.height = H;
      this.map = new THREE.CanvasTexture(this.canvas);
      this.map.colorSpace = THREE.SRGBColorSpace; this.map.anisotropy = 8; this.map.generateMipmaps = true; this.map.minFilter = THREE.LinearMipmapLinearFilter;
      const { onde } = root.Eller;
      this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, TALL), onde(new THREE.MeshBasicMaterial({ map: this.map, transparent: true })));
      this.mesh.renderOrder = 21;
      /* Ölçümler ve grafikler ayrı, küçük bir tuvaldedir. Atış sürerken saniyede 12 kez yalnızca o yenilenir;
         bütün paneli yeniden göndermek gözlükte kareleri geciktirir. */
      this.side = document.createElement('canvas'); this.side.width = LIVE.w; this.side.height = LIVE.h;
      this.sideMap = this.map.clone(); this.sideMap.source = new THREE.Source(this.side);
      this.live = new THREE.Mesh(new THREE.PlaneGeometry(SIZE * LIVE.w / W, SIZE * LIVE.h / W), onde(new THREE.MeshBasicMaterial({ map: this.sideMap, transparent: true })));
      this.live.renderOrder = 22; this.live.position.set(SIZE * ((LIVE.x + LIVE.w / 2) / W - 0.5), SIZE * (H / 2 - LIVE.y - LIVE.h / 2) / W, 0.0004);
      this.body = this.build();
      this.body.add(this.mesh, this.live);
      this.el.setObject3D('mesh', this.body);
      // Panel kapalıyken yerinde kalan küçük düğme: çıplak elle kullanan öğrencinin B tuşu yoktur.
      const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 512; c.height = 128;
      g.fillStyle = C.zemin; g.beginPath(); g.roundRect(0, 0, 512, 128, 40); g.fill();
      g.fillStyle = C.sari; g.font = `700 54px ${root.Yazi.FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Paneli aç', 256, 66);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      this.tab = new THREE.Mesh(new THREE.PlaneGeometry(TAB[0], TAB[1]), onde(new THREE.MeshBasicMaterial({ map: t, transparent: true })));
      this.tab.renderOrder = 20; this.tab.visible = false;
      this.el.setObject3D('sekme', this.tab);
      this.forced = new URLSearchParams(location.search).has('panel');
      this.sim.onChange(what => { if (what !== 'tick') this.dirty = true; });
      this.last = 0; this.dirty = true;
      this.el.object3D.visible = false;
    },
    scene() { return this.el.sceneEl.components['atis-sahnesi']; },
    eye() { return this.el.parentEl.components['gozlem-noktasi']; },

    // Tabletin gövdesi: lastik çerçeve, köşe tamponları ve altındaki tutma kolu
    build() {
      const THREE = AFRAME.THREE, { onde } = root.Eller, g = new THREE.Group(), w = SIZE + 2 * EDGE, h = TALL + 2 * EDGE, r = 0.032;
      const coat = (color, roughness, metalness = 0) => onde(new THREE.MeshStandardMaterial({ color, roughness, metalness, transparent: true }));
      const add = (geometry, material, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geometry, material); m.position.set(x, y, z); m.renderOrder = 20; g.add(m); return m; };
      const plate = (w, h, r) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5); return s; };
      const solid = (shape, depth, bevel) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 10 });
      const shell = coat('#2b3235', 0.78), rubber = coat('#c98f16', 0.7), metal = coat('#9aa3a6', 0.35, 0.85);
      this.coats = [shell, rubber, metal];
      add(solid(plate(w, h, r), 0.012, 0.004), shell, 0, 0, -0.0175);
      [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].forEach(([x, y, k]) => { // köşe tamponları ve vidalar
        const m = add(new THREE.TorusGeometry(r, 0.0085, 10, 14, Math.PI / 2), rubber, x * (w / 2 - r), y * (h / 2 - r), -0.0095); m.rotation.z = k * Math.PI / 2;
        add(new THREE.CylinderGeometry(0.0032, 0.0032, 0.0012, 14).rotateX(Math.PI / 2), metal, x * (w / 2 - 0.0125), y * (h / 2 - 0.0125), 0.0008);
      });
      const y = -TALL / 2 - BAR.y;
      for (const x of [-1, 1]) add(new THREE.CylinderGeometry(0.0055, 0.0055, BAR.y - EDGE, 14), metal, x * 0.075, (y - TALL / 2 - EDGE) / 2, -0.009);
      add(solid(plate(BAR.w, BAR.h, 0.0135), 0.01, 0.003), shell, 0, y, -0.0155);
      this.grips = ['#e9c564', '#1b1a10'].map((ink, hot) => { // tutma kolunun yazısı: sönük ve parlak
        const c = document.createElement('canvas'), k = c.getContext('2d'); c.width = 512; c.height = 80;
        if (hot) { k.fillStyle = C.sari; k.beginPath(); k.roundRect(0, 0, 512, 80, 34); k.fill(); }
        k.fillStyle = k.strokeStyle = ink; k.font = `700 42px ${root.Yazi.FONT}`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText('Tut ve taşı', 256, 42);
        k.lineWidth = 6; k.lineCap = k.lineJoin = 'round';
        for (const s of [-1, 1]) { k.beginPath(); k.moveTo(256 + s * 178, 26); k.lineTo(256 + s * 194, 40); k.lineTo(256 + s * 178, 54); k.stroke(); }
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
        return t;
      });
      this.grip = add(new THREE.PlaneGeometry(BAR.w - 0.008, (BAR.w - 0.008) * 80 / 512), onde(new THREE.MeshBasicMaterial({ map: this.grips[0], transparent: true })), 0, y, 0.0006);
      this.grip.renderOrder = 21;
      return g;
    },
    // Sahanın yansıması tabletin gövdesinde de görünür.
    dress(planet, env) {
      if (this.worn === planet + !!env) return;
      this.worn = planet + !!env;
      this.coats.forEach(m => { m.envMap = env || null; m.envMapIntensity = 0.7; m.needsUpdate = true; });
    },

    // ---- yerleşim ----
    /* Panel odada bir eşya gibi durur: bakış yeri, gezegen veya atış türü değişince yerinden oynamaz. Yalnızca
       VR açılırken ve B/Y ile çağrılınca, bakılan yöne göre son bırakıldığı tarafa konur. */
    place(calm) {
      const eye = this.eye(), h = eye.head(), s = this.spot || SPOT, a = h.yaw + clamp(s.a, -50, 50) * RAD, d = clamp(s.d, 0.45, 1.2), o = this.el.object3D;
      if (!calm) eye.front = h.yaw;
      o.position.set(h.x - Math.sin(a) * d, Math.max(0.45, h.y + clamp(s.y, -0.6, 0.1)), h.z - Math.cos(a) * d);
      o.quaternion.copy(this.facing(o.position, h));
    },
    // (p) noktasındaki panelin başa dönük duruşu
    facing(p, h) {
      const THREE = AFRAME.THREE, dx = h.x - p.x, dz = h.z - p.z;
      return new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.atan2(h.y - p.y, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0, 'YXZ'));
    },
    // Panelin başa göre yeri: bakıştan sapma açısı ve uzaklık
    away() { const h = this.eye().head(), p = this.el.object3D.position; return { yaw: Math.atan2(h.x - p.x, h.z - p.z), d: Math.hypot(h.x - p.x, h.z - p.z), y: p.y - h.y, h }; },
    toggle() {
      const { yaw, d, h } = this.away(), lost = Math.abs(turn(yaw - h.yaw)) > 1.1 || d > 1.7;
      // Panel açık ama arkada veya uzakta kalmışsa kapatmak yerine yanına getirilir.
      if (this.shown && lost) { this.place(); return; }
      this.shown = !this.shown;
      if (this.shown && lost) this.place();
      this.dirty = true;
    },

    /* Taşıma. hold: { ray, grasp, reach, push }: elin ışını, tuttuğu nokta, başa uzaklığı ve çubuğun ileri itilmesi.
       near: panel doğrudan elle tutuldu; değilse ışının ucunda taşınır. El uzatılınca panel uzaklaşır, çekilince yaklaşır. */
    grab(hold, near) {
      const o = this.el.object3D, hit = near ? hold.grasp : (this.hit(hold.ray, true) || {}).point;
      if (!hit || !this.shown) return false;
      o.updateWorldMatrix(true, false);
      this.load = { near, off: hit.clone().applyMatrix4(o.matrixWorld.clone().invert()), D: hold.ray.origin.distanceTo(hit), reach: hold.reach, k: 1 };
      this.dirty = true;
      return true;
    },
    carry(hold, seconds) {
      const L = this.load, o = this.el.object3D, h = this.eye().head();
      if (!L) return;
      L.k = clamp(L.k * Math.exp(hold.push * seconds * 1.6), 0.15, 6);
      const D = clamp(L.D * L.k * clamp(hold.reach / L.reach, 0.4, 2.2) ** 2, 0.12, 3.2);
      const p = L.near ? hold.grasp.clone() : hold.ray.origin.clone().addScaledVector(hold.ray.direction, D);
      p.applyMatrix4(this.el.parentEl.object3D.matrixWorld.clone().invert());
      // Tutulan nokta elde kalırken panel başa döner; dönüş merkezin yerini değiştirdiği için birkaç kez hesaplanır.
      const c = o.position.clone();
      for (let i = 0; i < 4; i++) { const q = this.facing(c, h); c.copy(p).sub(L.off.clone().applyQuaternion(q)); }
      const dx = c.x - h.x, dz = c.z - h.z, d = Math.hypot(dx, dz) || 1e-3, min = 0.34;
      if (d < min) { c.x = h.x + dx / d * min; c.z = h.z + dz / d * min; }
      c.y = clamp(c.y, 0.35, h.y + 0.9);
      o.position.lerp(c, 1 - Math.exp(-seconds * 20)); // elin titremesi panele geçmez
      o.quaternion.copy(this.facing(o.position, h));
    },
    drop() {
      const { yaw, d, y } = this.away();
      this.load = null; this.dirty = true;
      this.spot = { a: turn(yaw - this.eye().front) / RAD, d, y };
    },

    // ---- ışın, dokunma ve basma ----
    // Panel düzlemindeki (x, y) noktasında ne var? Düğme yoksa panelin kendisi tutulur ('tasi').
    at(x, y, from) {
      const point = new AFRAME.THREE.Vector3(x, y, 0).applyMatrix4(this.el.object3D.matrixWorld), dist = from ? point.distanceTo(from) : 0;
      if (!this.shown) return Math.abs(x) > TAB[0] / 2 + 0.02 || Math.abs(y) > TAB[1] / 2 + 0.02 ? null : { u: 0, v: 0, id: 'ac', item: { act: () => { this.shown = true; } }, point, dist };
      const u = (x / SIZE + 0.5) * W, v = (0.5 - y / TALL) * H, bar = Math.abs(x) < BAR.w / 2 + 0.03 && y < -TALL / 2 && y > -TALL / 2 - BAR.y - 0.035;
      if (!bar && (Math.abs(x) > SIZE / 2 + EDGE || Math.abs(y) > TALL / 2 + EDGE)) return { u, v, point, dist, out: true };
      const item = this.items.find(i => u >= i.x && u <= i.x + i.w && v >= i.y && v <= i.y + i.h);
      return { u, v, id: item ? item.id : 'tasi', item, point, dist };
    },
    // loose: sürgü çekilirken ışın panelin dışına da çıkabilir
    hit(ray, loose) {
      if (!this.el.object3D.visible) return null;
      const inv = this.el.object3D.matrixWorld.clone().invert(), o = ray.origin.clone().applyMatrix4(inv), d = ray.direction.clone().transformDirection(inv);
      if (d.z > -1e-4 || o.z < 0) return null;
      const t = -o.z / d.z, h = this.at(o.x + d.x * t, o.y + d.y * t, ray.origin);
      return h && h.out && !loose ? null : h;
    },
    // Dünyadaki bir noktanın panele göre yeri; z: ekrandan öne uzaklık (m). Panelin yakınında değilse boş.
    near(point) {
      if (!this.el.object3D.visible) return null;
      const q = point.clone().applyMatrix4(this.el.object3D.matrixWorld.clone().invert()), [w, up, down] = this.shown ? [SIZE / 2 + 0.05, TALL / 2 + 0.05, TALL / 2 + 0.1] : [TAB[0] / 2 + 0.02, TAB[1] / 2 + 0.02, TAB[1] / 2 + 0.02];
      return Math.abs(q.x) < w && q.y < up && q.y > -down && q.z > -0.08 && q.z < 0.14 ? q : null;
    },
    point(list) {
      const key = list.map(h => h && h.id).join();
      this.marks = list.map(h => h && h.id);
      if (key !== this.markKey) { this.markKey = key; this.dirty = true; }
      const hot = this.load || this.marks.includes('tasi') ? 1 : 0;
      if (this.grip.material.map !== this.grips[hot]) this.grip.material.map = this.grips[hot];
    },
    press(h) {
      const i = h.item;
      this.slide = null;
      if (!i) return;
      if (i.slide) { this.slide = i; i.slide(h.u); } else if (i.act) i.act();
      this.dirty = true;
    },
    drag(h) { if (this.slide) { this.slide.slide(h.u); this.dirty = true; } },
    letGo() { if (this.slide && this.slide.done) this.slide.done(); this.slide = null; this.dirty = true; },

    // ---- çizim ----
    box(x, y, w, h, color, r = 16) { const c = this.c; c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); },
    text(s, x, y, size, color = C.ink, align = 'left', weight = 600, max = 0) {
      const c = this.c;
      c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = color;
      do { c.font = `${weight} ${size}px ${root.Yazi.FONT}`; size -= 1; } while (max && size > 14 && c.measureText(s).width > max);
      c.fillText(s, x, y);
    },
    button(id, x, y, w, h, label, act, { on = false, main = false, size = 32, off = false } = {}) {
      const hot = this.marks.includes(id) && !off;
      this.box(x, y, w, h, main ? (hot ? '#ffd95c' : C.sari) : on ? C.acik : hot ? '#4b5752' : C.kat2);
      if (hot) { this.c.strokeStyle = C.sari; this.c.lineWidth = 4; this.c.beginPath(); this.c.roundRect(x + 2, y + 2, w - 4, h - 4, 14); this.c.stroke(); }
      this.text(label, x + w / 2, y + h / 2 + 1, size, main || on ? C.koyu : off ? '#76817b' : C.ink, 'center', 600, w - 16);
      if (!off) this.items.push({ id, x, y, w, h, act });
    },
    row(list, id, x, y, w, h, now, act, size) {
      const gap = 8, one = (w - gap * (list.length - 1)) / list.length;
      list.forEach(([v, name], k) => this.button(id + v, x + k * (one + gap), y, one, h, name, () => act(v), { on: v === now, size }));
    },
    // Değer satırı: ad, sayı, azalt, sürgü, artır
    value(key, name, unit, y) {
      const { sim } = this, x = 24, w = 720, v = this.wait && this.wait.key === key ? this.wait.value : sim.params[key], ink = this.who && key !== 'h' ? C.c2 : C.ink;
      const set = n => (key === 'h' ? this.scene().changeHeight(n) : sim.set(key, n));
      this.text(name, x + 4, y + 20, 30, C.soft);
      this.text((key === 'h' ? root.Yazi.mesafe(v, v >= 10000 ? 1 : Number.isInteger(v) ? 0 : 1) : root.Yazi.kisa(v) + unit), x + w - 4, y + 20, 36, ink, 'right', 700);
      this.button('-' + key, x, y + 42, 84, 54, '−', () => set(sim.nudge(key, -1)), { size: 44, off: v <= sim.min(key) });
      this.button('+' + key, x + w - 84, y + 42, 84, 54, '+', () => set(sim.nudge(key, 1)), { size: 44, off: v >= sim.max(key) });
      const x0 = x + 116, L = w - 232, at = x0 + L * sim.toLine(key, v) / 1000, cy = y + 69, hot = this.marks.includes('~' + key);
      this.box(x0, cy - 5, L, 10, C.kat2, 5); this.box(x0, cy - 5, Math.max(10, at - x0), 10, C.sari, 5);
      this.c.fillStyle = hot || (this.slide && this.slide.key === key) ? C.sari : '#ffffff'; this.c.beginPath(); this.c.arc(at, cy, hot ? 20 : 17, 0, 7); this.c.fill();
      // Öğrenci döşemenin üstündeyken yükseklik, sürgü bırakılınca değişir; çekerken yer oynamaz.
      const calm = key === 'h' && this.scene().view === 'yakin';
      this.items.push({ id: '~' + key, key, x: x0 - 22, y: y + 40, w: L + 44, h: 58,
        slide: u => { const n = sim.fromLine(key, (u - x0) / L * 1000); if (calm) this.wait = { key, value: n }; else sim.set(key, n); },
        done: () => { const p = this.wait; this.wait = null; if (p) this.scene().changeHeight(p.value); } });
    },
    chart(title, unit, y, pick, lo, hi) {
      const { sim, c } = this, x = 770, w = 486, h = 128, km = unit === 'm' && hi >= 10000, k = km ? 1000 : 1, T = sim.T;
      const X = t => x + 6 + t / T * (w - 12), Y = v => y + 34 + (hi - v) / (hi - lo || 1) * h;
      this.text(`${title} (${km ? 'km' : unit})`, x, y + 12, 24, C.soft);
      sim.bodies.slice().reverse().forEach((i, n) => this.text(root.Yazi.sayi(pick(sim.at(sim.t, i)) / k, 2), x + w - n * 140, y + 12, 28, i ? C.c2 : sim.params.compare ? C.c1 : C.ink, 'right', 700));
      this.box(x, y + 28, w, h + 12, '#0f1412', 10);
      c.lineWidth = 2; c.strokeStyle = '#4c5853';
      const zero = Y(Math.max(lo, Math.min(hi, 0))); c.beginPath(); c.moveTo(x + 6, zero); c.lineTo(x + w - 6, zero); c.stroke();
      for (const i of sim.bodies) {
        const end = Math.min(sim.reach, sim.duration(i)), color = i ? C.c2 : C.c1;
        c.strokeStyle = color; c.lineWidth = 4; c.setLineDash(i ? [14, 10] : []); c.lineJoin = 'round';
        c.beginPath();
        for (let q = 0; q <= 60; q++) { const t = end * q / 60; c.lineTo(X(t), Y(pick(sim.at(t, i)))); }
        c.stroke(); c.setLineDash([]);
        const t = Math.min(sim.t, sim.duration(i)); c.fillStyle = color; c.beginPath(); c.arc(X(t), Y(pick(sim.at(t, i))), 8, 0, 7); c.fill();
      }
      // Grafiğe basıp sürükleyince deney o ana gider.
      this.items.push({ id: 'g' + title, x, y: y + 28, w, h: h + 12, slide: u => sim.seek(Math.max(0, Math.min(1, (u - x - 6) / (w - 12))) * T) });
    },

    paint() {
      const { sim } = this, p = sim.params, c = this.c = this.canvas.getContext('2d'), s = this.scene(), eye = this.eye();
      this.items = [];
      if (!p.compare) this.who = 0;
      c.clearRect(0, 0, W, H);
      this.box(0, 0, W, H, C.zemin, 34);
      this.row(TUR, 'tur', 24, 20, W - 48, 74, p.tur, v => { if (v !== p.tur) eye.blink(() => { sim.switchTo(v); s.setView('yakin'); }); }, 32);
      this.row(YER, 'yer', 24, 112, 720, 70, p.gravity, v => eye.blink(() => sim.set('gravity', v)), 32);

      const b = this.who, rows = [];
      if (p.tur === 'dusey' || (p.tur === 'yatay' && !b) || p.tur === 'egik') rows.push([b && p.tur === 'dusey' ? 'v0b' : 'v0', 'İlk hız', ' m/s']);
      if (p.tur === 'egik') rows.push([b ? 'angleB' : 'angle', 'Atış açısı', '°']);
      rows.push(['h', p.tur === 'serbest' || p.tur === 'yatay' ? 'Yükseklik' : 'Başlangıç yüksekliği', ' m'], [b ? 'm2' : 'm1', 'Kütle', ' kg']);
      let y = 200;
      for (const [k, n, u] of rows) {
        this.value(k, n, u, y); y += 106;
        if (k === 'h') { this.row(HAZIR, 'hz', 24, y, 720, 50, p.h, v => s.changeHeight(v), 26); y += 62; }
      }
      y = Math.max(y + 4, 700);
      this.button('iki', 24, y, p.compare ? 250 : 352, 62, p.compare ? 'Tek top' : 'İkinci topu ekle', () => sim.set('compare', !p.compare), { size: 29 });
      if (p.compare) this.row([[0, '1. top'], [1, '2. top']], 'kim', 282, y, 250, 62, b, v => { this.who = v; }, 28);
      if (p.tur === 'dusey' || p.tur === 'egik') this.button('tepe', p.compare ? 540 : 392, y, p.compare ? 204 : 352, 62, p.compare ? 'Tepede dur' : 'Tepede durdur', () => sim.set('stopTop', !p.stopTop), { on: p.stopTop, size: 27 });
      this.row(HIZ, 'hiz', 24, y + 74, 720, 58, p.rate, v => sim.set('rate', v), 27);

      this.row([['yakin', p.tur === 'serbest' ? 'Bırakma yeri' : 'Fırlatma yeri'], ['yan', 'Yandan'], ['dusus', 'Düşme yeri']], 'bak', 768, 112, 488, 70, s.view, v => eye.blink(() => s.setView(v)), 27);
      const f = H - 116;
      this.button('git', 24, f, 460, 94, { hazir: p.tur === 'serbest' ? 'Bırak' : 'Başlat', calisiyor: 'Durdur', durakladi: 'Devam et', bitti: p.tur === 'serbest' ? 'Yeniden bırak' : 'Yeniden at' }[sim.state], () => { root.Ses.wake(); sim.toggle(); }, { main: true, size: 42 });
      this.button('sifir', 500, f, 244, 94, 'Sıfırla', () => sim.reset(), { size: 34 });
      this.button('kapat', 768, f, 240, 94, 'Paneli kapat', () => { this.shown = false; }, { size: 30 });
      this.button('cik', 1016, f, 240, 94, "VR'dan çık", () => this.el.sceneEl.exitVR(), { size: 30 });
      this.map.needsUpdate = true;
      this.paintLive();
    },
    // Ölçümler, grafikler ve topun ölçek notu; yerler bütün panelin pikselleriyle yazılır.
    paintLive() {
      const { sim } = this, c = this.c = this.side.getContext('2d'), { mesafe, sayi } = root.Yazi;
      this.items = this.items.filter(i => !i.live);
      const first = this.items.length;
      c.setTransform(1, 0, 0, 1, -LIVE.x, -LIVE.y);
      c.fillStyle = C.zemin; c.fillRect(LIVE.x, LIVE.y, LIVE.w, LIVE.h);
      const now = sim.watched, cell = (n, name, v, ink) => { const x = 770 + (n % 2) * 246, yy = 206 + (n >> 1) * 82; this.text(name, x, yy + 12, 24, C.soft); this.text(v, x, yy + 48, 40, ink || C.ink, 'left', 700, 236); };
      const cells = [['Süre', sayi(Math.min(sim.t, sim.duration(sim.focus)), 2) + ' s'], ['Sürat', sayi(now.speed, 1) + ' m/s', '#c7bbff'], ['Yükseklik', mesafe(Math.max(0, now.y))]];
      if (sim.planar) cells.push(['Yatay konum', mesafe(now.x)], ['Yatay hız', sayi(now.vx, 1) + ' m/s', '#7ce8db'], ['Düşey hız', sayi(now.vy, 1) + ' m/s', '#ffabd8']);
      else cells.push(['İvme', sayi(now.ay, 2) + ' m/s²', '#ffdc7d']);
      cells.forEach((q, n) => cell(n, ...q));
      const all = f => sim.bodies.map(f), y1 = 456;
      this.chart('Yükseklik', 'm', y1, q => Math.max(0, q.y), 0, sim.maxHeight || 1);
      this.chart('Düşey hız', 'm/s', y1 + 186, q => q.vy, Math.min(...all(i => sim.at(sim.T, i).vy)), Math.max(0, ...all(i => sim.at(0, i).vy)));

      this.text(this.scene().scaleNote(), 1256, H - 138, 21, C.soft, 'right', 500);
      this.items.slice(first).forEach(i => { i.live = true; });
      this.sideMap.needsUpdate = true;
    },

    tick(time) {
      const vr = this.el.sceneEl.is('vr-mode'), o = this.el.object3D, on = vr || this.forced;
      o.visible = on;
      this.body.visible = this.shown || !vr; this.tab.visible = !this.body.visible;
      if (!on) return;
      const saha = this.el.sceneEl.components.ortam;
      this.dress(saha.planet, saha.env[saha.planet]);
      if (!vr) { o.position.set(0, 0.03, -0.66); o.rotation.set(0, 0, 0); }
      // Hareket sürerken saniyede 12 kez, yoksa yalnızca değişince çizilir.
      if (this.dirty && (time - this.last > 30 || !this.last)) { this.dirty = false; this.last = time; this.paint(); }
      else if (this.sim.state === 'calisiyor' && time - this.last > 85) { this.last = time; this.paintLive(); }
    }
  });
})(self);
