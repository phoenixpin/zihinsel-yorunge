/* ortam.js: gerçekçi açık hava atış sahası. Gökyüzü, çim, güneş ve gölgeler, atış kulesi,
   fırlatıcı ve boyu bilinen jalon. Bütün ölçüler gerçektir (1 birim = 1 metre).
   Zemindeki çizgiler ve topun gölgesi ayrı nesne değildir, zemin gölgelendiricisinde
   hesaplanır: tek çizimle biter, uzaktan bakınca da titremez. */
(function (root) {
  const LANE = 6;                        // biçilmiş şeridin yarı genişliği (m)
  const SUN = 62 * Math.PI / 180;        // güneşin ufuktan yüksekliği
  const SUN_IN_SKY = 0.6;                // güneşin gökyüzü görselindeki yatay yeri (0-1)
  const SKY_SPAN = 1156 / 2048;          // görselin başucundan aşağı kapladığı açı / 180°
  const DECK = { x0: -4.8, x1: 0.8, z0: -1.6, z1: 4.4 }; // kulenin üst döşemesi
  const JALON = 2;                       // jalonun boyu (m)

  /* Güneş, yandan bakan gözlemcinin tam arkasındadır; gölgeler ondan uzağa düşer.
     Böylece topun gölgesi topla aynı x değerinde kalır ve yatay hareketi gösterir. */
  const sunDirection = () => new AFRAME.THREE.Vector3(0, Math.sin(SUN), Math.cos(SUN));

  const GROUND_HEAD = `
    uniform sampler2D cim; uniform vec3 merkez; uniform float ufuk, uzunluk, anaAralik, araAralik, cizgi, daire;
    uniform vec4 golge[2]; varying vec3 vSaha;
    float rast(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
    float dalga(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(rast(i), rast(i + vec2(1, 0)), f.x), mix(rast(i + vec2(0, 1)), rast(i + 1.), f.x), f.y);
    }
    // d: çizginin ortasına uzaklık, g: yarı genişlik. Bir pikselden ince çizgi solar, titremez.
    float serit(float d, float g, float piksel) {
      float k = max(g, piksel * .6);
      return (1. - smoothstep(k - piksel * .5, k + piksel * .5, abs(d))) * min(1., g / k + .25);
    }
    float tekrar(float x, float a) { return abs(fract(x / a + .5) - .5) * a; }`;

  const GROUND_BODY = `
    vec2 p = vSaha.xz;
    float px = max(fwidth(p.x), 1e-4), pz = max(fwidth(p.y), 1e-4);
    float uzak = distance(vSaha, merkez);
    /* Çim dokusu yakında gerçek boyundadır (1,9 m'lik kare). Uzaklık her ikiye katlandığında bir
       kat büyüğüne yumuşakça geçilir; yoksa uzakta düz renge döner. Türevler elle verilir,
       kat sınırlarında iz kalmaz. */
    float kat = max(0., log2(uzak / 5.)), k0 = exp2(-floor(kat)) / 1.9;
    vec2 tx = dFdx(p), ty = dFdy(p), q = p.yx * .83 + .37;
    vec3 ince = textureGrad(cim, p * k0, tx * k0, ty * k0).rgb;
    vec3 kaba = textureGrad(cim, q * k0 * .5, tx.yx * .83 * k0 * .5, ty.yx * .83 * k0 * .5).rgb;
    float gecis = smoothstep(0., 1., fract(kat));
    vec3 doku = mix(ince, kaba, .3 + .4 * gecis) / vec3(.1208, .1553, .0318);
    doku = mix(vec3(dot(doku, vec3(.3, .6, .1))), doku, .45);
    float leke = dalga(p / 3.1) * .35 + dalga(p / 11.) * .4 + dalga(p / 43.) * .25;
    // Ot öbekleri: doku uzakta düzleşince çayırın pürüzlü görünmesini sağlar.
    float obek = ((dalga(p * vec2(2.3, 1.1)) - .5) * .3 + (dalga(p * vec2(.8, .4) + 7.) - .5) * .3) * smoothstep(3., 14., uzak);

    // Doğal çayır ile ortadaki biçilmiş şerit
    vec3 renk = mix(vec3(.105, .130, .036), vec3(.205, .190, .066), leke) * (1. + obek);
    float kenar = LANE + (dalga(p * 1.7) - .5) * .5;
    float bicik = (1. - smoothstep(kenar - .15, kenar + .15 + pz, abs(p.y))) * smoothstep(-9.2, -8.8, p.x)
      * (1. - smoothstep(uzunluk + 9.8, uzunluk + 10.2, p.x));
    float yon = smoothstep(-.15, .15, sin(p.x * PI / 5.) / max(1., px)) * 2. - 1.;  // 5 metrelik biçim izleri
    renk = mix(renk, mix(vec3(.088, .142, .034), vec3(.118, .168, .046), leke) * (1. + .07 * yon), bicik) * doku;

    // Atış dairesi (gülle atmadaki gibi 2,135 m) ve zemine boyanmış uzaklık çizgileri
    float r = length(p), pr = max(px, pz);
    vec3 beton = vec3(.42, .41, .385) * (.86 + .2 * dalga(p * 9.) + .1 * dalga(p * 61.));
    float cember = serit(r - 1.0675, .02, pr);
    renk = mix(renk, mix(beton, vec3(.75), cember), daire * (1. - smoothstep(1.07, 1.07 + pr, r)));
    float boya = 0.;
    float icinde = step(-cizgi, p.x) * step(p.x, uzunluk + cizgi) * mix(1., step(1.09, r), daire);
    boya = max(boya, serit(p.y, cizgi, pz));
    boya = max(boya, serit(tekrar(p.x, anaAralik), cizgi, px) * (1. - smoothstep(LANE - .5, LANE - .5 + pz, abs(p.y))));
    boya = max(boya, serit(tekrar(p.x, araAralik), cizgi * .7, px) * (1. - smoothstep(anaAralik * .08, anaAralik * .08 + pz, abs(p.y))));
    renk = mix(renk, vec3(.80, .81, .77) * mix(vec3(1.), doku, .22), boya * icinde * .92);

    // Topların güneş gölgesi: xy yer, z yarıçap, w kenar yumuşaklığı
    for (int i = 0; i < 2; i++) {
      vec4 g = golge[i];
      if (g.z > 0.) {
        float d = length((p - g.xy) * vec2(1., ${Math.sin(SUN).toFixed(4)})), y = g.w + pr;
        renk *= 1. - .68 * (1. - smoothstep(g.z - y, g.z + y, d)) * min(1., g.z / y);
      }
    }
    renk = mix(renk, vec3(.150, .132, .052) * doku * (1. + obek * .6), smoothstep(ufuk * .1, ufuk * .5, uzak) * (1. - bicik));
    diffuseColor.rgb = renk;
    diffuseColor.a = 1. - smoothstep(ufuk * .6, ufuk, uzak);`.replace(/LANE/g, LANE.toFixed(1));

  // Çok sayıda çubuk veya kutuyu tek çizimde gösterir.
  function rods(material, list) {
    const THREE = AFRAME.THREE, up = new THREE.Vector3(0, 1, 0);
    const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 10), material, list.length);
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
  function box(material, w, h, d, x, y, z) {
    const THREE = AFRAME.THREE, mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
  function empty(group) {
    group.children.slice().forEach(o => {
      if (o.children.length) empty(o);
      group.remove(o);
      if (o.geometry && !o.isSprite) o.geometry.dispose();
      if (o.isInstancedMesh) o.dispose();
    });
  }
  function canvas(w, h, paint) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    paint(c.getContext('2d'), w, h);
    const t = new AFRAME.THREE.CanvasTexture(c);
    t.colorSpace = AFRAME.THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  AFRAME.registerComponent('ortam', {
    init() {
      const THREE = AFRAME.THREE, scene = this.el, renderer = scene.renderer;
      this.group = new THREE.Group();
      this.tower = new THREE.Group();
      this.launcher = new THREE.Group();
      this.pole = new THREE.Group();
      this.group.add(this.tower, this.launcher, this.pole);
      scene.object3D.add(this.group);

      this.lights();
      this.sky();
      this.ground();
      this.materials();
      this.grass();
      this.buildPole();
      scene.systems.shadow.setShadowMapEnabled(true);
      renderer.shadowMap.type = THREE.PCFShadowMap;
      // Görseller sayfanın sonunda yüklenir; o zamana kadar düz renkli zemin görünür.
      if (root.Gorseller) this.loadImages();
      else document.addEventListener('DOMContentLoaded', () => this.loadImages(), { once: true });
    },

    lights() {
      const THREE = AFRAME.THREE;
      this.sun = new THREE.DirectionalLight('#fff4e2', 2.45);
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(2048, 2048);
      this.sun.shadow.bias = -0.0004;
      this.sun.shadow.normalBias = 0.02;
      this.sun.shadow.autoUpdate = false; // kule ve fırlatıcı durağan; yalnızca değişince çizilir
      this.group.add(this.sun, this.sun.target, new THREE.HemisphereLight('#cfe0f5', '#6f7348', 1.25));
    },

    sky() {
      const THREE = AFRAME.THREE;
      const geometry = new THREE.SphereGeometry(1000, 64, 32, 0, Math.PI * 2, 0, Math.PI * SKY_SPAN);
      geometry.scale(-1, 1, 1);
      this.dome = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: '#b9cfe8', depthWrite: false, depthTest: false, fog: false }));
      this.dome.renderOrder = -10;
      this.dome.frustumCulled = false;
      this.dome.rotation.y = SUN_IN_SKY * Math.PI * 2 - Math.PI / 2;
      this.group.add(this.dome);
    },

    ground() {
      const THREE = AFRAME.THREE;
      const white = canvas(1, 1, c => { c.fillStyle = '#6b7a3a'; c.fillRect(0, 0, 1, 1); });
      const v = value => ({ value });
      this.u = { cim: v(white), merkez: v(new THREE.Vector3()), ufuk: v(420), uzunluk: v(40), anaAralik: v(10), araAralik: v(2),
        cizgi: v(0.05), daire: v(1), golge: v([new THREE.Vector4(), new THREE.Vector4()]) };
      const material = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false });
      material.onBeforeCompile = s => {
        Object.assign(s.uniforms, this.u);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSaha;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvSaha = (modelMatrix * vec4(transformed, 1.)).xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GROUND_HEAD)
          .replace('#include <map_fragment>', GROUND_BODY);
      };
      this.floor = new THREE.Mesh(new THREE.CircleGeometry(1, 96), material);
      this.floor.rotation.x = -Math.PI / 2;
      this.floor.renderOrder = -5;
      this.floor.receiveShadow = true;
      this.floor.frustumCulled = false;
      this.group.add(this.floor);
    },

    materials() {
      const THREE = AFRAME.THREE, metal = (color, roughness, metalness) =>
        new THREE.MeshStandardMaterial({ color, roughness, metalness });
      this.m = {
        steel: metal('#dfe4e5', 0.45, 0.35), dark: metal('#3c4347', 0.5, 0.6), yellow: metal('#e3b21c', 0.45, 0.1),
        red: metal('#c4281f', 0.5, 0), white: metal('#f1f1ec', 0.5, 0),
        wood: new THREE.MeshStandardMaterial({ roughness: 0.85, map: canvas(512, 512, (c, w, h) => {
          for (let i = 0; i < 16; i++) {
            const y = i * h / 16, tone = 150 + (i * 37 % 29);
            c.fillStyle = `rgb(${tone + 28},${tone},${tone - 42})`; c.fillRect(0, y, w, h / 16);
            c.globalAlpha = 0.12; c.fillStyle = '#4b3418';
            for (let k = 0; k < 9; k++) c.fillRect((i * 97 + k * 61) % w, y + (k * 13 + i * 5) % 30, 90 + k * 23, 1);
            c.globalAlpha = 1; c.fillStyle = '#3a2b18'; c.fillRect(0, y, w, 2);
          }
        }) }),
        // Açı ölçer: atış açısı buradan da okunur.
        dial: new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide, map: canvas(1024, 1024, (c, w) => {
          c.fillStyle = '#f4f3ee'; c.fillRect(0, 0, w, w);
          c.strokeStyle = c.fillStyle = '#1c1f21'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.font = '600 62px ' + root.Yazi.FONT;
          for (let a = 0; a <= 90; a++) {
            const k = a * Math.PI / 180, x = Math.cos(k), y = Math.sin(k), long = a % 10 === 0 ? 70 : a % 5 === 0 ? 48 : 24;
            c.lineWidth = a % 10 === 0 ? 8 : 4;
            c.beginPath(); c.moveTo(x * 1008, w - y * 1008); c.lineTo(x * (1008 - long), w - y * (1008 - long)); c.stroke();
            if (a % 15 === 0 && a > 0 && a < 90) c.fillText(a + '°', x * 870, w - y * 870);
          }
        }) })
      };
      this.m.dial.map.repeat.set(2, 2); this.m.dial.map.offset.set(-1, -1);
      this.m.dial.map.wrapS = this.m.dial.map.wrapT = THREE.RepeatWrapping;
      this.shiny = [this.m.steel, this.m.dark, this.m.yellow, this.m.red, this.m.white];
    },

    /* Gözlemcinin çevresindeki çayır otları. Yakındaki gerçek derinlik, VR'da orada olma
       hissini en çok artıran ayrıntıdır; uzakta yalnızca doku kalır. */
    grass() {
      const THREE = AFRAME.THREE, position = [], color = [], BLADES = 7;
      for (let i = 0; i < BLADES; i++) {
        const a = i * 2.4, r = 0.02 + 0.06 * (i % 3), x = Math.cos(a) * r, z = Math.sin(a) * r;
        const h = 0.6 + 0.4 * ((i * 5) % 7) / 6, lean = 0.12 + 0.1 * (i % 3), w = 0.006;
        const sx = -Math.sin(a * 1.7) * w, sz = Math.cos(a * 1.7) * w;
        position.push(x - sx, 0, z - sz, x + sx, 0, z + sz, x + Math.cos(a) * lean, h, z + Math.sin(a) * lean);
        color.push(0.42, 0.42, 0.42, 0.42, 0.42, 0.42, 1.25, 1.25, 1.15);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
      const count = AFRAME.utils.device.isMobile() || AFRAME.utils.device.isMobileVR() ? 3500 : 7000;
      this.blades = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), count);
      this.blades.frustumCulled = false;
      this.group.add(this.blades);
    },
    placeGrass(cx, cz) {
      const key = cx.toFixed(1) + ',' + cz.toFixed(1);
      if (key === this.grassKey) return;
      this.grassKey = key;
      const THREE = AFRAME.THREE, m = new THREE.Matrix4(), c = new THREE.Color(), q = new THREE.Quaternion();
      const up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
      let seed = 7;
      const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < this.blades.count; i++) {
        const r = 14 * Math.pow(random(), 0.75), a = random() * Math.PI * 2;
        p.set(cx + Math.cos(a) * r, 0, cz + Math.sin(a) * r);
        // Biçilmiş şeridin içinde uzun ot olmaz.
        const mown = Math.abs(p.z) < LANE + 0.1 && p.x > -9.1;
        const h = mown ? 0 : (0.12 + 0.2 * random()) * (1 - 0.6 * Math.pow(r / 14, 3));
        s.set(h ? 0.55 + h : 0, h, h ? 0.55 + h : 0);
        m.compose(p, q.setFromAxisAngle(up, random() * 6.28), s);
        this.blades.setMatrixAt(i, m);
        const dry = random();
        this.blades.setColorAt(i, c.setRGB(0.10 + 0.13 * dry, 0.135 + 0.07 * dry, 0.032 + 0.045 * dry));
      }
      this.blades.instanceMatrix.needsUpdate = true;
      this.blades.instanceColor.needsUpdate = true;
    },

    buildPole() {
      // Jalon: arazi ölçümünde kullanılan, 50 cm'lik kırmızı beyaz kuşaklı 2 metrelik direk.
      for (let i = 0; i < 4; i++) this.pole.add(rods(i % 2 ? this.m.white : this.m.red, [[[0, i * 0.5, 0], [0, i * 0.5 + 0.5, 0], 0.022]]));
      this.poleLabel = root.Yazi.makeLabel(0.2, '#33403a');
      this.poleLabel.write('2 m', true);
      this.poleLabel.position.y = JALON + 0.16;
      this.pole.add(this.poleLabel);
      this.pole.position.set(0.4, 0, 1.25); // yakın bakışta fırlatıcının hemen sağında
    },

    loadImages() {
      const THREE = AFRAME.THREE, G = root.Gorseller;
      if (!G) return;
      const load = (src, use) => new THREE.TextureLoader().load(src, t => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = Math.min(8, this.el.renderer.capabilities.getMaxAnisotropy());
        use(t);
      });
      load(G.cim, t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; this.u.cim.value = t; });
      load(G.gok, t => {
        this.dome.material.map = t; this.dome.material.color.set('#ffffff'); this.dome.material.needsUpdate = true;
        this.reflections(t.image);
      });
    },
    // Metal yüzeylerde ve toplarda gökyüzü ile çayırın yansıması
    reflections(image) {
      const THREE = AFRAME.THREE;
      const map = canvas(512, 256, (c, w, h) => {
        c.fillStyle = '#5f633a'; c.fillRect(0, 0, w, h);
        const shift = (0.75 - SUN_IN_SKY) * w; // yansıma, gökyüzüyle aynı yöne bakar
        for (const x of [shift, shift - w]) c.drawImage(image, x, 0, w, h * SKY_SPAN);
      });
      map.mapping = THREE.EquirectangularReflectionMapping;
      const pmrem = new THREE.PMREMGenerator(this.el.renderer);
      const env = pmrem.fromEquirectangular(map).texture;
      pmrem.dispose(); map.dispose();
      this.shiny.forEach(m => { m.envMap = env; m.envMapIntensity = 0.75; m.needsUpdate = true; });
    },

    /* Deneyin değişkenleri değişince sahayı yeniler.
       length: uzaklık çizgisinin boyu, major ve minor: ana ve ara çizgi aralığı,
       line: çizgi yarı genişliği, span: görünen alanın genişliği */
    arrange({ h, launches, radii, length, major, minor, line, span }) {
      const u = this.u;
      u.uzunluk.value = length; u.anaAralik.value = major; u.araAralik.value = minor; u.cizgi.value = line;
      u.daire.value = h > 0 ? 0 : 1;
      u.ufuk.value = Math.max(420, span * 6);
      this.floor.scale.setScalar(u.ufuk.value * 1.05);
      const key = JSON.stringify([h, launches, radii]);
      if (key === this.key) return;
      this.key = key;
      this.pole.position.y = this.launcher.position.y = h;
      this.buildTower(h);
      this.buildLauncher(launches, radii);
      const s = this.sun, reach = 5 + h * 0.55, d = sunDirection();
      s.target.position.set(-1.5, h / 2, 0);
      s.position.copy(s.target.position).addScaledVector(d, 40);
      Object.assign(s.shadow.camera, { left: -7, right: 7, top: reach + 3, bottom: -reach - 3, near: 1, far: 80 });
      s.shadow.camera.updateProjectionMatrix();
      s.shadow.needsUpdate = true;
    },

    // Yüksekliği ayara göre değişen iskele kule
    buildTower(h) {
      empty(this.tower);
      if (!(h > 0)) return;
      const { x0, x1, z0, z1 } = DECK, steel = [], rail = [], floors = Math.max(1, Math.round(h / 2)), step = (h - 0.12) / floors;
      const xs = [x0 + 0.1, (x0 + x1) / 2, x1 - 0.1], zs = [z0 + 0.1, (z0 + z1) / 2, z1 - 0.1];
      for (const x of xs) for (const z of zs) if (x !== xs[1] || z !== zs[1]) steel.push([[x, 0, z], [x, h - 0.05, z], 0.05]);
      // Her katta yatay kuşak ve iki gözde birbirine ters çapraz
      for (let k = 1; k <= floors; k++) {
        const y = k * step, y0 = y - step;
        for (const i of [0, 1]) {
          const [a, b] = (k + i) % 2 ? [i, i + 1] : [i + 1, i];
          for (const z of [zs[0], zs[2]]) steel.push([[xs[i], y, z], [xs[i + 1], y, z], 0.036], [[xs[a], y0, z], [xs[b], y, z], 0.026]);
          for (const x of [xs[0], xs[2]]) steel.push([[x, y, zs[i]], [x, y, zs[i + 1]], 0.036], [[x, y0, zs[a]], [x, y, zs[b]], 0.026]);
        }
      }
      // Korkuluk; atış yönünde fırlatıcının önü açıktır.
      const post = (x, z) => rail.push([[x, h, z], [x, h + 1.1, z], 0.022]);
      for (const x of [x0 + 0.05, (x0 + x1) / 2, x1 - 0.05]) { post(x, z0 + 0.05); post(x, z1 - 0.05); }
      for (const z of [0.7, (z1 + 0.7) / 2]) post(x1 - 0.05, z);
      post(x0 + 0.05, (z0 + z1) / 2); post(x1 - 0.05, -0.7);
      for (const y of [h + 0.55, h + 1.1]) {
        for (const z of [z0 + 0.05, z1 - 0.05]) rail.push([[x0 + 0.05, y, z], [x1 - 0.05, y, z], 0.02]);
        rail.push([[x0 + 0.05, y, z0 + 0.05], [x0 + 0.05, y, z1 - 0.05], 0.02], [[x1 - 0.05, y, 0.7], [x1 - 0.05, y, z1 - 0.05], 0.02],
          [[x1 - 0.05, y, z0 + 0.05], [x1 - 0.05, y, -0.7], 0.02]);
      }
      this.tower.add(rods(this.m.steel, steel), rods(this.m.yellow, rail),
        box(this.m.wood, x1 - x0, 0.06, z1 - z0, (x0 + x1) / 2, h - 0.03, (z0 + z1) / 2));
    },

    // Yaylı fırlatıcı: iki kılavuz çubuk, arkadaki itici ve açı ölçer
    buildLauncher(launches, radii) {
      const THREE = AFRAME.THREE;
      empty(this.launcher);
      const pivot = radii[0], dial = new THREE.Mesh(new THREE.CircleGeometry(0.62, 40, 0, Math.PI / 2), this.m.dial);
      dial.position.set(0, pivot, -0.13);
      dial.castShadow = dial.receiveShadow = true;
      this.launcher.add(dial, box(this.m.dark, 0.9, 0.03, 0.05, 0.18, 0.015, -0.13), box(this.m.dark, 0.9, 0.03, 0.05, 0.18, 0.015, 0.13));
      this.launcher.add(rods(this.m.dark, [[[-0.2, 0.02, -0.13], [-0.2, 0.02, 0.13], 0.012], [[0.55, 0.02, -0.13], [0.55, 0.02, 0.13], 0.012],
        [[0.62, 0, -0.13], [0.62, pivot, -0.13], 0.012]]));
      launches.forEach((angle, i) => {
        const r = radii[i], arm = new THREE.Group(), z = r * 0.72, y = -r - 0.004;
        arm.add(rods(this.m.steel, [[[-0.04, y, -z], [0.74, y, -z], 0.009], [[-0.04, y, z], [0.74, y, z], 0.009]]));
        arm.add(rods(this.m.dark, [[[-r - 0.012, 0, 0], [-r, 0, 0], r * 0.85], [[-r - 0.2, 0, 0], [-r - 0.012, 0, 0], r * 0.45]]));
        const tip = new THREE.Mesh(new THREE.TorusGeometry(r + 0.022, 0.009, 10, 32),
          new THREE.MeshStandardMaterial({ color: root.Sahne.COLORS['c' + (i + 1)], roughness: 0.4 }));
        tip.rotation.y = Math.PI / 2; tip.position.x = 0.74; tip.castShadow = true;
        arm.add(tip);
        arm.position.y = r;
        arm.rotation.z = angle * Math.PI / 180;
        this.launcher.add(arm);
      });
    },

    // i. topun zemindeki gölgesi: x yatay konum, y alt noktanın yüksekliği, r çizilen yarıçap
    ballShadow(i, x, y, r, on) {
      const g = this.u.golge.value[i], height = y + r;
      g.set(x, -height / Math.tan(SUN), on ? r : 0, 0.0047 * height / Math.sin(SUN));
    },

    // eye: gözün yeri; near: gözlemci yerde ve yakında mı?
    follow(eye, near) {
      this.dome.position.copy(eye);
      this.u.merkez.value.copy(eye);
      this.floor.position.set(eye.x, 0, eye.z);
      this.blades.visible = near;
      if (near) this.placeGrass(Math.round(eye.x / 2) * 2, Math.round(eye.z / 2) * 2);
    }
  });

  root.Ortam = { DECK, LANE };
})(self);
