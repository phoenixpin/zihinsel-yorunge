/* tas.js: Mars ve Ay'daki taşlar. Biçimleri, renkleri ve yüzeyleri taranmış dört gerçek taştan gelir
   (assets/textures/kaya*). Her taş bir kubbedir: karedeki noktalar yarım küredeki yönlere karşılık gelir,
   merkeze uzaklıkları bir tablodan okunur. Yakındaki sık, uzaktaki seyrek örülür; ışık her uzaklıkta ayrıntılı
   normal haritasıyla hesaplandığı için uzaklaşınca görünüş değişmez. Gölge, taşın yere izdüşümüdür. */
(function (root) {
  const LEVEL = [24, 12, 6, 4], REACH = [9, 26, 70]; // örgünün kare sayısı ve bu düzeyin bittiği uzaklık (m)
  const G = 33, MOST = 1.6;                          // biçim tablosunun boyu ve en büyük uzaklık (tools/doku.js)
  const random = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const SHAPE = `
    attribute float tas; uniform sampler2D bicim; uniform vec4 gunes;
    vec3 kubbe(vec2 q) { float x = (q.x + q.y) * .5, z = (q.x - q.y) * .5; return normalize(vec3(x, 1. - abs(x) - abs(z), z)); }
    vec3 tasYeri(vec2 q) { ivec2 i = ivec2(floor((q * .5 + .5) * 32. + .5)); return kubbe(q) * texelFetch(bicim, ivec2(i.x + int(tas + .5) * ${G}, i.y), 0).r * ${MOST.toFixed(1)}; }`;

  function grid(n) {
    const THREE = AFRAME.THREE, p = [], index = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) p.push(i / n * 2 - 1, j / n * 2 - 1, 0);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1, same = (i + 0.5 - n / 2) * (j + 0.5 - n / 2) > 0;
      // Kubbenin kıvrım çizgileri köşegenlerden geçer; üçgenler onlara uydurulur.
      if (same) index.push(a, b, d, a, d, c); else index.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
    g.setIndex(index);
    return g;
  }

  class Taslar {
    constructor(group, mobile) {
      const THREE = AFRAME.THREE, blank = new THREE.DataTexture(new Uint8Array(G * 4 * G).fill(150), G * 4, G, THREE.RedFormat); blank.needsUpdate = true;
      const one = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
      this.u = { bicim: { value: blank }, tasRenk: { value: one(128, 128, 128) }, tasNormal: { value: one(128, 255, 128) }, gunes: { value: new THREE.Vector4(0, 1, 0, 0) }, tasToz: { value: new THREE.Vector4() }, tasCanli: { value: 1 } };
      this.coat = new THREE.MeshLambertMaterial();
      this.coat.onBeforeCompile = s => {
        Object.assign(s.uniforms, this.u);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + SHAPE + '\nvarying vec2 vTas; varying vec3 vN0, vN1, vN2, vYuk; varying float vBoy;')
          .replace('#include <begin_vertex>', `vec3 transformed = tasYeri(position.xy);
            vTas = ((position.xy * .498 + .5) + vec2(mod(tas, 2.), floor(tas * .5 + .01))) * .5; vTas.y = 1. - vTas.y; vBoy = transformed.y;
            mat3 M = mat3(instanceMatrix); vec3 k = 1. / vec3(dot(M[0], M[0]), dot(M[1], M[1]), dot(M[2], M[2]));
            M[0] *= k.x; M[1] *= k.y; M[2] *= k.z; vYuk = vec3(M[0].y, M[1].y, M[2].y);
            M = mat3(viewMatrix) * M; vN0 = M[0]; vN1 = M[1]; vN2 = M[2];`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
            uniform sampler2D tasRenk, tasNormal; uniform vec4 tasToz; uniform float tasCanli; varying vec2 vTas; varying vec3 vN0, vN1, vN2, vYuk; varying float vBoy;`)
          .replace('#include <map_fragment>', `vec3 nT = texture2D(tasNormal, vTas).xyz * 2. - 1., tR = texture2D(tasRenk, vTas).rgb / .32;
            vec3 nV = vN0 * nT.x + vN1 * nT.y + vN2 * nT.z; float yukari = dot(vYuk, nT) / length(nV);
            diffuseColor.rgb *= mix(vec3(dot(tR, vec3(.3, .6, .1))), tR, tasCanli);`)
          // Üst yüzlerde ince toz; toprağa giren dipte tozlu ve gölgeli kuşak
          .replace('#include <color_fragment>', `#include <color_fragment>
            diffuseColor.rgb = mix(diffuseColor.rgb, tasToz.rgb, tasToz.a * max(smoothstep(.55, 1., yukari) * .8, 1. - smoothstep(.0, .16, vBoy)));
            diffuseColor.rgb *= .55 + .45 * smoothstep(.02, .3, vBoy);`)
          .replace('#include <normal_fragment_maps>', 'normal = normalize(nV);');
      };
      this.coat.customProgramCacheKey = () => 'tas';
      /* Gölge: köşeler güneş ışını boyunca yere indirilir. Üst üste gelen yüzler iki kez karartmasın diye
         renk çarpılmaz, zeminle gölge renginden koyu olanı alınır. */
      this.shade = new THREE.MeshBasicMaterial({ depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.MinEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
      this.shade.onBeforeCompile = s => {
        Object.assign(s.uniforms, this.u);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + SHAPE)
          .replace('#include <project_vertex>', `vec4 yer = modelMatrix * instanceMatrix * vec4(tasYeri(position.xy), 1.); float indi = max(0., yer.y - gunes.w);
            yer.xyz -= gunes.xyz / gunes.y * indi; yer.y = gunes.w + .001; vec4 mvPosition = viewMatrix * yer; gl_Position = projectionMatrix * mvPosition;`);
      };
      this.shade.customProgramCacheKey = () => 'tasGolge';

      const N = this.count = mobile ? 380 : 520, P = this.pebbles = this.most = mobile ? 260 : 420;
      this.list = [];
      this.group = new THREE.Group(); group.add(this.group);
      this.levels = LEVEL.map((n, k) => {
        const size = N + (k === 3 ? P : 0), g = grid(n), low = grid(LEVEL[Math.min(3, k + 1)]), kind = new THREE.InstancedBufferAttribute(new Float32Array(size), 1);
        g.setAttribute('tas', kind); low.setAttribute('tas', kind);
        const body = new THREE.InstancedMesh(g, this.coat, size), dark = new THREE.InstancedMesh(low, this.shade, size);
        body.setColorAt(0, new THREE.Color()); dark.instanceMatrix = body.instanceMatrix;
        body.frustumCulled = dark.frustumCulled = false; dark.renderOrder = -4;
        this.group.add(dark, body);
        return { body, dark, kind };
      });
    }
    // texture: ortam.js'in doku yükleyicisi; paket gelince bir kez çağrılır.
    dress(texture, shape) {
      const THREE = AFRAME.THREE;
      texture('kaya', t => { this.u.tasRenk.value = t; });
      texture('kaya_n', t => { t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; this.u.tasNormal.value = t; });
      if (this.shaped || !shape) return;
      this.shaped = true;
      const t = new THREE.DataTexture(Uint8Array.from(atob(shape.split(',')[1]), c => c.charCodeAt(0)), G * 4, G, THREE.RedFormat);
      // Tablo taş taş yazılıdır; doku satır satır ister.
      const src = t.image.data, out = new Uint8Array(src.length);
      for (let k = 0; k < 4; k++) for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) out[j * G * 4 + k * G + i] = src[k * G * G + j * G + i];
      t.image.data = out; t.needsUpdate = true; this.u.bicim.value = t;
    }
    /* P: gezegenin değerleri (ortam.js, GEZEGEN); e: güneşin yüksekliği (radyan); dark: gölgedeki zeminin rengi */
    plant(P, e, dark, LANE) {
      const THREE = AFRAME.THREE, rnd = random(4211), q = new THREE.Quaternion(), r3 = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
      this.u.gunes.value.set(0, Math.sin(e), Math.cos(e), 0); this.shade.color.copy(dark); this.P = P;
      this.u.tasToz.value.set(...P.dogalB, P.tasToz); this.u.tasCanli.value = P.tasCanli;
      this.list = [];
      for (let i = 0; i < this.count; i++) {
        const big = i < 14, r = big ? 34 + 90 * rnd() : 7 + 120 * Math.pow(rnd(), 1.5), a = rnd() * 6.283, size = big ? 0.8 + 1.5 * rnd() * rnd() : 0.05 + 0.5 * Math.pow(rnd(), 5) + 0.05 * rnd();
        p.set(Math.cos(a) * r + 8, 0, Math.sin(a) * r);
        const free = LANE + 0.8 + size;
        if (Math.abs(p.z) < free) p.z += p.z < 0 ? -free : free;
        s.set(size * (0.85 + 0.4 * rnd()), size * (0.75 + 0.45 * rnd()), size * (0.85 + 0.4 * rnd()));
        q.setFromEuler(r3.set((rnd() - 0.5) * 0.35, rnd() * 6.283, (rnd() - 0.5) * 0.35)); p.y = -0.12 * size;
        this.list.push({ m: new THREE.Matrix4().compose(p, q, s), x: p.x, z: p.z, size, kind: Math.floor(rnd() * 4) % 4, tone: 0.8 + 0.4 * rnd() });
      }
      this.key = '';
    }
    // Göz yer değiştirince örgü sıklığı ve ayak ucundaki çakıllar yenilenir. near: göz yerde mi?
    update(eye, near, LANE) {
      const cx = Math.round(eye.x / 3), cz = Math.round(eye.z / 3), key = cx + ',' + cz + near;
      if (key === this.key || !this.P) return;
      this.key = key;
      const THREE = AFRAME.THREE, n = [0, 0, 0, 0], c = new THREE.Color(), { dogalB } = this.P, m = new THREE.Matrix4(), q = new THREE.Quaternion(), r3 = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
      const put = (k, matrix, kind, tone) => { const L = this.levels[k], i = n[k]++; L.body.setMatrixAt(i, matrix); L.kind.setX(i, kind); L.body.setColorAt(i, c.setRGB(dogalB[0] * tone, dogalB[1] * tone, dogalB[2] * tone)); };
      for (const o of this.list) { const d = Math.hypot(o.x - eye.x, o.z - eye.z) / Math.max(1, o.size * 3), k = REACH.findIndex(r => d < r); put(k < 0 ? 3 : k, o.m, o.kind, o.tone); }
      if (near) { // çakıllar: her 1,5 metrelik karenin taşları kendine özgüdür, yürürken yer değiştirmez
        const A = 1.5, R = 5, i0 = Math.round(eye.x / A), j0 = Math.round(eye.z / A); let left = this.pebbles;
        for (let i = -R; i < R; i++) for (let j = -R; j < R; j++) {
          const X = (i0 + i) * A, Z = (j0 + j) * A, far = Math.hypot(i + 0.5, j + 0.5) / R; if (far > 1) continue;
          const rnd = random(1 + ((X * 7919 + Z * 104729) % 2147483000 + 2147483000) % 2147483000); rnd(); rnd();
          for (let k = 0; k < 5 && left > 0; k++) {
            const x = X + rnd() * A, z = Z + rnd() * A, size = 0.006 + 0.03 * rnd() ** 3, a = rnd() * 6.28, kind = Math.floor(rnd() * 4) % 4, tone = 0.75 + 0.5 * rnd();
            if (Math.abs(z) < LANE + 0.3 && x > -9) { if (rnd() > 0.25 || Math.hypot(x, z) < 1.2 || Math.abs(z) < 0.2) continue; } // düzeltilmiş şerit neredeyse temizdir
            left--; put(3, m.compose(p.set(x, -0.1 * size, z), q.setFromEuler(r3.set(0, a, 0)), s.set(size, size * 0.8, size * (0.7 + 0.5 * rnd()))), kind, tone);
          }
        }
      }
      this.levels.forEach((L, k) => { L.body.count = L.dark.count = n[k]; L.body.instanceMatrix.needsUpdate = L.kind.needsUpdate = L.body.instanceColor.needsUpdate = true; });
    }
    // Çakılların ne kadarı çizilsin (görüntü kalitesi)
    thin(share) { this.pebbles = Math.round(this.most * share); this.key = ''; }
    // Yer, göz yükselirken aşağı kayar (ortam.js, follow).
    lower(y) { this.group.position.y = y; this.u.gunes.value.w = y; }
    set visible(on) { this.group.visible = on; }
  }
  root.Taslar = Taslar;
})(self);
