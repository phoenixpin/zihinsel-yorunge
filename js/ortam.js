/* ortam.js: gerçekçi açık hava atış sahası. Dünya, Mars ve Ay için gökyüzü, zemin, güneş ve
   gölgeler; atış kulesi, fırlatıcı, mıknatıslı bırakma düzeneği ve boyu bilinen jalon.
   Bütün ölçüler gerçektir (1 birim = 1 metre). Zemindeki çizgiler, kraterler ve topun gölgesi
   ayrı nesne değildir, zemin gölgelendiricisinde hesaplanır: tek çizimle biter, titremez. */
(function (root) {
  const LANE = 6;                        // düzeltilmiş atış şeridinin yarı genişliği (m)
  const SUN_IN_SKY = 0.6;                // güneşin gökyüzü görselindeki yatay yeri (0-1)
  const SKY_SPAN = 1156 / 2048;          // görselin başucundan aşağı kapladığı açı / 180°
  /* Kulenin üst döşemesi. Atış noktası (x = 0) döşemenin dışındadır: dik atılıp geri inen veya
     bırakılan top kuleye çarpmadan yere ulaşır. */
  const DECK = { x0: -5.4, x1: -0.5, z0: -1.6, z1: 4.4 };
  const KULE = 100;                      // iskele kulenin en büyük boyu (m); üstünde balon taşır
  const BALON = 53700;                   // balonla çıkılan rekor yükseklik (m; JAXA, 2013)
  const JALON = 2;                       // jalonun boyu (m)

  /* serit: düzeltilmiş atış alanının renginin çevresine oranı. Çevreden belirgin ayrılmamalı.
     Zemin renkleri doğrusal ışık değeridir; doku, ortalamasına (ort) bölünüp bu renklerle çarpılır.
     gunes: güneşin ufuktan yüksekliği (°). golge: top gölgesinin koyuluğu. */
  const GEZEGEN = {
    dunya: { gok: 'gok', genis: 'gok_genis', zemin: 'cim', ort: [0.1208, 0.1553, 0.0318], kare: 1.9, canli: 0.45, bosRenk: '#b9cfe8',
      dogalA: [0.105, 0.130, 0.036], dogalB: [0.205, 0.190, 0.066], serit: [0.95, 1.04, 0.90],
      uzak: [0.150, 0.132, 0.052], obek: 1, tepe: 3200, bicim: 0.07, krater: 0, gunes: 62, isik: ['#fff4e2', 2.45], yer: ['#cfe0f5', '#6f7348', 1.25],
      golge: 0.68, toz: ['#8a7a4e', '#5f7a35'], hava: 1, altRenk: '#5f633a' },
    mars: { gok: 'mars_gok', zemin: 'mars', ort: [0.2166, 0.1004, 0.0596], kare: 3, canli: 0.8, bosRenk: '#b98f66',
      dogalA: [0.330, 0.150, 0.078], dogalB: [0.440, 0.222, 0.122], serit: [1.05, 1.05, 1.05],
      uzak: [0.415, 0.200, 0.105], obek: 0.35, tepe: 5000, bicim: 0.03, krater: 0.4, gunes: 48, isik: ['#ffe9d2', 2.5], yer: ['#e2b48c', '#8c5236', 1.15],
      golge: 0.6, toz: ['#c08457', '#a8683f'], hava: 0.25, altRenk: '#8a5636' },
    ay: { gok: 'ay_gok', zemin: 'ay', ort: [0.2084, 0.1876, 0.1557], kare: 3.1, canli: 0.25, bosRenk: '#000000',
      dogalA: [0.335, 0.326, 0.308], dogalB: [0.475, 0.462, 0.435], serit: [1.05, 1.05, 1.05],
      uzak: [0.410, 0.399, 0.377], obek: 0.3, tepe: 6000, bicim: 0.02, krater: 1, gunes: 32, isik: ['#fffaf0', 2.75], yer: ['#20242a', '#5c5a55', 0.4],
      golge: 0.93, toz: ['#8d8a84', '#a5a29b'], hava: 0, altRenk: '#5e5c58' }
  };
  const RAD = Math.PI / 180;

  const GROUND_HEAD = `
    uniform sampler2D cim;
    uniform vec2 sahaMerkezi; uniform vec3 merkez, ort, dogalA, dogalB, seritRenk, uzakRenk, isikKat, kazanc, orta;
    uniform sampler2D uk0, uk1; uniform float katSayi, yari[5], uyduGecis, yumusat;
    uniform float yuksek, ufuk, uzunluk, anaAralik, araAralik, cizgi, daire, kare, canli, obekGucu, bicimGucu, krater, gunesSin, gunesCos, golgeKoyu;
    uniform vec4 golge[2]; uniform vec3 iz[2]; varying vec3 vSaha;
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
    float tekrar(float x, float a) { return abs(fract(x / a + .5) - .5) * a; }
    // Kraterlerin güneşe doğru eğimi (dy/dz); a: karelaj, olas: karede krater bulunma olasılığı
    float kraterEgim(vec2 p, float a, float olas) {
      vec2 c = floor(p / a); float e = 0.;
      for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) {
        vec2 k = c + vec2(i, j);
        if (rast(k + a) > olas) continue;
        float R = a * (.05 + .3 * pow(rast(k + 9.), 2.)); vec2 d = p - (k + .2 + .6 * vec2(rast(k + 3.), rast(k + 5.))) * a;
        float L = length(d), q = L / R;
        float m = q < 1. ? .62 * q * (1. - smoothstep(.82, 1., q)) - .3 * smoothstep(.86, 1., q) : -.3 * exp(-(q - 1.) * 4.);
        e += m * d.y / max(L, 1e-3);
      }
      return e;
    }`;

  const GROUND_BODY = `
    vec2 p = vSaha.xz;
    float px = max(fwidth(p.x), 1e-4), pz = max(fwidth(p.y), 1e-4), pr = max(px, pz);
    float uzak = distance(vSaha, merkez);
    /* Zemin dokusu yakında gerçek boyundadır. Uzaklık her ikiye katlandığında bir kat büyüğüne
       yumuşakça geçilir; yoksa uzakta düz renge döner. Türevler elle verilir, kat sınırlarında iz kalmaz. */
    float kat = max(0., log2(uzak / 5.)), k0 = exp2(-floor(kat)) / kare;
    vec2 tx = dFdx(p), ty = dFdy(p), q = p.yx * .83 + .37;
    vec3 ince = textureGrad(cim, p * k0, tx * k0, ty * k0).rgb;
    vec3 kaba = textureGrad(cim, q * k0 * .5, tx.yx * .83 * k0 * .5, ty.yx * .83 * k0 * .5).rgb;
    vec3 doku = mix(ince, kaba, .3 + .4 * smoothstep(0., 1., fract(kat))) / ort;
    doku = mix(vec3(dot(doku, vec3(.3, .6, .1))), doku, canli);
    float leke = dalga(p / 3.1) * .35 + dalga(p / 11.) * .4 + dalga(p / 43.) * .25;
    // Ot ve toprak öbekleri: doku uzakta düzleşince zeminin pürüzlü görünmesini sağlar.
    float obek = obekGucu * ((dalga(p * vec2(2.3, 1.1)) - .5) * .3 + (dalga(p * vec2(.8, .4) + 7.) - .5) * .3) * smoothstep(3., 14., uzak);

    // Doğal zemin ile ortadaki düzeltilmiş şerit
    float kenar = LANE + (dalga(p * 1.7) - .5) * .5;
    // Şeridin uçları yuvarlaktır; kenarında biçilmemiş ota yumuşakça karışır.
    float bicik = 1. - smoothstep(kenar - .35, kenar + .35 + pz, length(vec2(max(abs(p.x - (uzunluk + 1.) * .5) - (uzunluk + 7.) * .5, 0.), p.y)));
    float yon = smoothstep(-.15, .15, sin(p.x * PI / 5.) / max(1., px)) * 2. - 1.;  // 5 metrelik biçim izleri
    // Yerdeyken fotoğraftaki çayırın rengi, uzağa doğru ufuktaki tonuna yaklaşır.
    vec3 renk = mix(mix(dogalA, dogalB, leke) * (1. + obek), uzakRenk * (1. + obek * .6), smoothstep(ufuk * .1, ufuk * .5, uzak)) * doku;
    /* Göz yükselince zeminin rengi doğrudan altındaki uydu görüntüsünden alınır, yalnızca yakın doku
       eklenir. Işık payına (isikKat) bölündüğü için uzay.js'in çizdiği yerle tam aynı tonda çıkar. */
    if (uyduGecis > 0. && katSayi > .5) {
      vec2 y0 = vec2(p.x, -p.y) / yari[0]; vec3 uydu = texture2D(uk0, y0 * .5 + .5).rgb;
      uydu = mix(texture2D(uk1, vec2(p.x, -p.y) / yari[1] * .5 + .5).rgb, uydu, 1. - smoothstep(.72, .98, max(abs(y0.x), abs(y0.y))));
      float orman = ormanlik(uydu) * (1. - krater);
      vec3 ayrinti = mix(vec3(1.), doku, .75) * (1. + obek * .5);
      ayrinti *= mix(1., benek(p, pr), orman);
      uydu = mix(orta, uydu, yumusat);
      if (krater > 0.) uydu *= .86 + .28 * dalga(p / 330.);
      renk = mix(renk, (1. - exp(-uydu * kazanc * ayrinti * 1.25)) / isikKat, uyduGecis);
    }
    if (krater > 0.) {
      float e = kraterEgim(p, 5.5, .5) * (1. - smoothstep(.15, .9, pz)) + kraterEgim(p + 31., 26., .5) * (1. - smoothstep(.8, 4., pz))
        + kraterEgim(p + 77., 120., .4) * (1. - smoothstep(4., 18., pz));
      renk *= mix(1., clamp((gunesSin - e * gunesCos) / gunesSin, .06, 1.7), krater * (1. - bicik));
    }
    renk *= mix(vec3(1.), seritRenk * (1. + bicimGucu * yon), bicik);

    // Atış dairesi (gülle atmadaki gibi 2,135 m) ve zemine çekilmiş uzaklık çizgileri
    float r = length(p);
    float kum = 1. - smoothstep(.002, .012, pr);
    vec3 beton = vec3(.43, .42, .395) * (.72 + .16 * dalga(p * 1.7) + .2 * dalga(p * 9.) + .14 * dalga(p * 61.) + kum * .3 * (dalga(p * 240.) - .5)) * (1. - .16 * smoothstep(.8, 1.05, r));
    float cember = serit(r - 1.0675, .02, pr);
    renk = mix(renk, mix(beton, vec3(.75), cember), daire * (1. - smoothstep(1.07, 1.07 + pr, r)));
    float boya = 0.;
    float icinde = step(-cizgi, p.x) * step(p.x, uzunluk + cizgi) * mix(1., step(1.09, r), daire);
    boya = max(boya, serit(p.y, cizgi, pz));
    boya = max(boya, serit(tekrar(p.x, anaAralik), cizgi, px) * (1. - smoothstep(LANE - .5, LANE - .5 + pz, abs(p.y))));
    boya = max(boya, serit(tekrar(p.x, araAralik), cizgi * .7, px) * (1. - smoothstep(anaAralik * .08, anaAralik * .08 + pz, abs(p.y))));
    if (uzunluk > 0.) renk = mix(renk, vec3(.80, .81, .77) * mix(vec3(1.), doku, .22), boya * icinde * .92);

    for (int i = 0; i < 2; i++) {
      // Topun düştüğü yerde açılan çukur ve saçılan toprak
      if (iz[i].z > 0.) {
        vec2 d = p - iz[i].xy; float L = length(d) / iz[i].z, a = atan(d.y, d.x);
        float sac = 1.6 + 1.1 * dalga(vec2(a * 2.5 + 9., 3.)) + .5 * dalga(vec2(a * 9., 7.));
        renk = mix(renk, dogalA * .55, .8 * (1. - smoothstep(.75, 1.05, L)));
        renk = mix(renk, dogalA * .8, .5 * (1. - smoothstep(sac * .4, sac, L)) * smoothstep(.8, 1.1, L));
      }
      // Topların güneş gölgesi: xy yer, z yarıçap, w kenar yumuşaklığı
      vec4 g = golge[i];
      if (g.z > 0.) {
        float d = length((p - g.xy) * vec2(1., gunesSin)), y = g.w + pr;
        renk *= 1. - golgeKoyu * (1. - smoothstep(g.z - y, g.z + y, d)) * min(1., g.z / y);
      }
    }
    diffuseColor.rgb = renk;
    // Göz yükseldikçe yakın zemin atış yerinin çevresine çekilir; gerisini uzay.js çizer.
    float sinir = length(p - sahaMerkezi) + 160. * (dalga(p / 70.) - .5) + 60. * (dalga(p / 19.) - .5);
    diffuseColor.a = mix(1. - smoothstep(ufuk * .6, ufuk, uzak), 1. - smoothstep(190., 460., sinir), yuksek);`.replace(/LANE/g, LANE.toFixed(1));

  // Çok sayıda çubuğu tek çizimde gösterir. list: [başlangıç, bitiş, yarıçap]
  function rods(material, list) {
    const THREE = AFRAME.THREE, up = new THREE.Vector3(0, 1, 0);
    const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 12), material, list.length);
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
  // Yay: x ekseni boyunca, a ile b arasında
  function coil(material, a, b, radius, turns) {
    const THREE = AFRAME.THREE, P = [];
    for (let i = 0; i <= turns * 12; i++) { const t = i / (turns * 12), k = t * turns * 2 * Math.PI; P.push(new THREE.Vector3(a + (b - a) * t, Math.cos(k) * radius, Math.sin(k) * radius)); }
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), turns * 14, 0.0034, 6), material);
    mesh.castShadow = true;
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
  // Aynı girdiye hep aynı sonucu veren rastgele sayı üreteci
  const random = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

  AFRAME.registerComponent('ortam', {
    init() {
      const THREE = AFRAME.THREE, scene = this.el, renderer = scene.renderer;
      const g = () => new THREE.Group();
      Object.assign(this, { group: g(), tower: g(), rig: g(), stand: g(), pole: g(), shiny: [], textures: {}, env: {}, planet: '' });
      this.group.add(this.tower, this.stand, this.rig, this.pole);
      scene.object3D.add(this.group);
      this.mobile = AFRAME.utils.device.isMobile() || AFRAME.utils.device.isMobileVR();
      this.space = new root.Uzay(this.group, this.mobile, scene);
      this.lights(); this.sky(); this.ground(); this.materials(); this.grass(); this.rocks(); this.dust(); this.buildPole();
      scene.systems.shadow.setShadowMapEnabled(true);
      renderer.shadowMap.type = THREE.PCFShadowMap;
      this.setPlanet('dunya');
      // Görseller sonradan gelir; her paket yüklendiğinde eldeki gezegen yeniden giydirilir.
      document.addEventListener('gorseller', () => this.dress());
      this.loadWide();
    },

    // Geniş ekranda gökyüzünün iki kat ayrıntılısı arkadan yüklenir.
    loadWide() {
      if (this.mobile || !matchMedia('(min-width: 981px)').matches || this.el.renderer.capabilities.maxTextureSize < 8192) return;
      const go = () => { this.fetch('genis/gok-genis'); this.high(); };
      if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
    },
    fetch(name) {
      this.asked = this.asked || new Set();
      if (this.asked.has(name)) return;
      this.asked.add(name);
      const s = document.createElement('script');
      s.src = `../assets/textures/${name}.js?v=${(root.Surumler || {})[name]}`; s.async = true;
      document.head.appendChild(s);
    },
    // Yüksekten görünüşün uydu katmanları; ilk gerektiğinde yüklenir. Hepsi gelince birden gösterilir.
    high() {
      const name = this.planet, names = this.space.layers(name);
      if (name === 'dunya' && !this.clouded) {
        if (!(root.Gorseller || {}).bulut1) this.fetch('uydu/uydu-bulut');
        else { this.clouded = true; this.gently(['bulut0', 'bulut1'], maps => this.space.clouds.maps(...maps)); }
      }
      if (this.layered === name) return;
      if (!names.every(n => (root.Gorseller || {})[n])) { this.fetch('uydu/uydu-' + name); return; }
      this.layered = name;
      this.gently(names, maps => { if (this.planet !== name) return; maps.forEach((t, i) => this.space.setLayer(i, t)); this.space.setCount(maps.length); });
    },
    // Büyük görselleri ekran kartına birer birer, arada bekleyerek aktarır; hepsi birden aktarılırsa görüntü takılır.
    gently(names, done) {
      const maps = [], next = () => {
        if (maps.length === names.length) { done(maps); return; }
        this.texture(names[maps.length], async t => {
          try { await t.image.decode(); } catch (e) { /* çözülemezse aktarım sırasında çözülür */ }
          this.el.renderer.initTexture(t); maps.push(t);
          setTimeout(next, 60);
        });
      };
      next();
    },

    lights() {
      const THREE = AFRAME.THREE, s = this.sun = new THREE.DirectionalLight('#ffffff', 2.4);
      s.castShadow = true;
      s.shadow.mapSize.set(2048, 2048);
      s.shadow.bias = -0.0004; s.shadow.normalBias = 0.02;
      s.shadow.autoUpdate = false; // düzenek durağan; yalnızca değişince çizilir
      this.fill = new THREE.HemisphereLight('#ffffff', '#888888', 1.2);
      this.group.add(s, s.target, this.fill);
    },

    sky() {
      const THREE = AFRAME.THREE;
      const geometry = new THREE.SphereGeometry(1000, 96, 48, 0, Math.PI * 2, 0, Math.PI * SKY_SPAN);
      geometry.scale(-1, 1, 1);
      this.dome = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ depthWrite: false, depthTest: false, fog: false }));
      this.dome.renderOrder = -10;
      this.dome.frustumCulled = false;
      this.dome.rotation.y = SUN_IN_SKY * Math.PI * 2 - Math.PI / 2;
      /* Ay'dan görünen Dünya: gerçekteki gibi yaklaşık 2° genişliğindedir. Güneş gözlemcinin
         arkasında olduğu için karşısındaki Dünya tam yuvarlak aydınlanır. */
      const size = 1000 * Math.tan(2 * RAD), az = 50 * RAD, el = 17 * RAD;
      this.earth = new THREE.Mesh(new THREE.CircleGeometry(size / 2, 48), new THREE.MeshBasicMaterial({ depthWrite: false, depthTest: false, fog: false }));
      this.earth.renderOrder = -9;
      this.earth.frustumCulled = false;
      this.earthAt = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(990);
      this.earth.visible = false;
      this.group.add(this.dome, this.earth);
    },

    ground() {
      const THREE = AFRAME.THREE, v = value => ({ value }), c = () => v(new THREE.Vector3(0.2, 0.2, 0.2));
      this.blank = canvas(1, 1, x => { x.fillStyle = '#808080'; x.fillRect(0, 0, 1, 1); });
      this.u = { cim: v(this.blank), merkez: c(), ort: c(), dogalA: c(), dogalB: c(), seritRenk: c(), uzakRenk: c(), isikKat: c(), uyduGecis: v(0),
        uk0: this.space.u.k0, uk1: this.space.u.k1, katSayi: this.space.u.katSayi, yari: this.space.u.yari, kazanc: this.space.u.kazanc, orta: this.space.u.orta, yumusat: this.space.u.yumusat,
        yuksek: v(0), sahaMerkezi: v(new THREE.Vector2()), ufuk: v(420), uzunluk: v(40), anaAralik: v(10), araAralik: v(2), cizgi: v(0.05), daire: v(1), kare: v(2), canli: v(1), obekGucu: v(1),
        bicimGucu: v(0), krater: v(0), gunesSin: v(1), gunesCos: v(0), golgeKoyu: v(0.7),
        golge: v([new THREE.Vector4(), new THREE.Vector4()]), iz: v([new THREE.Vector3(), new THREE.Vector3()]) };
      const material = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false });
      material.onBeforeCompile = s => {
        Object.assign(s.uniforms, this.u);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSaha;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvSaha = (modelMatrix * vec4(transformed, 1.)).xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GROUND_HEAD + root.Uzay.ORMAN)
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
      const THREE = AFRAME.THREE, metal = (color, roughness, metalness) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
      this.m = {
        steel: metal('#dfe4e5', 0.45, 0.35), dark: metal('#3c4347', 0.5, 0.6), yellow: metal('#e3b21c', 0.45, 0.1),
        chrome: metal('#eef1f2', 0.16, 0.92), brass: metal('#c1913c', 0.28, 0.85), rubber: metal('#1c1f21', 0.9, 0),
        red: metal('#c4281f', 0.5, 0), white: metal('#f1f1ec', 0.5, 0), copper: metal('#b5652b', 0.35, 0.7),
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
          c.fillStyle = '#fbfaf5'; c.fillRect(0, 0, w, w);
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
      this.shiny.push(this.m.steel, this.m.dark, this.m.yellow, this.m.red, this.m.white, this.m.copper, this.m.chrome, this.m.brass);
    },

    /* Gözlemcinin çevresindeki otlar. Her 2 metrelik karenin otları kendine özgüdür;
       yürürken otlar yer değiştirmez, yalnızca uzaktaki kareler eklenip çıkar. */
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
      this.blades = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), this.mobile ? 5000 : 14000);
      this.blades.frustumCulled = false;
      this.group.add(this.blades);
    },
    placeGrass(cx, cz) {
      const key = cx + ',' + cz;
      if (key === this.grassKey) return;
      this.grassKey = key;
      const THREE = AFRAME.THREE, m = new THREE.Matrix4(), c = new THREE.Color(), q = new THREE.Quaternion();
      const up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
      const max = this.blades.instanceMatrix.count, R = this.mobile ? 12 : 18, each = (this.mobile ? 42 : 52) * (this.lush ?? 1);
      let n = 0;
      for (let i = -R; i < R; i += 2) for (let j = -R; j < R; j += 2) {
        const x0 = cx + i, z0 = cz + j, far = Math.hypot(i + 1, j + 1) / R;
        if (far > 1 || (Math.abs(z0 + 1) < LANE - 1 && x0 > -9)) continue;
        const rnd = random(1 + ((x0 * 7919 + z0 * 104729) % 2147483000 + 2147483000) % 2147483000);
        rnd(); rnd();
        for (let k = 0; k < each * (1 - 0.6 * far) && n < max; k++) {
          p.set(x0 + rnd() * 2, 0, z0 + rnd() * 2);
          const h = 0.12 + 0.2 * rnd(), turn = rnd() * 6.28, dry = rnd();
          if (Math.abs(p.z) < LANE + 0.1 && p.x > -9.1) continue;  // düzeltilmiş şeritte uzun ot olmaz
          s.set(0.55 + h, h, 0.55 + h);
          this.blades.setMatrixAt(n, m.compose(p, q.setFromAxisAngle(up, turn), s));
          this.blades.setColorAt(n++, c.setRGB(0.10 + 0.13 * dry, 0.135 + 0.07 * dry, 0.032 + 0.045 * dry));
        }
      }
      this.blades.count = n;
      this.blades.instanceMatrix.needsUpdate = true;
      if (this.blades.instanceColor) this.blades.instanceColor.needsUpdate = true;
    },

    // Mars ve Ay'daki taşlar ile yere düşen gölgeleri
    rocks() {
      const THREE = AFRAME.THREE, N = 420, g = new THREE.IcosahedronGeometry(1, 2), pos = g.attributes.position, v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const k = 1 + 0.16 * Math.sin(v.x * 5.1 + 1) * Math.cos(v.z * 4.3) + 0.12 * Math.sin(v.y * 7.7 + v.x * 3);
        pos.setXYZ(i, v.x * k, v.y * k * 0.72, v.z * k);
      }
      g.computeVertexNormals();
      this.stones = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ flatShading: true }), N);
      const blob = canvas(64, 64, (c, w) => {
        const f = c.createRadialGradient(w / 2, w / 2, 6, w / 2, w / 2, w / 2);
        f.addColorStop(0, 'rgba(0,0,0,1)'); f.addColorStop(0.62, 'rgba(0,0,0,.9)'); f.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = f; c.fillRect(0, 0, w, w);
      });
      const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
      this.stoneShadows = new THREE.InstancedMesh(flat, new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false }), N);
      this.stoneShadows.renderOrder = -4;
      this.stones.frustumCulled = this.stoneShadows.frustumCulled = false;
      this.group.add(this.stones, this.stoneShadows);
    },
    placeRocks(P) {
      const THREE = AFRAME.THREE, rnd = random(4211), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
      const p = new THREE.Vector3(), s = new THREE.Vector3(), none = new THREE.Quaternion(), slope = 1 / Math.tan(P.gunes * RAD), c = new THREE.Color();
      for (let i = 0; i < this.stones.count; i++) {
        const r = 7 + 120 * Math.pow(rnd(), 1.5), a = rnd() * 6.283, size = 0.05 + 0.5 * Math.pow(rnd(), 5) + 0.05 * rnd();
        p.set(Math.cos(a) * r + 8, 0, Math.sin(a) * r);
        if (Math.abs(p.z) < LANE + 0.8) p.z += p.z < 0 ? -(LANE + 1) : LANE + 1;
        p.y = size * 0.3;
        s.set(size * (0.8 + 0.5 * rnd()), size * (0.7 + 0.5 * rnd()), size * (0.8 + 0.5 * rnd()));
        this.stones.setMatrixAt(i, m.compose(p, q.setFromEuler(e.set(rnd(), rnd() * 6, rnd())), s));
        const tone = 0.75 + 0.45 * rnd();
        this.stones.setColorAt(i, c.setRGB(P.dogalB[0] * tone, P.dogalB[1] * tone, P.dogalB[2] * tone));
        // Gölge güneşten uzağa (−z) uzar.
        const len = size * (0.9 + slope * 0.8);
        this.stoneShadows.setMatrixAt(i, m.compose(p.set(p.x, 0.012, p.z - len * 0.55), none, s.set(size * 1.15, 1, len)));
      }
      this.stones.instanceMatrix.needsUpdate = this.stoneShadows.instanceMatrix.needsUpdate = true;
      this.stones.instanceColor.needsUpdate = true;
      this.stoneShadows.material.opacity = P.golge * 0.85;
    },

    buildPole() {
      // Jalon: arazi ölçümünde kullanılan, 50 cm'lik kırmızı beyaz kuşaklı 2 metrelik direk.
      for (let i = 0; i < 4; i++) this.pole.add(rods(i % 2 ? this.m.white : this.m.red, [[[0, i * 0.5, 0], [0, i * 0.5 + 0.5, 0], 0.022]]));
      this.poleLabel = root.Yazi.makeLabel(0.14);
      this.poleLabel.write('2 m', 'center');
      this.poleLabel.position.y = JALON + 0.12;
      this.pole.add(this.poleLabel);
    },

    /* Çarpma tozu. Dünya'da hava direnci toprağı çabuk yavaşlatır; Ay'da hava yoktur, her tanecik
       kendi küçük eğik atışını yapar ve toz bulutu oluşmaz. */
    dust() {
      const THREE = AFRAME.THREE, N = 90, dot = canvas(32, 32, c => {
        const f = c.createRadialGradient(16, 16, 2, 16, 16, 16);
        f.addColorStop(0, '#fff'); f.addColorStop(0.5, 'rgba(255,255,255,.8)'); f.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = f; c.fillRect(0, 0, 32, 32);
      });
      this.puffs = [0, 1].map(() => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
        const points = new THREE.Points(g, new THREE.PointsMaterial({ map: dot, size: 0.09, transparent: true, depthWrite: false }));
        points.frustumCulled = false; points.visible = false;
        this.group.add(points);
        return { points, v: new Float32Array(N * 3), t: 0, x: 0, z: 0 };
      });
    },
    // i. top (x, z) noktasında m kilogramla ve v süratiyle yere çarptı.
    impact(i, x, z, m, v, g) {
      const P = GEZEGEN[this.planet], d = this.puffs[i], rnd = random(911 + i * 77), power = Math.min(5, 0.35 + 0.028 * v * Math.cbrt(m));
      Object.assign(d, { t: 0, x, z, g, air: P.hava });
      for (let k = 0; k < d.v.length; k += 3) {
        const a = rnd() * 6.283, up = (0.5 + 1.9 * rnd()) * power, out = (0.25 + 0.95 * rnd()) * power;
        d.v[k] = Math.cos(a) * out; d.v[k + 1] = up; d.v[k + 2] = Math.sin(a) * out;
      }
      d.points.material.color.set(P.toz[i % 2]);
      d.points.visible = true;
      this.crater(i, x, z, 0.09 + 0.05 * power * Math.cbrt(m));
    },
    crater(i, x, z, r) { this.u.iz.value[i].set(x, z, r); },
    clearImpact(i) { this.puffs[i].points.visible = false; this.u.iz.value[i].z = 0; },
    blow(seconds) {
      for (const d of this.puffs) {
        if (!d.points.visible) continue;
        d.t += seconds;
        const p = d.points.geometry.attributes.position, k = d.air * 3.2, t = d.t, T = k ? (1 - Math.exp(-k * t)) / k : t;
        let flying = false;
        for (let i = 0; i < p.count; i++) {
          const y = d.v[i * 3 + 1] * T - 0.5 * d.g * t * t * (k ? 0.5 : 1);
          if (y > 0) flying = true;
          p.setXYZ(i, d.x + d.v[i * 3] * T, Math.max(-1, y) + (y > 0 ? 0.02 : -1), d.z + d.v[i * 3 + 2] * T);
        }
        p.needsUpdate = true;
        d.points.material.opacity = d.air ? Math.max(0, 1 - t / 1.3) : 1;
        if (!flying) d.points.visible = false;
      }
    },

    // Görüntü kalitesi (kalite.js): 0 yüksek, 1 orta, 2 hafif
    quality(level) {
      this.lush = [1, 0.55, 0.25][level]; this.grassKey = '';
      const m = this.space.mesh.material, steps = [this.mobile ? 9 : 16, 9, 6][level];
      if (m.defines.ADIM !== steps) { m.defines.ADIM = steps; m.needsUpdate = true; }
      this.space.clouds.quality(level);
      const size = level === 2 ? 1024 : 2048, s = this.sun.shadow;
      if (s.mapSize.x !== size) { s.mapSize.set(size, size); if (s.map) { s.map.dispose(); s.map = null; } s.needsUpdate = true; }
    },

    texture(name, use) {
      const src = (root.Gorseller || {})[name], have = this.textures[name];
      if (!src) return false;
      if (have) { if (have.ready) use(have.map); else have.wait.push(use); return true; }
      const THREE = AFRAME.THREE, entry = this.textures[name] = { ready: false, wait: [use] };
      entry.map = new THREE.TextureLoader().load(src, t => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = Math.min(8, this.el.renderer.capabilities.getMaxAnisotropy());
        if (!/gok|\d$/.test(name)) t.wrapS = t.wrapT = THREE.RepeatWrapping;
        entry.ready = true;
        entry.wait.splice(0).forEach(f => f(t));
      });
      return true;
    },

    setPlanet(name) {
      if (name === this.planet) return;
      this.planet = name;
      const P = GEZEGEN[name], u = this.u, e = P.gunes * RAD;
      for (const [k, key] of Object.entries({ ort: 'ort', dogalA: 'dogalA', dogalB: 'dogalB', seritRenk: 'serit', uzakRenk: 'uzak' })) u[k].value.fromArray(P[key]);
      u.kare.value = P.kare; u.canli.value = P.canli; u.obekGucu.value = P.obek; u.bicimGucu.value = P.bicim; u.krater.value = P.krater;
      u.golgeKoyu.value = P.golge; u.gunesSin.value = Math.sin(e); u.gunesCos.value = Math.cos(e);
      this.sun.color.set(P.isik[0]); this.sun.intensity = P.isik[1] / Math.sin(e) * Math.sin(62 * RAD); // yatay zemin her yerde benzer aydınlıkta
      this.fill.color.set(P.yer[0]); this.fill.groundColor.set(P.yer[1]); this.fill.intensity = P.yer[2];
      // Gölgesiz yatay zemine düşen ışığın payı: güneş ile gökyüzünün toplamı
      const S = this.sun, F = this.fill, share = k => (S.color[k] * S.intensity * Math.sin(e) + F.color[k] * F.intensity) / Math.PI;
      u.isikKat.value.set(share('r'), share('g'), share('b'));
      this.space.setPlanet(name, e);
      this.layered = '';
      const rocky = name !== 'dunya';
      this.stones.visible = this.stoneShadows.visible = rocky;
      if (rocky) this.placeRocks(P);
      this.dress();
      this.aim();
    },
    // Eldeki görselleri geçerli gezegene giydirir. Gezegen bu arada değiştiyse geç gelen görsel yok sayılır.
    dress() {
      if (this.asked && this.asked.has('uydu/uydu-' + this.planet)) this.high();
      const name = this.planet, P = GEZEGEN[name], u = this.u, dome = this.dome.material, mine = f => t => { if (this.planet === name) f(t); };
      const note = document.getElementById('acilis'); // gökyüzü gelene kadar görünen yazı
      const cover = mine(t => { if (note) note.hidden = true; dome.map = t; dome.color.set('#ffffff'); dome.needsUpdate = true; this.reflect(name, t.image); });
      const wide = P.genis && this.texture(P.genis, cover);
      const ready = P.gok in this.textures && this.textures[P.gok].ready;
      if (!wide || !ready) {
        if (!ready) { if (note) note.hidden = false; dome.map = null; dome.color.set(P.bosRenk); dome.needsUpdate = true; }
        this.texture(P.gok, mine(t => { if (!(P.genis && this.textures[P.genis] && this.textures[P.genis].ready)) cover(t); }));
      }
      u.cim.value = this.blank; u.ort.value.set(0.2159, 0.2159, 0.2159);
      this.texture(P.zemin, mine(t => { u.cim.value = t; u.ort.value.fromArray(P.ort); }));
      this.earth.visible = false;
      if (name === 'ay') this.texture('dunya', mine(t => { this.earth.material.map = t; this.earth.material.needsUpdate = true; this.earth.visible = true; }));
    },
    // Metal yüzeylerde ve toplarda gökyüzü ile zeminin yansıması
    reflect(name, image) {
      const THREE = AFRAME.THREE;
      if (!this.env[name]) {
        const map = canvas(512, 256, (c, w, h) => {
          c.fillStyle = GEZEGEN[name].altRenk; c.fillRect(0, 0, w, h);
          const shift = (0.75 - SUN_IN_SKY) * w; // yansıma, gökyüzüyle aynı yöne bakar
          for (const x of [shift, shift - w]) c.drawImage(image, x, 0, w, h * SKY_SPAN);
        });
        map.mapping = THREE.EquirectangularReflectionMapping;
        const pmrem = new THREE.PMREMGenerator(this.el.renderer);
        this.env[name] = pmrem.fromEquirectangular(map).texture;
        pmrem.dispose(); map.dispose();
      }
      this.shiny.forEach(m => { m.envMap = this.env[name]; m.envMapIntensity = 0.75; m.needsUpdate = true; });
    },

    /* Güneş, yandan bakan gözlemcinin tam arkasındadır; gölgeler ondan uzağa düşer.
       Böylece topun gölgesi topla aynı x değerinde kalır ve yatay hareketi gösterir. */
    aim() {
      const h = this.h || 0, s = this.sun, e = GEZEGEN[this.planet].gunes * RAD, tall = h <= KULE;
      const mid = tall ? h / 2 : h, reach = tall ? 6 + h * 0.75 : 9, D = tall ? 50 + h : 50; // balonda yalnızca döşemenin gölgesi vardır
      s.target.position.set(-1.5, mid, 0);
      s.position.set(-1.5, mid + Math.sin(e) * D, Math.cos(e) * D);
      Object.assign(s.shadow.camera, { left: -8, right: 8, top: reach + 3, bottom: -reach - 3, near: 1, far: 2 * D + 10 });
      s.shadow.camera.updateProjectionMatrix();
      s.shadow.needsUpdate = true;
    },

    /* Deneyin değişkenleri değişince sahayı yeniler. units: her cismin düzeneği
       ({ x, z, r, angle, release }); release doğruysa mıknatıs, değilse fırlatıcı.
       length: uzaklık çizgisinin boyu, major ve minor: ana ve ara çizgi aralığı,
       line: çizgi yarı genişliği, span: görünen alanın genişliği */
    arrange({ h, tur, units, length, major, minor, line, span }) {
      const u = this.u;
      u.uzunluk.value = length; u.anaAralik.value = major; u.araAralik.value = minor; u.cizgi.value = line;
      u.daire.value = h > 0 ? 0 : 1;
      // Çayır yalnızca yakın çevredir; ötesini uzay.js çizer.
      u.ufuk.value = Math.min(2500, Math.max(420, span * 6));
      if (span > 250 || h > 60) this.high();
      this.floor.scale.setScalar(u.ufuk.value * 1.05);
      // Topun fırlatıcıya geri döndüğü an (dönmüyorsa sonsuz). Hızla değişir ama düzeneği yeniden kurdurmaz.
      this.returns = units.filter(u => !u.release).map(u => u.back); this.slide = null;
      const key = JSON.stringify([h, tur, units.map(({ back, ...u }) => u), h > KULE && this.planet]);
      if (key === this.key) return;
      this.key = key; this.h = h;
      // Jalon elin uzanacağı yerdedir: üstündeki sarı halkadan yükseklik ayarlanır (tutma.js). Yerde ve kulede aynı yerde durur.
      const upright = tur === 'dusey' || tur === 'serbest';
      this.pole.position.set(-0.75, h, upright ? -1.35 : 2.4);
      this.rig.position.y = this.stand.position.y = h;
      this.buildTower(h);
      this.buildRig(h, tur, units);
      this.aim();
    },

    // Yüksekliği ayara göre değişen iskele kule; 100 metrenin üstünde balonun taşıdığı döşeme
    buildTower(h) {
      empty(this.tower); this.legs = null;
      if (!(h > 0)) return;
      const { x0, x1, z0, z1 } = DECK, steel = [], legs = [], rail = [], floors = h < 0.6 || h > KULE ? 0 : Math.max(1, Math.round(h / 2)), step = (h - 0.12) / (floors || 1);
      const xs = [x0 + 0.1, (x0 + x1) / 2, x1 - 0.1], zs = [z0 + 0.1, (z0 + z1) / 2, z1 - 0.1];
      if (h <= KULE) for (const x of xs) for (const z of zs) if (x !== xs[1] || z !== zs[1]) legs.push([[x, 0, z], [x, h - 0.05, z], 0.05]);
      if (h > KULE) {
        for (const z of zs) steel.push([[xs[0], h - 0.14, z], [xs[2], h - 0.14, z], 0.06]);
        for (const x of xs) steel.push([[x, h - 0.14, zs[0]], [x, h - 0.14, zs[2]], 0.06]);
        if (this.planet === 'dunya' && h <= BALON) this.buildBalloon(h, steel);
      }
      // Her katta yatay kuşak ve iki gözde birbirine ters çapraz
      for (let k = 1; k <= floors; k++) {
        const y = k * step, y0 = y - step;
        for (const i of [0, 1]) {
          const [a, b] = (k + i) % 2 ? [i, i + 1] : [i + 1, i];
          for (const z of [zs[0], zs[2]]) legs.push([[xs[i], y, z], [xs[i + 1], y, z], 0.036], [[xs[a], y0, z], [xs[b], y, z], 0.026]);
          for (const x of [xs[0], xs[2]]) legs.push([[x, y, zs[i]], [x, y, zs[i + 1]], 0.036], [[x, y0, zs[a]], [x, y, zs[b]], 0.026]);
        }
      }
      // Korkuluk; atış yönünde düzeneğin geçtiği yer açıktır.
      const post = (x, z) => rail.push([[x, h, z], [x, h + 1.1, z], 0.022]), gap = [-1.25, 0.6];
      for (const x of [x0 + 0.05, (x0 + x1) / 2, x1 - 0.05]) { post(x, z0 + 0.05); post(x, z1 - 0.05); }
      for (const z of [gap[1], (z1 + gap[1]) / 2, gap[0]]) post(x1 - 0.05, z);
      post(x0 + 0.05, (z0 + z1) / 2);
      for (const y of [h + 0.55, h + 1.1]) {
        for (const z of [z0 + 0.05, z1 - 0.05]) rail.push([[x0 + 0.05, y, z], [x1 - 0.05, y, z], 0.02]);
        rail.push([[x0 + 0.05, y, z0 + 0.05], [x0 + 0.05, y, z1 - 0.05], 0.02], [[x1 - 0.05, y, gap[1]], [x1 - 0.05, y, z1 - 0.05], 0.02],
          [[x1 - 0.05, y, z0 + 0.05], [x1 - 0.05, y, gap[0]], 0.02]);
      }
      if (legs.length) this.tower.add(this.legs = rods(this.m.steel, legs));
      if (steel.length) this.tower.add(rods(this.m.steel, steel));
      this.tower.add(rods(this.m.yellow, rail),
        box(this.m.wood, x1 - x0, 0.06, z1 - z0, (x0 + x1) / 2, h - 0.03, (z0 + z1) / 2));
    },

    /* Döşemeyi taşıyan iki helyum balonu. Aralarında 5 metrelik boşluk vardır: yukarı atılan top (z = 0)
       balonlara çarpmadan geçer, döşemedeki öğrenci de onu bu aralıktan görür. Balonları ayrı tutan bir
       çubuk vardır. Hava inceldikçe gaz genleşir; balon aşağıda dar ve uzun, yukarıda geniş ve yuvarlaktır. */
    buildBalloon(h, ropes) {
      const THREE = AFRAME.THREE, { x0, x1, z0, z1 } = DECK, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, k = smooth(h / 35000);
      const bar = h + 14, neck = h + 17, r = 5.5 + 19 * k, tall = r * (2.5 - 0.75 * k), away = r + 2.5;
      const outline = [];
      for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * Math.PI; outline.push(new THREE.Vector2(Math.max(0.05, r * Math.sin(a) ** (1 + 0.6 * (1 - t))), tall * (1 - Math.cos(a)) / 2)); }
      const skin = this.m.skin || (this.m.skin = new THREE.MeshStandardMaterial({ color: '#f4f4f0', emissive: '#8f969c', emissiveIntensity: 0.4, roughness: 0.42, metalness: 0, transparent: true, opacity: 0.93, side: THREE.DoubleSide }));
      const shape = new THREE.LatheGeometry(outline, 80);
      for (const side of [-1, 1]) {
        const z = cz + side * away, edge = side < 0 ? z0 + 0.1 : z1 - 0.1;
        for (const x of [x0 + 0.1, x1 - 0.1]) ropes.push([[x, h, edge], [cx, bar, z], 0.022]);
        ropes.push([[cx, bar, z], [cx, neck, z], 0.03]);
        const balloon = new THREE.Mesh(shape, skin);
        balloon.position.set(cx, neck, z);
        this.tower.add(balloon);
      }
      ropes.push([[cx, bar, cz - away], [cx, bar, cz + away], 0.05]);
    },

    /* Atış düzeneği. stand: yerinde duran parçalar (raylar, mıknatıs kolu); rig: fırlatıcılar.
       Top fırlatıcının üstüne dönecekse fırlatıcı ray üzerinde çekilir (retract). */
    buildRig(h, tur, units) {
      const THREE = AFRAME.THREE, { dark, steel, copper } = this.m, throwers = units.filter(u => !u.release), magnets = units.filter(u => u.release);
      empty(this.rig); empty(this.stand);
      const vertical = tur === 'dusey', reach = Math.max(...units.map(u => u.x));
      this.back = vertical ? [0, 0, -0.95] : [-1.15, 0, 0];
      const under = h > 0 ? -0.05 : 0.02;
      if (throwers.length) {
        const bars = [];
        if (vertical) for (const z of [-0.6, -1.0]) bars.push([[h > 0 ? DECK.x1 - 0.5 : -0.35, under, z], [reach + 0.35, under, z], 0.025]);
        else throwers.forEach(u => { for (const s of [-1, 1]) bars.push([[h > 0 ? -1.75 : -1.45, under, u.z + s * 0.17], [0.42, under, u.z + s * 0.17], 0.022]); });
        // Rayların altındaki takozlar ve uçlarındaki lastik tamponlar
        const ties = vertical ? [] : throwers.flatMap(u => [-1.25, -0.65, 0.2].map(x => [[x, under - 0.012, u.z - 0.24], [x, under - 0.012, u.z + 0.24], 0.016]));
        const ends = bars.flatMap(([p, q, w]) => { const d = Math.sign(q[0] - p[0]); return [[[q[0] - d * 0.004, q[1], q[2]], [q[0] + d * 0.022, q[1], q[2]], w * 1.25], [[p[0] + d * 0.004, p[1], p[2]], [p[0] - d * 0.022, p[1], p[2]], w * 1.25]]; });
        this.stand.add(rods(this.m.rubber, ends)); if (ties.length) this.stand.add(rods(dark, ties));
        this.stand.add(rods(steel, bars));
      }
      throwers.forEach((u, k) => {
        const g = new THREE.Group(), r = u.r, arm = new THREE.Group(), zr = r * 0.72, y = -r - 0.004, tint = this.tint(units.indexOf(u));
        // Açıölçer: 14 mm kalınlığında levha, önünde ölçek, kenarında metal şerit, ortasında pirinç mil
        const { chrome, brass, rubber } = this.m, dial = new THREE.Group(), side = new THREE.Shape();
        side.moveTo(0, 0); side.lineTo(0.468, 0); side.absarc(0, 0, 0.468, 0, Math.PI / 2, false); side.lineTo(0, 0);
        const board = new THREE.Mesh(new THREE.ExtrudeGeometry(side, { depth: 0.014, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.002, bevelSegments: 2, curveSegments: 40 }), steel);
        const face = new THREE.Mesh(new THREE.CircleGeometry(0.46, 48, 0, Math.PI / 2), this.m.dial);
        board.position.z = -0.0165; face.position.z = 0.0008; board.castShadow = true; board.receiveShadow = face.receiveShadow = true;
        dial.add(board, face, rods(brass, [[[0, 0, -0.024], [0, 0, 0.012], 0.02], [[0, 0, 0.01], [0, 0, 0.018], 0.011]]));
        dial.position.set(0, r, -0.12);
        // Kızak: açı ölçeri ve kolu taşıyan alçak çerçeve; ortası topun yolu için açıktır.
        const frame = [[[-0.3, 0.03, -0.12], [0.36, 0.03, -0.12], 0.014], [[-0.3, 0.03, 0.12], [0.36, 0.03, 0.12], 0.014],
          [[-0.3, 0.03, -0.12], [-0.3, 0.03, 0.12], 0.014], [[0.36, 0.03, -0.12], [0.36, 0.03, 0.12], 0.014],
          [[-0.02, 0.03, 0.12], [-0.02, r, 0.12], 0.016]];
        const bolts = [[-0.3, -0.12], [0.36, -0.12], [-0.3, 0.12], [0.36, 0.12]]; // köşe cıvataları ve lastik ayaklar
        g.add(rods(brass, bolts.map(([x, z]) => [[x, 0.03, z], [x, 0.052, z], 0.0085])), rods(rubber, bolts.map(([x, z]) => [[x, -0.004, z], [x, 0.02, z], 0.021])));
        if (vertical) frame.push([[-0.3, 0.02, -1.02], [-0.3, 0.02, 0.12], 0.016], [[0.36, 0.02, -1.02], [0.36, 0.02, 0.12], 0.016]);
        g.add(dial, rods(dark, frame));
        // Kol: topu taşıyan iki kısa kılavuz çubuk, arkasında yaylı itici, ucunda renkli halka
        arm.add(rods(chrome, [[[-0.05, y, -zr], [0.3, y, -zr], 0.0085], [[-0.05, y, zr], [0.3, y, zr], 0.0085]]));
        const back = Math.min(0.2, u.angle > 0 && !vertical && !(h > 0) ? 0.05 : 0.2);
        // İtici: lastik yüzlü tabla, arkasında yay, yayın içinde mil, en arkada pirinç topuz
        const rear = -r - 0.018 - back;
        arm.add(rods(dark, [[[-r - 0.018, 0, 0], [-r - 0.006, 0, 0], r * 0.86], [[rear - 0.012, 0, 0], [rear, 0, 0], r * 0.8],
          [[-0.02, 0, 0.12], [-0.02, y, zr], 0.007], [[-0.02, 0, -0.1], [-0.02, y, -zr], 0.007]]),
          rods(rubber, [[[-r - 0.006, 0, 0], [-r, 0, 0], r * 0.78]]), rods(chrome, [[[rear - 0.03, 0, 0], [-r - 0.018, 0, 0], r * 0.22]]),
          rods(brass, [[[rear - 0.045, 0, 0], [rear - 0.028, 0, 0], r * 0.42]]), coil(chrome, rear, -r - 0.018, r * 0.58, back > 0.1 ? 9 : 4));
        const tip = new THREE.Mesh(new THREE.TorusGeometry(r + 0.02, 0.008, 10, 32), tint);
        tip.rotation.y = Math.PI / 2; tip.position.x = 0.3; tip.castShadow = true;
        const needle = box(tint, 0.46, 0.008, 0.004, 0.23, 0, -0.114);
        arm.add(tip, needle);
        arm.position.y = r;
        arm.rotation.z = u.angle * RAD;
        g.add(arm);
        g.position.set(u.x, 0, u.z);
        Object.assign(g.userData, { x: u.x, z: u.z });
        this.rig.add(g);
      });
      /* Elektromıknatıs: akım kesilince demir top ilk hızsız düşer. Kütleleri farklı iki topu
         aynı anda bırakmanın okul laboratuvarındaki yolu da budur. */
      if (magnets.length) {
        const top = 2 * Math.max(...magnets.map(u => u.r)) + 0.32, z = magnets[0].z, x0 = h > 0 ? DECK.x1 - 0.35 : -0.6;
        const foot = tur === 'yatay' ? z - 0.35 : z;
        const list = [[[x0, 0, foot], [x0, top, foot], 0.035], [[x0 - 0.1, top, foot], [reach + 0.12, top, foot], 0.028], [[x0, 0.02, foot], [x0 + 0.55 * top, top, foot], 0.014]];
        if (foot !== z) list.push([[0, top, foot], [0, top, z], 0.022]);
        this.stand.add(rods(steel, list));
        this.stand.add(rods(copper, magnets.map(u => [[u.x, 2 * u.r + 0.045, u.z], [u.x, 2 * u.r + 0.15, u.z], 0.052])));
        this.stand.add(rods(dark, magnets.flatMap(u => [[[u.x, 2 * u.r + 0.002, u.z], [u.x, 2 * u.r + 0.17, u.z], 0.026],
          [[u.x, 2 * u.r + 0.15, u.z], [u.x, 2 * u.r + 0.165, u.z], 0.056], [[u.x, 2 * u.r + 0.17, u.z], [u.x, top, u.z], 0.01]])));
      }
      this.slide = null;
    },
    // Fırlatıcının ucundaki halka ve ibre, attığı topla aynı renktedir.
    tint(i) {
      this.tints = this.tints || [1, 2].map(k => new AFRAME.THREE.MeshStandardMaterial({ color: root.Sahne.COLORS['c' + k], roughness: 0.4 }));
      return this.tints[i];
    },
    /* t: atıştan sonra geçen süre. Fırlatıcı topun çıktığı yerde kalır; yalnızca top üstüne geri dönecekse
       (düşey ve çok dik atış) dönüşünden hemen önce rayın üstünde çekilir. */
    retract(t) {
      const slide = this.returns.map(back => { const D = Math.min(0.8, back * 0.45); return back === Infinity ? 0 : smooth((t - back * 0.92 + D) / D); }), key = slide.join();
      if (key === this.slide) return;
      this.slide = key;
      slide.forEach((k, i) => { const g = this.rig.children[i]; g.position.set(g.userData.x + this.back[0] * k, 0, g.userData.z + this.back[2] * k); });
      this.sun.shadow.needsUpdate = true;
    },

    // i. topun zemindeki gölgesi: (x, z) yatay konum, height merkezinin yüksekliği, r çizilen yarıçap
    ballShadow(i, x, height, z, r, on) {
      const e = GEZEGEN[this.planet].gunes * RAD;
      // Güneşin gökteki genişliği gölgenin kenarını yükseklikle yumuşatır (Dünya ve Ay'da 0,53°).
      this.u.golge.value[i].set(x, z - height / Math.tan(e), on && height < 400 ? r : 0, 0.0047 * height / Math.sin(e));
    },

    // eye: gözün yeri; near: gözlemci yerde ve yakında mı? under: gezegen küresinin sahneye değdiği nokta
    /* lift: görünen yüksekliğin gerçek yükseklikten farkı (m). Yükselirken göz ve döşeme yerinde durur,
       altlarındaki dünya kayar (scene.js, rise). */
    follow(eye, near, under, lift = 0) {
      const tall = eye.y + lift, { sky, ground } = this.space.follow((this.seen || (this.seen = eye.clone())).set(eye.x, tall, eye.z), under, eye);
      if (ground) this.high();
      this.dome.visible = sky < 1;
      /* Fotoğraftaki tepeler (yaklaşık "tepe" metre uzakta) göz yükseldikçe ufkun altına iner:
         kubbe o açı kadar alçaltılır, inen kısmı uzay.js'in çizdiği yer örter. */
      this.dome.position.set(eye.x, eye.y - Math.min(350, 1000 * Math.max(0, tall - 20) / GEZEGEN[this.planet].tepe), eye.z);
      const u = this.u, up = smooth((tall - 40) / 110);
      u.yuksek.value = up;
      u.uyduGecis.value = ground; // yer ufukta uyduya dönerken yakındaki de aynı anda döner
      const away = Math.hypot(eye.x, eye.z) > 1500; // atış yerinden uzağa düşen topla birlikteyken çayır onun altındadır
      u.sahaMerkezi.value.set(away ? eye.x : 0, away ? eye.z : 0);
      this.floor.visible = tall < 2600;
      if (this.legs) this.legs.visible = lift < 0.3; // alçalırken yer ayakların altında kalır, boşlukta sallanmasınlar
      this.earth.position.copy(eye).add(this.earthAt);
      this.earth.lookAt(eye);
      this.u.merkez.value.copy(eye);
      this.floor.position.set(eye.x, -lift, eye.z);
      this.stones.position.y = this.stoneShadows.position.y = -lift;
      this.floor.scale.setScalar(Math.max(u.ufuk.value * 1.05, up ? 700 + Math.hypot(eye.x - u.sahaMerkezi.value.x, eye.z - u.sahaMerkezi.value.y) : 0));
      this.blades.visible = near && Math.abs(lift) < 0.3 && this.planet === 'dunya';
      if (this.blades.visible) this.placeGrass(Math.round(eye.x / 2) * 2, Math.round(eye.z / 2) * 2);
    }
  });

  root.Ortam = { DECK, LANE, KULE, BALON, GEZEGEN };
})(self);
