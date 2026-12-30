/* eller.js: VR'da görünen eller ve kumandalar. Çıplak elle: Dünya'da çalışma eldiveni, Mars ve Ay'da
   uzay eldiveni; 25 eklemi gözlüğün izlediği elle birlikte oynar. Kumandayla: Quest 3 kumandasının modeli,
   tuşları basıldıkça oynar. Modeller (assets/vr/vr.js) yalnızca VR gözlük varsa, sayfa açıldıktan sonra yüklenir. */
(function (root) {
  /* Panel, eller ve kumandalar sahadaki cisimlerin hep önünde, kendi aralarında ise gerçek sırasıyla
     çizilir: derinlikleri tamponun en öndeki yüzde 4'lük dilimine sıkıştırılır. Derinlik sınamasını
     "hep geç" yapıp yazmak gözlüğün ekran kartında kare kare siyah boşluklar bırakabilir; yapma. */
  function onde(material) {
    material.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.z = (gl_Position.z + gl_Position.w) * .04 - gl_Position.w;'); };
    material.customProgramCacheKey = () => 'onde';
    return material;
  }

  // Pakette saklanan yüzey: yer, normal, doku koordinatı, üçgenler (ve elde eklem ile ağırlıklar)
  function surface(m, skinned) {
    const THREE = AFRAME.THREE, b = Uint8Array.from(atob(m.veri), c => c.charCodeAt(0)).buffer, g = new THREE.BufferGeometry(), span = root.VrModel.aralik;
    let at = 0;
    const next = (C, n) => { const a = new C(b, at, n); at += Math.ceil(a.byteLength / 4) * 4; return a; };
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(next(Int16Array, m.n * 3), v => v / 32767 * span), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(next(Int8Array, m.n * 3), v => v / 127), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(next(Uint16Array, m.n * 2), v => v / 65535), 2));
    g.setIndex(new THREE.BufferAttribute(next(Uint16Array, m.t).slice(), 1));
    if (skinned) {
      g.setAttribute('skinIndex', new THREE.BufferAttribute(next(Uint8Array, m.n * 4).slice(), 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(Float32Array.from(next(Uint8Array, m.n * 4), v => v / 255), 4));
    }
    return g;
  }

  const maps = {};
  function map(name, color) {
    if (maps[name]) return maps[name];
    const THREE = AFRAME.THREE, t = maps[name] = new THREE.TextureLoader().load(root.Gorseller[name]);
    t.flipY = false; t.anisotropy = 4;
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  /* Bilekten geriye uzanan ceket (uzayda tulum) kolu. Ön kolun yönü bilinmediği için kısadır ve ucu silikleşir;
     böylece el havada kesilmiş gibi durmaz. */
  function cuff() {
    const THREE = AFRAME.THREE, A = 40, B = 26, p = [], uv = [], c = [], index = [], L = 0.15;
    for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) {
      const k = j / B, a = i / A * 2 * Math.PI, z = L * k, fold = 0.0016 * Math.sin(z * 210 + 1.7 * Math.sin(a * 2 + 1)) * Math.min(1, k * 5) + 0.0012 * Math.sin(a * 3 + z * 60);
      const r = 0.0315 + 0.012 * k + (j < 2 ? 0.0012 : 0) + fold - (j === 0 ? 0.004 : 0);
      p.push(Math.cos(a) * r, Math.sin(a) * r * (0.8 + 0.06 * k), z); uv.push(i / A * 5, k * 4);
      const dark = 0.82 + 60 * fold; c.push(dark, dark, dark, 1 - Math.min(1, Math.max(0, (k - 0.35) / 0.6)) ** 1.3);
    }
    for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, d = a + A + 1; index.push(a, a + 1, d, a + 1, d + 1, d); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4));
    g.setIndex(index); g.computeVertexNormals();
    return g;
  }
  let cloth = null;
  function weave() {
    if (cloth) return cloth;
    const THREE = AFRAME.THREE, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 128;
    for (let y = 0; y < 128; y += 2) for (let x = 0; x < 128; x += 2) { const v = 196 + ((x + y) / 2 % 4 < 2 ? 26 : -14) + (x * 37 + y * 91) % 23; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 2, 2); }
    cloth = new THREE.CanvasTexture(c); cloth.colorSpace = THREE.SRGBColorSpace; cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping; cloth.anisotropy = 4;
    return cloth;
  }

  // kalin: eldivenin tenden taşması (m); renk, dokunun rengiyle çarpılır (Mars'ta kızıl toz)
  const ELDIVEN = { dunya: ['arazi', 0.0011, '#ffffff'], mars: ['uzay', 0.0026, '#f6dcc8'], ay: ['uzay', 0.0026, '#ffffff'] };
  let skins = null;
  function skin(name) {
    if (!skins) {
      const THREE = AFRAME.THREE; skins = {};
      for (const n of ['arazi', 'uzay']) {
        const m = skins[n] = onde(new THREE.MeshStandardMaterial({ map: map('eldiven-' + n, true), normalMap: map(`eldiven-${n}-n`), roughnessMap: map(`eldiven-${n}-p`), metalness: 0, transparent: true }));
        const kalin = ELDIVEN[n === 'arazi' ? 'dunya' : 'ay'][1].toFixed(4), front = m.onBeforeCompile;
        m.onBeforeCompile = s => { front(s); s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed += normalize(normal) * ${kalin};`); };
        m.customProgramCacheKey = () => 'eldiven' + n;
      }
    }
    return skins[name];
  }

  class Eldiven {
    // parent: eklemlerin bulunduğu uzay (xr.getHand)
    constructor(parent, side) {
      const THREE = AFRAME.THREE, m = root.VrModel.el[side], M = i => new THREE.Matrix4().fromArray(m.ters, i * 16);
      this.names = m.ek;
      /* Kemikler sahneye eklenmez: yerleri elin kendi uzayındadır, yüzey de orada bükülür (detached). Dünyadaki
         yerleriyle hesaplansaydı yüksekte ekran kartının sayıları yetmez, el titrer ve biçimi bozulurdu. */
      this.bones = m.ek.map(() => new THREE.Bone());
      this.mesh = new THREE.SkinnedMesh(surface(m, true), skin('arazi'));
      this.mesh.bindMode = THREE.DetachedBindMode;
      this.mesh.frustumCulled = false; this.mesh.renderOrder = 25;
      this.wrist = new THREE.Group(); this.wrist.matrixAutoUpdate = false; // bileğe bağlı parçalar: halka, kol, ipuçları
      this.group = new THREE.Group(); this.group.add(this.mesh, this.wrist);
      parent.add(this.group);
      this.mesh.bind(new THREE.Skeleton(this.bones, m.ek.map((_, i) => M(i))), new THREE.Matrix4());
      // Uzay eldiveninin bilek halkası: kilitli metal bilezik
      const ring = this.ring = new THREE.Group(), metal = onde(new THREE.MeshStandardMaterial({ color: '#c9cdd0', roughness: 0.32, metalness: 0.9, transparent: true })), band = onde(new THREE.MeshStandardMaterial({ color: side === 'left' ? '#2d62b3' : '#b3302b', roughness: 0.4, metalness: 0.45, transparent: true }));
      const turn = (outline, material) => { const r = new THREE.Mesh(new THREE.LatheGeometry(outline.map(([a, b]) => new THREE.Vector2(a, b)), 48), material); r.rotation.x = Math.PI / 2; r.renderOrder = 25; r.frustumCulled = false; ring.add(r); };
      turn([[0.0300, -0.004], [0.0335, -0.0045], [0.0350, -0.003], [0.0350, 0.002], [0.0338, 0.003], [0.0338, 0.005], [0.0352, 0.006], [0.0352, 0.013], [0.0338, 0.0145], [0.0290, 0.0145], [0.0285, 0.006]], metal);
      turn([[0.0353, 0.0072], [0.0356, 0.0078], [0.0356, 0.0112], [0.0353, 0.0118]], band);
      ring.scale.set(1, 0.8, 1); ring.position.set(0, -0.001, 0.0135);
      this.sleeve = new THREE.Mesh(cuff(), onde(new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, vertexColors: true, transparent: true, side: THREE.DoubleSide, map: weave() })));
      this.sleeve.renderOrder = 24; this.sleeve.frustumCulled = false;
      this.wrist.add(ring, this.sleeve);
      this.shiny = [metal, band];
    }
    dress(planet, env) {
      const [name, , tint] = ELDIVEN[planet];
      if (this.now === planet + !!env) return;
      this.now = planet + !!env;
      const m = this.mesh.material = skin(name);
      m.color.set(tint); this.ring.visible = name === 'uzay';
      this.sleeve.material.color.set(name === 'uzay' ? '#dcd8ce' : '#3d4955').multiply(m.color);
      this.sleeve.position.z = name === 'uzay' ? 0.014 : 0.002; this.sleeve.scale.setScalar(name === 'uzay' ? 1.09 : 1);
      for (const s of [m, ...this.shiny]) { s.envMap = env || null; s.envMapIntensity = 0.75; s.needsUpdate = true; }
    }
    // joints: gözlüğün izlediği eklemler. Bir eklem bile görünmüyorsa el çizilmez.
    update(joints) {
      const ok = this.group.visible = this.names.every(n => joints[n] && joints[n].visible);
      if (ok) { this.names.forEach((n, i) => this.bones[i].matrixWorld.copy(joints[n].matrix)); this.wrist.matrix.copy(joints.wrist.matrix); this.wrist.matrixWorldNeedsUpdate = true; }
      return ok;
    }
  }

  class Kumanda {
    constructor(parent, side) {
      const THREE = AFRAME.THREE, coat = this.coat = onde(new THREE.MeshStandardMaterial({ map: map(`kumanda-${side === 'left' ? 'sol' : 'sag'}`, true), roughness: 0.55, metalness: 0, transparent: true, side: THREE.DoubleSide }));
      this.group = new THREE.Group(); this.parts = {};
      for (const p of root.VrModel.kumanda[side]) {
        const mesh = new THREE.Mesh(surface(p), coat), node = new THREE.Group(), tilt = new THREE.Group();
        mesh.renderOrder = 25; mesh.frustumCulled = false; tilt.add(mesh); node.add(tilt); this.group.add(node);
        const v = a => new THREE.Vector3(...a), q = a => new THREE.Quaternion(...a);
        this.parts[p.ad] = { node, tilt, ...(p.p0 && { p0: v(p.p0), r0: q(p.r0), p1: v(p.p1), r1: q(p.r1) }) };
        if (p.p0) this.set(p.ad, 0);
      }
      parent.add(this.group);
    }
    set(name, k) { const p = this.parts[name]; p.node.position.lerpVectors(p.p0, p.p1, k); p.node.quaternion.slerpQuaternions(p.r0, p.r1, k); }
    dress(planet, env) {
      if (this.now === planet + !!env) return;
      this.now = planet + !!env; this.coat.envMap = env || null; this.coat.envMapIntensity = 0.7; this.coat.needsUpdate = true;
    }
    // pad: kumandanın tuş ve çubuk değerleri (xr-standard düzeni)
    update(pad) {
      if (!pad) return;
      const v = k => (pad.buttons[k] ? pad.buttons[k].value : 0);
      this.set('tetik', v(0)); this.set('yan', v(1)); this.set('cubuk', v(3)); this.set('alt', v(4)); this.set('ust', v(5));
      this.parts.cubuk.tilt.rotation.set((pad.axes[3] || 0) * 0.35, 0, -(pad.axes[2] || 0) * 0.35);
    }
  }

  /* Gözlük varsa modelleri sayfa açıldıktan sonra yükler (ortam.js, fetch). ready() paket gelince çağrılır. */
  function load(scene, ready) {
    if (root.VrModel) { ready(); return; }
    document.addEventListener('vrmodel', ready, { once: true });
    const xr = navigator.xr;
    /* Sahanın görselleri önce insin; paket gelene kadar ışın ve düğmeler yine çalışır. Sayfa ile sahnenin hangisinin
       önce hazır olacağı belli değildir, her biri ayrı beklenir. */
    const go = () => {
      if (document.readyState !== 'complete') root.addEventListener('load', go, { once: true });
      else if (!scene.hasLoaded) scene.addEventListener('loaded', go, { once: true });
      else scene.components.ortam.fetch('vr/vr');
    };
    if (xr && xr.isSessionSupported) xr.isSessionSupported('immersive-vr').then(yes => { if (yes) go(); }, () => {});
  }
  root.Eller = { onde, load, Eldiven, Kumanda };
})(self);
