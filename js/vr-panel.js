/* vr-panel.js: VR'daki kontrol paneli. Sayfadaki panellerin karşılığıdır: atış türü, gezegen, değerler,
   bakış yeri, ölçümler ve grafikler. Tek bir tuvale çizilir; düğmelerin yeri çizilirken kaydedilir.
   Bilgisayarda görmek için adrese ?panel=1 eklenir. */
(function (root) {
  const W = 1280, H = 990, SIZE = 1.0;     // tuval (piksel) ve panelin genişliği (m)
  const AWAY = 1.12, SIDE = -43, DROP = -0.3; // gözden uzaklık (m), sağa açı (°), göz hizasından aşağı (m)
  const RAD = Math.PI / 180, TALL = SIZE * H / W, TAB = [0.3, 0.075];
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
      this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, TALL), new THREE.MeshBasicMaterial({ map: this.map, transparent: true, depthFunc: THREE.AlwaysDepth, depthWrite: true })); // korkuluğun arkasında kalmaz, eller önünde görünür
      this.mesh.renderOrder = 20;
      this.el.setObject3D('mesh', this.mesh);
      // Panel kapalıyken yerinde kalan küçük düğme: çıplak elle kullanan öğrencinin B tuşu yoktur.
      const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 512; c.height = 128;
      g.fillStyle = C.zemin; g.beginPath(); g.roundRect(0, 0, 512, 128, 40); g.fill();
      g.fillStyle = C.sari; g.font = `700 54px ${root.Yazi.FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Paneli aç', 256, 66);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      this.tab = new THREE.Mesh(new THREE.PlaneGeometry(TAB[0], TAB[1]), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthFunc: THREE.AlwaysDepth }));
      this.tab.renderOrder = 20; this.tab.visible = false;
      this.el.setObject3D('sekme', this.tab);
      this.forced = new URLSearchParams(location.search).has('panel');
      this.sim.onChange(what => { if (what !== 'tick') this.dirty = true; });
      this.last = 0; this.dirty = true;
      this.el.object3D.visible = false;
    },
    scene() { return this.el.sceneEl.components['atis-sahnesi']; },
    eye() { return this.el.parentEl.components['gozlem-noktasi']; },

    // ---- yerleşim ----
    // front: bakılan yönün biraz sağına (B tuşu); yoksa durulan yerin sağ yanına. İkisi de deneyin önünü kapatmaz.
    place(front) {
      const h = this.eye().head(), a = h.yaw + (front ? -30 : SIDE) * RAD, o = this.el.object3D;
      o.position.set(h.x - Math.sin(a) * AWAY, h.y + (front ? -0.2 : DROP), h.z - Math.cos(a) * AWAY);
      this.face(h);
    },
    face(h) {
      const o = this.el.object3D, dx = h.x - o.position.x, dz = h.z - o.position.z;
      o.rotation.order = 'YXZ';
      o.rotation.set(-Math.atan2(h.y - o.position.y, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0);
    },
    toggle() {
      const o = this.el.object3D, h = this.eye().head(), side = Math.abs(Math.atan2(Math.sin(h.yaw - o.rotation.y), Math.cos(h.yaw - o.rotation.y)));
      // Panel açık ama arkada kalmışsa kapatmak yerine öne getirilir.
      if (this.shown && side > 1.1) { this.place(true); return; }
      this.shown = !this.shown;
      if (this.shown) this.place(true);
      this.dirty = true;
    },
    grab(aim) { if (!this.shown) return; this.carrier = aim; aim.updateWorldMatrix(true, false); this.el.object3D.updateWorldMatrix(true, false); this.offset = aim.matrixWorld.clone().invert().multiply(this.el.object3D.matrixWorld); },
    drop() { this.carrier = null; this.face(this.eye().head()); },

    // ---- ışın ve basma ----
    // loose: sürgü çekilirken ışın panelin dışına da çıkabilir
    hit(ray, loose) {
      if (!this.el.object3D.visible) return null;
      const THREE = AFRAME.THREE, m = this.el.object3D.matrixWorld, inv = m.clone().invert();
      const o = ray.origin.clone().applyMatrix4(inv), d = ray.direction.clone().transformDirection(inv);
      if (d.z > -1e-4 || o.z < 0) return null;
      const t = -o.z / d.z, x = o.x + d.x * t, y = o.y + d.y * t;
      if (!this.shown) {
        if (Math.abs(x) > TAB[0] / 2 + 0.02 || Math.abs(y) > TAB[1] / 2 + 0.02) return null;
        const at = new THREE.Vector3(x, y, 0).applyMatrix4(m);
        return { u: 0, v: 0, id: 'ac', item: { act: () => { this.shown = true; } }, point: at, dist: at.distanceTo(ray.origin) };
      }
      if (!loose && (Math.abs(x) > SIZE / 2 || Math.abs(y) > TALL / 2)) return null;
      const u = (x / SIZE + 0.5) * W, v = (0.5 - y / TALL) * H, item = this.items.find(i => u >= i.x && u <= i.x + i.w && v >= i.y && v <= i.y + i.h);
      const point = new THREE.Vector3(x, y, 0).applyMatrix4(m);
      return { u, v, id: item && item.id, item, point, dist: point.distanceTo(ray.origin) };
    },
    point(list) {
      const key = list.map(h => h && h.id).join();
      this.marks = list.map(h => h && h.id);
      if (key !== this.markKey) { this.markKey = key; this.dirty = true; }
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
      const { sim } = this, p = sim.params, c = this.c = this.canvas.getContext('2d'), s = this.scene(), { mesafe, sayi } = root.Yazi, eye = this.eye();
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
      const now = sim.watched, cell = (n, name, v, ink) => { const x = 770 + (n % 2) * 246, yy = 206 + (n >> 1) * 82; this.text(name, x, yy + 12, 24, C.soft); this.text(v, x, yy + 48, 40, ink || C.ink, 'left', 700, 236); };
      const cells = [['Süre', sayi(Math.min(sim.t, sim.duration(sim.focus)), 2) + ' s'], ['Sürat', sayi(now.speed, 1) + ' m/s', '#c7bbff'], ['Yükseklik', mesafe(Math.max(0, now.y))]];
      if (sim.planar) cells.push(['Yatay konum', mesafe(now.x)], ['Yatay hız', sayi(now.vx, 1) + ' m/s', '#7ce8db'], ['Düşey hız', sayi(now.vy, 1) + ' m/s', '#ffabd8']);
      else cells.push(['İvme', sayi(now.ay, 2) + ' m/s²', '#ffdc7d']);
      cells.forEach((q, n) => cell(n, ...q));
      const all = f => sim.bodies.map(f), y1 = 456;
      this.chart('Yükseklik', 'm', y1, q => Math.max(0, q.y), 0, sim.maxHeight || 1);
      this.chart('Düşey hız', 'm/s', y1 + 186, q => q.vy, Math.min(...all(i => sim.at(sim.T, i).vy)), Math.max(0, ...all(i => sim.at(0, i).vy)));

      const f = H - 116;
      this.button('git', 24, f, 460, 94, { hazir: p.tur === 'serbest' ? 'Bırak' : 'Başlat', calisiyor: 'Durdur', durakladi: 'Devam et', bitti: p.tur === 'serbest' ? 'Yeniden bırak' : 'Yeniden at' }[sim.state], () => { root.Ses.wake(); sim.toggle(); }, { main: true, size: 42 });
      this.button('sifir', 500, f, 244, 94, 'Sıfırla', () => sim.reset(), { size: 34 });
      this.button('kapat', 768, f, 240, 94, 'Paneli kapat', () => { this.shown = false; }, { size: 30 });
      this.button('cik', 1016, f, 240, 94, "VR'dan çık", () => this.el.sceneEl.exitVR(), { size: 30 });
      this.text(s.scaleNote(), 1256, f - 22, 21, C.soft, 'right', 500);
      this.map.needsUpdate = true;
    },

    tick(time) {
      const vr = this.el.sceneEl.is('vr-mode'), o = this.el.object3D, on = vr || this.forced;
      o.visible = on;
      this.mesh.visible = this.shown || !vr; this.tab.visible = !this.mesh.visible;
      if (!on) return;
      if (!vr) { o.position.set(0, 0, -1.15); o.rotation.set(0, 0, 0); }
      if (this.carrier) {
        this.carrier.updateWorldMatrix(true, false);
        const m = this.carrier.matrixWorld.clone().multiply(this.offset); m.premultiply(this.el.parentEl.object3D.matrixWorld.clone().invert());
        o.position.setFromMatrixPosition(m); this.face(this.eye().head());
      }
      // Hareket sürerken saniyede 12 kez, yoksa yalnızca değişince çizilir.
      if (this.sim.state === 'calisiyor' && time - this.last > 85) this.dirty = true;
      if (this.dirty && (time - this.last > 30 || !this.last)) { this.dirty = false; this.last = time; this.paint(); }
    }
  });
})(self);
