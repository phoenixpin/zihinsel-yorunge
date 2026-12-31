/* yapi.js: sahadaki insan yapımı cisimler (iskele kule, balon, fırlatıcı, mıknatıs, jalon, kumanda kutusu) ve
   malzemeleri. ortam.js bu işlevleri bileşenine katar; "this" ortam bileşenidir. Ölçüler gerçektir (metre).
   Yüzeyler gerçek malzemelerin fotoğraflarından gelir (assets/textures/yapi.js); paket gelene kadar düz renktir. */
(function (root) {
  const RAD = Math.PI / 180;
  const KARE = 0.42;                     // metal ve boya dokusunun bir karesinin kapladığı boy (m)
  const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const random = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // ---- malzemeler ----
  /* Doku koordinatı metredir: çubuk ne kadar uzun olursa olsun lekeler gerçek boyunda kalır. vUst: yüzeyin
     yukarı bakma payı; Mars'ta ve Ay'da tozu oraya biriktirir (toz: renk ve miktar). */
  const VERTEX = `
    #ifdef USE_MAP
      #ifdef USE_INSTANCING
        vec3 boy = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), 0.);
        vMapUv = vec2(uv.x * max(1., floor(6.2832 * boy.x / KARE + .5)), uv.y * boy.y / KARE) + fract(instanceMatrix[3].xz * 3.7 + instanceMatrix[3].y);
      #else
        vMapUv = uv / KARE;
      #endif
    #endif`.replace(/KARE/g, KARE.toFixed(2));
  const UST = `
    vec3 yukari = objectNormal;
    #ifdef USE_INSTANCING
      mat3 don = mat3(instanceMatrix); yukari = don * (yukari / vec3(dot(don[0], don[0]), dot(don[1], don[1]), dot(don[2], don[2])));
    #endif
    vUst = normalize(mat3(modelMatrix) * yukari).y;`;
  const TUR = {
    // Galvaniz çelik: donuk lekeler ve boyuna akıntı izleri
    metal: { renk: `float ton = mix(texture2D(map, vMapUv).r, texture2D(map, vMapUv * vec2(1., .23) + .3).r, .5);
      diffuseColor.rgb *= .66 + .68 * ton; float saglam = 1.;`, puruz: 'roughnessFactor = clamp(roughnessFactor * (1.35 - .7 * ton), .05, 1.);', metal: '' },
    /* Boyalı metal: çarpan yerlerde boya kalkmış, altından metal ve pas görünür. İki ölçeğin ikisinde de aşınmış
       olan yer kalkıktır; böylece izler seyrek ve düzensizdir. */
    boya: { renk: `float ton = .5, ka = texture2D(map, vMapUv).r, kb = texture2D(map, vMapUv * .39 + .27).r, sa = max(ka, kb), saglam = smoothstep(.12, .42, sa);
      diffuseColor.rgb = mix(mix(vec3(.17, .085, .045), vec3(.40, .39, .37), smoothstep(.0, .14, sa)), diffuseColor.rgb * (.80 + .2 * min(ka, kb)), saglam);`,
      puruz: 'roughnessFactor = mix(.55, roughnessFactor * (1.25 - .25 * ka), saglam);', metal: 'metalnessFactor = mix(.75, metalnessFactor, saglam);' },
    tahta: { renk: '#include <map_fragment>\nfloat ton = .5, saglam = 1.;', puruz: '', metal: '' }
  };
  function surface(self, kind, options) {
    const THREE = AFRAME.THREE, m = new THREE.MeshStandardMaterial({ map: self.plain[kind], ...options }), t = TUR[kind];
    m.onBeforeCompile = s => {
      s.uniforms.toz = self.toz;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUst;')
        .replace('#include <uv_vertex>', kind === 'tahta' ? '#include <uv_vertex>' : '#include <uv_vertex>' + VERTEX).replace('#include <project_vertex>', '#include <project_vertex>' + UST);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 toz; varying float vUst;')
        .replace('#include <map_fragment>', t.renk)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float tozlu = clamp(toz.a * smoothstep(.1, .95, vUst) * (.7 + .6 * ton), 0., 1.);
          diffuseColor.rgb = mix(diffuseColor.rgb, toz.rgb, tozlu);`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${t.puruz}\nroughnessFactor = mix(roughnessFactor, 1., tozlu);`)
        .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${t.metal}\nmetalnessFactor *= 1. - tozlu;`);
    };
    m.customProgramCacheKey = () => 'yapi' + kind;
    self.surfaces.push([kind, m]);
    return m;
  }

  // ---- geometri ----
  // Çok sayıda çubuğu tek çizimde gösterir. list: [başlangıç, bitiş, yarıçap]
  function rods(material, list) {
    const THREE = AFRAME.THREE, up = new THREE.Vector3(0, 1, 0);
    const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 14), material, list.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    list.forEach(([a, b, r], i) => {
      const p = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(p), L = d.length();
      q.setFromUnitVectors(up, d.clone().normalize());
      m.compose(p.addScaledVector(d, 0.5), q, new THREE.Vector3(r, L, r));
      mesh.setMatrixAt(i, m);
    });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    return mesh;
  }
  function solid(material, geometry, x = 0, y = 0, z = 0) {
    const mesh = new AFRAME.THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
  // Doku koordinatlarını (0-1) metreye çevirir: a ve b, yüzeyin iki yöndeki boyu.
  function metre(g, a, b) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * a, uv.getY(i) * b); return g; }
  // Kenarları pahlı kutu: ışık kenarda parlar, kesilmiş karton gibi durmaz. corner: köşe yuvarlaklığı
  function block(w, h, d, bevel = 0.003, corner = 0) {
    const THREE = AFRAME.THREE, s = new THREE.Shape(), x = w / 2 - bevel, y = h / 2 - bevel, r = Math.max(corner, 1e-4);
    s.moveTo(-x + r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
    return new THREE.ExtrudeGeometry(s, { depth: d - 2 * bevel, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: corner ? 6 : 1 }).translate(0, 0, bevel - d / 2);
  }
  // Kutuları tek parçada toplar. list: [w, h, d, x, y, z, pah, köşe]
  function blocks(material, list) {
    return solid(material, AFRAME.THREE.BufferGeometryUtils.mergeGeometries(list.map(([w, h, d, x, y, z, bevel, corner]) => block(w, h, d, bevel, corner).translate(x, y, z))));
  }
  function tube(material, points, r, segments = 48) {
    const THREE = AFRAME.THREE;
    return solid(material, metre(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), segments, r, 8), 1, 0.05));
  }
  const lathe = (list, n = 40, size = 0.2) => metre(new AFRAME.THREE.LatheGeometry(list.map(([x, y]) => new AFRAME.THREE.Vector2(x, y)), n), size, size / 2);
  // Yay: x ekseni boyunca, a ile b arasında
  function coil(material, a, b, radius, turns) {
    const THREE = AFRAME.THREE, P = [];
    for (let i = 0; i <= turns * 12; i++) { const t = i / (turns * 12), k = t * turns * 2 * Math.PI; P.push(new THREE.Vector3(a + (b - a) * t, Math.cos(k) * radius, Math.sin(k) * radius)); }
    return solid(material, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), turns * 14, 0.0034, 6));
  }

  /* Kalaslar tek tek kesilmiş tahtalardır: her biri dokunun başka bir tahtasını kullanır, tonu ve başlangıcı
     farklıdır. Boyu x, eni z, kalınlığı y yönündedir; matrix ile yerine konur. */
  const DIKIS = [0.058, 0.213, 0.335, 0.484, 0.639, 0.794, 0.916]; // dokudaki tahtaların ekleri (üstten)
  class Tahtalar {
    constructor(seed) { this.rnd = random(seed); this.p = []; this.n = []; this.uv = []; this.c = []; this.i = []; }
    add(L, W, t, matrix, tone = 1) {
      const THREE = AFRAME.THREE, { rnd } = this, k = Math.floor(rnd() * 6), v0 = 1 - DIKIS[k + 1] + 0.008, v1 = 1 - DIKIS[k] - 0.008, u0 = rnd(), x = L / 2, z = W / 2, y = t / 2, b = Math.min(0.0035, t / 5);
      const shade = tone * (0.82 + 0.3 * rnd()), grey = 0.96 + 0.07 * rnd(), C = [shade * 1.02, shade, shade * grey], N = new THREE.Matrix3().getNormalMatrix(matrix), v = new THREE.Vector3();
      const U = a => u0 + (a + x) / 2.1, V = c => v0 + (c + z) / W * (v1 - v0);
      const face = (normal, list, dark = 1) => {
        const at = this.p.length / 3; v.set(...normal).applyMatrix3(N).normalize(); const nn = v.toArray();
        for (const [a, d, c, s = 0] of list) { v.set(a, d, c).applyMatrix4(matrix); this.p.push(v.x, v.y, v.z); this.n.push(...nn); this.uv.push(U(a + s), V(c) + (Math.abs(normal[1]) < 0.5 ? (d + y) * 0.4 : 0)); this.c.push(...C.map(q => q * dark)); }
        this.i.push(at, at + 1, at + 2, at, at + 2, at + 3);
      };
      const X = x - b, Z = z - b, Y = y - b, h = Math.SQRT1_2;
      face([0, 1, 0], [[-X, y, Z], [X, y, Z], [X, y, -Z], [-X, y, -Z]]); face([0, -1, 0], [[-X, -y, -Z], [X, -y, -Z], [X, -y, Z], [-X, -y, Z]], 0.7);
      for (const s of [1, -1]) {
        face([0, h, s * h], s > 0 ? [[-X, Y, z], [X, Y, z], [X, y, Z], [-X, y, Z]] : [[X, Y, -z], [-X, Y, -z], [-X, y, -Z], [X, y, -Z]], 0.95);
        face([s * h, h, 0], s > 0 ? [[x, Y, Z], [x, Y, -Z], [X, y, -Z], [X, y, Z]] : [[-x, Y, -Z], [-x, Y, Z], [-X, y, Z], [-X, y, -Z]], 0.9);
        face([0, 0, s], s > 0 ? [[-X, -Y, z], [X, -Y, z], [X, Y, z], [-X, Y, z]] : [[X, -Y, -z], [-X, -Y, -z], [-X, Y, -z], [X, Y, -z]], 0.72);
        face([s, 0, 0], s > 0 ? [[x, -Y, Z, 0], [x, -Y, -Z, 0], [x, Y, -Z, 0.01], [x, Y, Z, 0.01]] : [[-x, -Y, -Z, 0], [-x, -Y, Z, 0], [-x, Y, Z, 0.01], [-x, Y, -Z, 0.01]], 0.55);
      }
    }
    mesh(material) {
      const THREE = AFRAME.THREE, g = new THREE.BufferGeometry();
      for (const [name, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.uv, 2], ['color', this.c, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, n));
      g.setIndex(this.i);
      return solid(material, g);
    }
  }

  root.Yapi = {
    materials() {
      const THREE = AFRAME.THREE, metal = (color, roughness, metalness) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
      const one = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
      this.surfaces = []; this.toz = { value: new THREE.Vector4(0.4, 0.3, 0.2, 0) };
      this.plain = { metal: one(128, 128, 128), boya: one(255, 255, 255), tahta: one(150, 122, 92), normal: one(128, 128, 255) };
      this.plain.tahta.colorSpace = THREE.SRGBColorSpace;
      const paint = (color, roughness = 0.42, more) => surface(this, 'boya', { color, roughness, metalness: 0, ...more }); this.paint = paint;
      this.m = {
        steel: surface(this, 'metal', { color: '#c3c8c9', roughness: 0.5, metalness: 0.55 }), frame: paint('#2f4a3a', 0.5), dark: surface(this, 'metal', { color: '#3a4043', roughness: 0.55, metalness: 0.55 }),
        band: surface(this, 'metal', { color: '#77726a', roughness: 0.62, metalness: 0.5 }), yellow: paint('#e2a90f'), red: paint('#b8231b', 0.45), white: paint('#e9e8e0', 0.48), rubber: metal('#1b1d1f', 0.88, 0),
        chrome: metal('#eef1f2', 0.2, 0.92), brass: metal('#b98a3a', 0.32, 0.85), copper: metal('#b0602a', 0.36, 0.75),
        wood: surface(this, 'tahta', { roughness: 0.86, metalness: 0, vertexColors: true, normalMap: this.plain.normal }),
        // Açı ölçer: atış açısı buradan da okunur.
        dial: new THREE.MeshStandardMaterial({ roughness: 0.5, side: THREE.DoubleSide, map: this.canvas(1024, 1024, (c, w) => {
          c.fillStyle = '#f6f4ec'; c.fillRect(0, 0, w, w);
          c.strokeStyle = '#c4281f'; c.lineWidth = 7; c.beginPath(); c.arc(0, w, 700, -Math.PI / 2, 0); c.stroke();
          c.strokeStyle = c.fillStyle = '#1c1f21'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.font = '600 74px ' + root.Yazi.FONT;
          for (let a = 0; a <= 90; a++) {
            const k = a * RAD, x = Math.cos(k), y = Math.sin(k), long = a % 10 === 0 ? 76 : a % 5 === 0 ? 52 : 26;
            c.lineWidth = a % 10 === 0 ? 9 : 4;
            c.beginPath(); c.moveTo(x * 1008, w - y * 1008); c.lineTo(x * (1008 - long), w - y * (1008 - long)); c.stroke();
            if (a % 15 === 0 && a > 0 && a < 90) c.fillText(a + '°', x * 850, w - y * 850);
          }
        }) })
      };
      const d = this.m.dial.map;
      d.repeat.set(2, 2); d.offset.set(-1, -1); d.wrapS = d.wrapT = THREE.RepeatWrapping;
      this.shiny.push(...Object.values(this.m).filter(m => m !== this.m.rubber && m !== this.m.dial && m !== this.m.wood));
    },
    // Dokular gelince malzemelere takılır (ortam.js, dress).
    coat() {
      for (const kind of ['metal', 'boya', 'tahta']) this.texture(kind, t => this.surfaces.forEach(([k, m]) => { if (k === kind) m.map = t; }));
      this.texture('tahta_n', t => { t.colorSpace = AFRAME.THREE.NoColorSpace; t.needsUpdate = true; this.m.wood.normalMap = t; }); // kabartma renk değildir, olduğu gibi okunur
    },

    // ---- jalon ----
    // Arazi ölçümünde kullanılan, 50 cm'lik kırmızı beyaz kuşaklı 2 metrelik direk; ucu çelik.
    buildPole(tall) {
      const { red, white, steel } = this.m;
      for (let i = 0; i < 4; i++) this.pole.add(rods(i % 2 ? white : red, [[[0, i * 0.5 + (i ? 0 : 0.09), 0], [0, i * 0.5 + 0.5, 0], 0.016]]));
      this.pole.add(solid(steel, lathe([[0.001, 0], [0.012, 0.075], [0.0175, 0.08], [0.0175, 0.095], [0.016, 0.096]], 20, 0.1)), rods(this.m.rubber, [[[0, tall - 0.002, 0], [0, tall + 0.012, 0], 0.0175]]));
      this.poleLabel = root.Yazi.makeLabel(0.14);
      this.poleLabel.write('2 m', 'center');
      this.poleLabel.position.y = tall + 0.12;
      this.pole.add(this.poleLabel);
    },

    // ---- kumanda kutusu ----
    /* "Fırlatma yeri"nde öğrencinin elinin altındaki direkte duran kırmızı mantar düğme. Basınca deney başlar,
       durur (tutma.js). cap'in içinde durduğu grubun y ekseni düğmenin eksenidir; kutu öğrenciye doğru eğiktir. */
    buildBox() {
      const THREE = AFRAME.THREE, { steel, yellow, dark, rubber } = this.m, g = this.box = new THREE.Group(), head = new THREE.Group(), post = 0.93;
      const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
      g.add(rods(steel, [[[0, 0.008, 0], [0, post, 0], 0.021]]), solid(steel, block(0.2, 0.2, 0.01, 0.002, 0.012).rotateX(-Math.PI / 2), 0, 0.005, 0),
        rods(dark, corners.map(([x, z]) => [[x * 0.075, 0.008, z * 0.075], [x * 0.075, 0.019, z * 0.075], 0.009])), rods(rubber, [[[0, post - 0.005, 0], [0, post + 0.02, 0], 0.03]]));
      head.position.y = post + 0.045; head.rotation.x = 28 * RAD;
      head.add(solid(yellow, block(0.17, 0.21, 0.075, 0.004, 0.018).rotateX(-Math.PI / 2)));
      const face = solid(new THREE.MeshStandardMaterial({ roughness: 0.55, map: this.canvas(512, 640, (c, w, h) => { // kapaktaki yazılı levha
        c.fillStyle = '#1b1f21'; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#d9b23a'; c.lineWidth = 6; c.strokeRect(14, 14, w - 28, h - 28);
        c.fillStyle = '#f4f2ea'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '700 64px ' + root.Yazi.FONT; c.fillText('BAŞLAT', w / 2, 522); c.font = '600 46px ' + root.Yazi.FONT; c.fillStyle = '#d9b23a'; c.fillText('DURDUR', w / 2, 584);
      }) }), new THREE.PlaneGeometry(0.145, 0.181).rotateX(-Math.PI / 2), 0, 0.0379, 0);
      face.castShadow = false;
      const base = 0.0385, axis = new THREE.Group();
      axis.position.z = -0.03;
      axis.add(solid(steel, lathe([[0, 0], [0.033, 0], [0.033, 0.005], [0.029, 0.009], [0.024, 0.009]]), 0, base, 0));
      head.add(face, axis, rods(dark, corners.map(([x, y]) => [[x * 0.0745, base - 0.004, y * 0.0945], [x * 0.0745, base + 0.0012, y * 0.0945], 0.004])));
      const red = new THREE.MeshStandardMaterial({ color: '#c21a12', roughness: 0.32, emissive: '#ff2a10', emissiveIntensity: 0.12 });
      const cap = this.cap = solid(red, lathe([[0.015, 0], [0.015, 0.012], [0.030, 0.0145], [0.0325, 0.019], [0.032, 0.0245], [0.027, 0.0292], [0.016, 0.0315], [0, 0.032]]), 0, base + 0.007, 0);
      Object.assign(cap.userData, { y: base + 0.007, top: base + 0.039 });
      axis.add(cap);
      this.shiny.push(red);
      g.add(head);
      this.cable = new THREE.Group();
      this.group.add(g, this.cable);
    },
    // Kutunun yeri: (x, z) döşemede, yaw öğrencinin baktığı yön; kablo düzeneğin bağlantı kutusuna (to) gider.
    placeBox(h, x, z, yaw, to) {
      this.box.position.set(x, h, z); this.box.rotation.y = yaw;
      this.empty(this.cable); this.cable.position.y = h;
      const y = 0.012, mid = (a, b, k) => a + (b - a) * k;
      this.cable.add(tube(this.m.rubber, [[x, 0.9, z - 0.035], [x, 0.5, z - 0.05], [x + 0.02, 0.06, z - 0.07], [mid(x, to[0], 0.12), y, mid(z, to[1], 0.14)], [mid(x, to[0], 0.4) + 0.16, y, mid(z, to[1], 0.4) + 0.1], [mid(x, to[0], 0.7) - 0.1, y, mid(z, to[1], 0.7) + 0.12], [to[0], y, to[1] + 0.08], [to[0], 0.035, to[1]]], 0.0055, 72));
    },

    // ---- kule ----
    /* Yüksekliği ayara göre değişen iskele kule; 100 metrenin üstünde balonun taşıdığı döşeme. Bütün ölçüler
       döşemenin üstüne göredir (y = 0 döşeme, yer aşağıda), grup h yüksekliğine konur. Yüksekliği köşelere yazma:
       ekran kartının sayıları 100 km'de 8 mm'lik adımlarla ilerler, baş oynadıkça bütün döşeme titrer. */
    buildTower(h) {
      this.empty(this.tower); this.legs = null; this.tower.position.y = h;
      if (!(h > 0)) return;
      const THREE = AFRAME.THREE, { DECK, KULE, BALON } = root.Ortam, { x0, x1, z0, z1 } = DECK, { steel, yellow, wood, dark } = this.m, tall = h > KULE;
      const M = (x, y, z, rx = 0, ry = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')).setPosition(x, y, z);
      const yer = -h, legs = [], ropes = [], floors = h < 0.6 || tall ? 0 : Math.max(1, Math.round(h / 2)), step = (h - 0.13) / (floors || 1);
      const xs = [x0 + 0.1, (x0 + x1) / 2, x1 - 0.1], zs = [z0 + 0.1, (z0 + z1) / 2, z1 - 0.1], cz = zs[1];
      const planks = new Tahtalar(5381), posts = [];
      if (!tall) for (const x of xs) for (const z of zs) if (x !== xs[1] || z !== zs[1]) {
        posts.push([x, z]); legs.push([[x, yer + 0.02, z], [x, -0.05, z], 0.045]);
        if (h > 0.6) { legs.push([[x, yer, z], [x, yer + 0.014, z], 0.1]); planks.add(0.62, 0.23, 0.045, M(x, yer + 0.0225 - 0.03, z, 0, (x + z) % 0.3), 0.75); } // ayağın altındaki pabuç ve kalas
      }
      if (tall) {
        for (const z of zs) legs.push([[xs[0], -0.15, z], [xs[2], -0.15, z], 0.06]);
        for (const x of xs) legs.push([[x, -0.15, zs[0]], [x, -0.15, zs[2]], 0.06]);
      }
      // Her katta yatay kuşak, iki gözde birbirine ters çapraz ve direklerde bağlantı flanşı
      for (let k = 1; k <= floors; k++) {
        const y = yer + k * step, y0 = y - step;
        for (const i of [0, 1]) {
          const [a, b] = (k + i) % 2 ? [i, i + 1] : [i + 1, i];
          for (const z of [zs[0], zs[2]]) legs.push([[xs[i], y, z], [xs[i + 1], y, z], 0.032], [[xs[a], y0, z], [xs[b], y, z], 0.024]);
          for (const x of [xs[0], xs[2]]) legs.push([[x, y, zs[i]], [x, y, zs[i + 1]], 0.032], [[x, y0, zs[a]], [x, y, zs[b]], 0.024]);
        }
        for (const [x, z] of posts) legs.push([[x, y - 0.006, z], [x, y + 0.006, z], 0.078], [[x, y - 0.05, z], [x, y + 0.05, z], 0.053]);
      }
      // Arka yüzdeki dik merdiven
      if (floors) {
        const x = x0 - 0.06, z = [0.95, 1.4], n = Math.floor((h - 0.1) / 0.3);
        for (const q of z) legs.push([[x, yer, q], [x, 1.05, q], 0.021]);
        for (let k = 1; k <= n; k++) legs.push([[x, yer + k * 0.3, z[0]], [x, yer + k * 0.3, z[1]], 0.0135]);
        for (let y = yer + 2; y < 0; y += 4) for (const q of z) legs.push([[x, y, q], [x0 + 0.1, y, q], 0.012]);
      }

      // Döşeme: 22 cm'lik kalaslar, uçları sac çemberli; altında çelik taşıyıcılar
      const T = 0.045, W = 0.2222, rows = Math.round((z1 - z0) / W), hoops = [], hoop = new THREE.BoxGeometry(1, 1, 1);
      const lay = (a, b, z) => { const y = -T / 2 - 0.0018 * planks.rnd(); planks.add(b - a - 0.006, W - 0.006, T, M((a + b) / 2, y, z)); for (const x of [a + 0.024, b - 0.024]) if (planks.rnd() < 0.72) hoops.push([x, y, z]); };
      const cut = [-4.18, -2.95, -1.72];
      for (let r = 0; r < rows; r++) {
        const z = z0 + (r + 0.5) * W;
        if (r % 2) { lay(x0, cut[1], z); lay(cut[1], x1, z); } else { lay(x0, cut[0], z); lay(cut[0], cut[2], z); lay(cut[2], x1, z); }
      }
      const bands = new THREE.InstancedMesh(hoop, this.m.band, hoops.length), m4 = new THREE.Matrix4();
      hoops.forEach(([x, y, z], i) => bands.setMatrixAt(i, m4.makeScale(0.019, T + 0.0014, W - 0.005).setPosition(x, y, z)));
      bands.receiveShadow = true; bands.computeBoundingSphere();
      const beams = [x0 + 0.12, ...cut, x1 - 0.12].map(x => [[x, -T - 0.026, z0 + 0.02], [x, -T - 0.026, z1 - 0.02], 0.024]);

      /* Korkuluk: sarı boyalı borular, birleşim yerlerinde çelik manşon, diplerinde taban sacı. Atış yönünde
         düzeneğin geçtiği yer (gap) açıktır; merdiven başında zincir vardır. */
      const rail = [], sleeve = [], plates = [], gap = [-1.25, 0.6], gate = [0.85, 1.5], e = 0.05, X0 = x0 + e, X1 = x1 - e, Z0 = z0 + e, Z1 = z1 - e, r = 0.0212;
      const post = (x, z) => { rail.push([[x, 0, z], [x, 1.1, z], r]); plates.push([x, z]); for (const y of [0.55, 1.1]) sleeve.push([[x, y - 0.03, z], [x, y + 0.03, z], 0.0275]); };
      for (const x of [X0, (x0 + x1) / 2, X1]) { post(x, Z0); post(x, Z1); }
      for (const z of [gap[1], (z1 + gap[1]) / 2, gap[0]]) post(X1, z);
      for (const z of [gate[0], gate[1], (gate[1] + z1) / 2]) post(X0, z);
      for (const y of [0.55, 1.1]) {
        for (const z of [Z0, Z1]) rail.push([[X0, y, z], [X1, y, z], r]);
        rail.push([[X0, y, Z0], [X0, y, gate[0]], r], [[X0, y, gate[1]], [X0, y, Z1], r], [[X1, y, gap[1]], [X1, y, Z1], r], [[X1, y, Z0], [X1, y, gap[0]], r]);
        const chain = []; for (let i = 0; i <= 10; i++) { const k = i / 10; chain.push([X0, y - 0.02 - 0.36 * k * (1 - k), gate[0] + (gate[1] - gate[0]) * k]); }
        this.tower.add(tube(dark, chain, 0.0055, 24));
      }
      this.tower.add(blocks(yellow, plates.map(([x, z]) => [0.1, 0.008, 0.1, x, 0.004, z, 0.002])),
        rods(dark, plates.flatMap(([x, z]) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [[x + a * 0.036, 0.007, z + b * 0.036], [x + a * 0.036, 0.017, z + b * 0.036], 0.0075]))));
      // Süpürgelik: ayağa takılan şeyin aşağı düşmesini önleyen tahta
      const kick = (a, b, side) => planks.add(b - a, 0.15, 0.025, M(side === 'z0' || side === 'z1' ? (a + b) / 2 : side === 'x0' ? x0 + 0.015 : x1 - 0.015, 0.078, side === 'z0' ? z0 + 0.015 : side === 'z1' ? z1 - 0.015 : (a + b) / 2,
        side === 'z0' ? -Math.PI / 2 : Math.PI / 2, side === 'x0' ? -Math.PI / 2 : side === 'x1' ? Math.PI / 2 : 0), 0.9);
      kick(x0, cut[1], 'z0'); kick(cut[1], x1, 'z0'); kick(x0, cut[1], 'z1'); kick(cut[1], x1, 'z1');
      kick(z0 + 0.03, gate[0], 'x0'); kick(gate[1], z1 - 0.03, 'x0'); kick(gap[1], z1 - 0.03, 'x1');

      if (tall && this.planet === 'dunya' && h <= BALON) this.buildBalloon(h, ropes);
      if (posts.length) this.tower.add(this.legs = rods(steel, legs)); else this.tower.add(rods(steel, legs));
      if (ropes.length) this.tower.add(rods(dark, ropes));
      this.tower.add(rods(yellow, rail), rods(steel, [...sleeve, ...beams]), planks.mesh(wood), bands);
    },

    /* Döşemeyi taşıyan iki helyum balonu. Aralarında 5 metrelik boşluk vardır: yukarı atılan top (z = 0)
       balonlara çarpmadan geçer, döşemedeki öğrenci de onu bu aralıktan görür. Balonları ayrı tutan bir
       çubuk vardır. Hava inceldikçe gaz genleşir; balon aşağıda dar ve uzun, yukarıda geniş ve yuvarlaktır. */
    buildBalloon(h, ropes) {
      const THREE = AFRAME.THREE, { x0, x1, z0, z1 } = root.Ortam.DECK, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, k = smooth(h / 35000);
      const bar = 14, neck = 17, r = 5.5 + 19 * k, tall = r * (2.5 - 0.75 * k), away = r + 2.5;
      const outline = [];
      for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * Math.PI; outline.push(new THREE.Vector2(Math.max(0.05, r * Math.sin(a) ** (1 + 0.6 * (1 - t))), tall * (1 - Math.cos(a)) / 2)); }
      // İnce plastik zar: dilimlerin kaynak yerleri ve taşıyıcı şeritler boyuna çizgiler oluşturur.
      const skin = this.m.skin || (this.m.skin = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#8f969c', emissiveIntensity: 0.36, roughness: 0.4, metalness: 0, transparent: true, opacity: 0.93, side: THREE.DoubleSide, map: this.canvas(512, 256, (c, w, H) => {
        const f = c.createLinearGradient(0, 0, w, 0); f.addColorStop(0, '#c9ccca'); f.addColorStop(0.08, '#eef0ec'); f.addColorStop(0.5, '#fbfbf8'); f.addColorStop(0.92, '#eaece8'); f.addColorStop(1, '#c4c7c5');
        c.fillStyle = f; c.fillRect(0, 0, w, H);
        c.fillStyle = 'rgba(120,128,132,.55)'; c.fillRect(0, 0, 7, H); c.fillRect(w - 7, 0, 7, H);
        const rnd = random(77); c.globalAlpha = 0.07;
        for (let i = 0; i < 70; i++) { const x = rnd() * w, y = rnd() * H, L = 30 + 120 * rnd(); c.fillStyle = rnd() < 0.5 ? '#7d868b' : '#ffffff'; c.beginPath(); c.ellipse(x, y, 3 + 8 * rnd(), L / 2, (rnd() - 0.5) * 0.35, 0, 7); c.fill(); }
      }) }));
      skin.map.wrapS = skin.map.wrapT = THREE.RepeatWrapping; skin.map.repeat.set(28, 3);
      const shape = new THREE.LatheGeometry(outline, 112);
      for (const side of [-1, 1]) {
        const z = cz + side * away, edge = side < 0 ? z0 + 0.1 : z1 - 0.1;
        for (const x of [x0 + 0.1, x1 - 0.1]) ropes.push([[x, 0, edge], [cx, bar, z], 0.018]);
        ropes.push([[cx, bar, z], [cx, neck, z], 0.03]);
        const balloon = new THREE.Mesh(shape, skin);
        balloon.position.set(cx, neck, z);
        this.tower.add(balloon);
      }
      ropes.push([[cx, bar, cz - away], [cx, bar, cz + away], 0.05]);
    },

    // ---- atış düzeneği ----
    /* stand: yerinde duran parçalar (raylar, mıknatıs kolu); rig: fırlatıcılar. Top fırlatıcının üstüne
       dönecekse fırlatıcı ray üzerinde çekilir (retract). */
    buildRig(h, tur, units) {
      const THREE = AFRAME.THREE, { DECK } = root.Ortam, { dark, steel, frame, chrome, brass, rubber } = this.m, throwers = units.filter(u => !u.release), magnets = units.filter(u => u.release);
      this.empty(this.rig); this.empty(this.stand);
      const vertical = tur === 'dusey', reach = Math.max(...units.map(u => u.x));
      this.back = vertical ? [0, 0, -0.95] : [-1.15, 0, 0];
      const under = 0.026;
      if (throwers.length) {
        const bars = [], feet = [], a = h > 0 ? -1.75 : -1.45;
        if (vertical) for (const z of [-0.6, -1.0]) bars.push([[h > 0 ? DECK.x1 - 0.5 : -0.35, under, z], [reach + 0.35, under, z], 0.0225]);
        else throwers.forEach(u => {
          for (const s of [-1, 1]) bars.push([[a, under, u.z + s * 0.17], [0.42, under, u.z + s * 0.17], 0.019]);
          // Rayları birbirine bağlayan lamalar ve uçtaki bağlantı kutusu
          for (const x of [a + 0.2, -0.65, ...(h > 0 ? [] : [0.2])]) feet.push([0.05, 0.007, 0.46, x, 0.0035, u.z, 0.0015]);
          feet.push([0.012, 0.075, 0.42, a - 0.004, 0.038, u.z, 0.003]);
        });
        const ends = bars.flatMap(([p, q, w]) => { const d = Math.sign(q[0] - p[0]); return [[[q[0] - d * 0.004, q[1], q[2]], [q[0] + d * 0.02, q[1], q[2]], w * 1.2], ...(vertical ? [[[p[0] + d * 0.004, p[1], p[2]], [p[0] - d * 0.02, p[1], p[2]], w * 1.2]] : [])]; });
        this.stand.add(rods(rubber, ends), rods(steel, bars));
        if (feet.length) this.stand.add(blocks(steel, feet));
      }
      const plug = vertical ? [-0.75, -0.45] : tur === 'serbest' ? null : [h > 0 ? -1.66 : -1.36, throwers[0].z + 0.29];
      this.plug = plug || [h > 0 ? DECK.x1 - 0.34 : -0.59, magnets[0].z + 0.06]; // kumanda kablosunun ucu
      if (plug) this.stand.add(blocks(dark, [[0.1, 0.05, 0.075, plug[0], 0.026, plug[1], 0.004, 0.008]]), rods(brass, [[[plug[0], 0.05, plug[1]], [plug[0], 0.056, plug[1]], 0.007]]));
      throwers.forEach(u => {
        const g = new THREE.Group(), r = u.r, arm = new THREE.Group(), zr = r * 0.72, y = -r - 0.004, tint = this.tint(units.indexOf(u));
        // Açıölçer: 14 mm kalınlığında levha, önünde ölçek, kenarında metal şerit, ortasında pirinç mil
        const dial = new THREE.Group(), side = new THREE.Shape();
        side.moveTo(0, 0); side.lineTo(0.468, 0); side.absarc(0, 0, 0.468, 0, Math.PI / 2, false); side.lineTo(0, 0);
        const board = solid(steel, new THREE.ExtrudeGeometry(side, { depth: 0.014, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.002, bevelSegments: 2, curveSegments: 40 }), 0, 0, -0.0165);
        const face = new THREE.Mesh(new THREE.CircleGeometry(0.46, 48, 0, Math.PI / 2), this.m.dial);
        face.position.z = 0.0008; face.receiveShadow = true;
        dial.add(board, face, rods(brass, [[[0, 0, -0.024], [0, 0, 0.012], 0.02], [[0, 0, 0.01], [0, 0, 0.018], 0.011], ...[[0.44, 0.03], [0.03, 0.44], [0.3, 0.3]].map(([x, z]) => [[x, z, 0], [x, z, 0.0042], 0.0065])]));
        dial.position.set(0, r, -0.12);
        // Kızak: açıölçeri ve kolu taşıyan boyalı kutu profil çerçeve; ortası topun yolu için açıktır.
        const p = 0.026, Y = 0.05 + p / 2, list = [[0.7, p, p, 0.03, Y, -0.12], [0.7, p, p, 0.03, Y, 0.12], [p, p, 0.24 + p, -0.32, Y, 0], [p, p, 0.24 + p, 0.38, Y, 0]];
        if (r > 0.02) list.push([0.03, Math.max(0.02, r + 0.02 - Y), 0.012, -0.02, (r + 0.02 + Y) / 2, 0.128]);
        if (vertical) list.push([p, p, 1.04, -0.32, Y, -0.5], [p, p, 1.04, 0.38, Y, -0.5]);
        g.add(dial, blocks(frame, list.map(q => [...q, 0.003, 0.002])));
        // Rayı kavrayan ayaklar, cıvatalar ve sıkma kolu
        const grips = vertical ? [[-0.32, -0.6], [0.38, -0.6], [-0.32, -1.0], [0.38, -1.0]] : [[-0.27, -0.17], [0.33, -0.17], [-0.27, 0.17], [0.33, 0.17]];
        g.add(blocks(dark, grips.map(([x, z]) => [0.075, 0.05, 0.055, x, 0.027, z, 0.004, 0.006])), rods(brass, grips.map(([x, z]) => [[x, 0.05, z], [x, 0.062, z], 0.0085])));
        if (!vertical) g.add(blocks(frame, [[p, p, 0.36, -0.27, Y, 0, 0.003, 0.002], [p, p, 0.36, 0.33, Y, 0, 0.003, 0.002]]), rods(chrome, [[[-0.27, 0.05, 0.19], [-0.31, 0.12, 0.215], 0.005]]), solid(rubber, new THREE.SphereGeometry(0.0125, 16, 12), -0.312, 0.124, 0.217));
        // Kol: topu taşıyan iki kısa kılavuz çubuk, arkasında yaylı itici, ucunda renkli halka
        arm.add(rods(chrome, [[[-0.05, y, -zr], [0.3, y, -zr], 0.0085], [[-0.05, y, zr], [0.3, y, zr], 0.0085]]));
        const back = Math.min(0.2, u.angle > 0 && !vertical && !(h > 0) ? 0.05 : 0.2);
        // İtici: lastik yüzlü tabla, arkasında yay, yayın içinde mil, en arkada pirinç topuz
        const rear = -r - 0.018 - back;
        arm.add(rods(dark, [[[rear - 0.012, 0, 0], [rear, 0, 0], r * 0.8], [[-0.02, 0, 0.12], [-0.02, y, zr], 0.007], [[-0.02, 0, -0.1], [-0.02, y, -zr], 0.007]]));
        const push = new THREE.Group(), spring = coil(chrome, 0, back, r * 0.58, back > 0.1 ? 9 : 4); // atışta birlikte ileri fırlar (ortam.js, retract)
        push.add(rods(dark, [[[-r - 0.018, 0, 0], [-r - 0.006, 0, 0], r * 0.86]]), rods(rubber, [[[-r - 0.006, 0, 0], [-r, 0, 0], r * 0.78]]),
          rods(chrome, [[[rear - 0.03, 0, 0], [-r - 0.018, 0, 0], r * 0.22]]), rods(brass, [[[rear - 0.045, 0, 0], [rear - 0.028, 0, 0], r * 0.42]]));
        spring.position.x = rear;
        arm.add(push, spring);
        const tip = solid(tint, metre(new THREE.TorusGeometry(r + 0.02, 0.008, 12, 40), 0.4, 0.06), 0.3);
        tip.rotation.y = Math.PI / 2;
        arm.add(tip, solid(tint, block(0.46, 0.008, 0.004, 0.001), 0.23, 0, -0.114));
        arm.position.y = r;
        arm.rotation.z = u.angle * RAD;
        g.add(arm);
        g.position.set(u.x, 0, u.z);
        Object.assign(g.userData, { x: u.x, z: u.z, push, spring, back });
        this.rig.add(g);
      });
      /* Elektromıknatıs: akım kesilince demir top ilk hızsız düşer. Kütleleri farklı iki topu
         aynı anda bırakmanın okul laboratuvarındaki yolu da budur. */
      if (magnets.length) {
        const top = 2 * Math.max(...magnets.map(u => u.r)) + 0.32, z = magnets[0].z, x0 = h > 0 ? DECK.x1 - 0.35 : -0.6, foot = tur === 'yatay' ? z - 0.35 : z;
        const list = [[[x0, 0.01, foot], [x0, top + 0.05, foot], 0.03], [[x0 - 0.1, top, foot], [reach + 0.12, top, foot], 0.024], [[x0, 0.03, foot], [x0 + 0.55 * top, top, foot], 0.012]];
        if (foot !== z) list.push([[0, top, foot], [0, top, z], 0.02]);
        this.stand.add(rods(steel, list), blocks(frame, [[0.26, 0.012, 0.26, x0, 0.006, foot, 0.003, 0.012], [0.09, 0.07, 0.085, x0, top, foot, 0.004, 0.008]]),
          rods(dark, [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [[x0 + a * 0.1, 0.01, foot + b * 0.1], [x0 + a * 0.1, 0.024, foot + b * 0.1], 0.011])));
        for (const u of magnets) {
          const g = new THREE.Group(), y = 2 * u.r, wire = [];
          for (let i = 0; i < 13; i++) for (let k = 0; k < 5; k++) { const a = (k / 5 - 0.5) * Math.PI; wire.push([0.046 + 0.0042 * Math.cos(a), 0.049 + i * 0.0078 + 0.0039 * Math.sin(a)]); } // bakır tel sarımı
          g.add(solid(this.m.copper, lathe(wire, 36)), rods(dark, [[[0, 0.002, 0], [0, 0.17, 0], 0.026], [[0, 0.038, 0], [0, 0.045, 0], 0.055], [[0, 0.147, 0], [0, 0.156, 0], 0.055], [[0, 0.156, 0], [0, top - y, 0], 0.01]]));
          g.position.set(u.x, y, u.z);
          this.stand.add(g, tube(rubber, [[u.x + 0.03, y + 0.156, u.z], [u.x + 0.035, y + 0.2, u.z], [u.x - 0.01, top - 0.02, foot === z ? u.z + 0.03 : u.z - 0.05], [x0 + 0.06, top - 0.045, foot + 0.03], [x0 + 0.02, top - 0.12, foot + 0.045], [x0 + 0.01, 0.06, foot + 0.045]], 0.004, 40));
        }
      }
      this.slide = null;
    },
    // Fırlatıcının ucundaki halka ve ibre, attığı topla aynı renktedir.
    tint(i) { return (this.tints || (this.tints = [1, 2, 3, 4].map(k => this.paint(root.Sahne.COLORS['c' + k], 0.4))))[i]; }
  };
})(self);
