/* bulut.js: hacimli bulutlar. Nerede bulut olduğu NASA'nın uydu görüntüsünden gelir (tools/bulut-harita.js),
   kabarık biçimi üç boyutlu gürültüyle verilir; ışık bulutun içinden geçerken azalır, bu yüzden tepeleri
   parlak, altları gölgelidir. Bulutlar ayrı bir tabloya çizilir, uzay.js bunu gökyüzüne ekler.
   Bakış oynarken tablo küçüktür ve önceki karelerle karıştırılır. Bakış durunca büyük tablo dilim dilim
   netleşir, sonra bir daha çizilmez. VR'da bütün çevreyi kaplayan tek tablo kullanılır; baş çevrilince
   yeniden hesap gerekmez. Yeni bir şey eklerken yükü ölç: en pahalı çizim budur. */
(function (root) {
  const TABAN = 1400, TEPE = 5400;         // bulutların bulunduğu yükseklik aralığı (m)
  const YARI = [160000, 1200000];          // iki haritanın yarı genişliği (m), tools/bulut-harita.js ile aynı
  // Kaliteye göre: oynarken ve dururken tablo boyu / ekran boyu, ışın boyunca adım, dururken tarama sayısı
  const DUZEY = [{ boy: 0.45, net: 1, adim: 72, tur: 32 }, { boy: 0.34, net: 0.7, adim: 48, tur: 20 }, { boy: 0.25, net: 0.5, adim: 34, tur: 14 }];
  const PANO = { W: 3072, H: 768, KARO: 24, TUR: 8 }; // VR tablosu; KARO: netleşirken bölündüğü dikey dilim sayısı
  const HARITA = 2048;                     // pişirilmiş örtü haritasının boyu (piksel)

  // Döşenebilir kabarcık gürültüsü. Dört kanal, dört ayrı boydaki kabarcıklardır.
  const GURULTU = `
    varying vec2 vUv; uniform float dilim;
    vec3 rast3(vec3 p) {
      uvec3 v = uvec3(p) * 1664525u + 1013904223u;
      v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
      return vec3(v >> 8u) / 16777216.;
    }
    float kabarcik(vec3 x, float n) {
      x *= n; vec3 c = floor(x), f = x - c; float d = 9.;
      for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) for (int k = -1; k < 2; k++) {
        vec3 g = vec3(i, j, k), o = rast3(mod(c + g, n) + n * 7.) - f + g; d = min(d, dot(o, o));
      }
      return 1. - min(1., sqrt(d));
    }
    void main() { vec3 p = vec3(vUv, dilim); gl_FragColor = vec4(kabarcik(p, 4.), kabarcik(p, 8.), kabarcik(p, 16.), kabarcik(p, 32.)); }`;

  /* Örtü haritası açılışta bir kez pişirilir: uydu haritasının kareleri gürültüyle kaydırılıp dağıtılır,
     atış yerinin üstü açılır ki yukarıdan sahaya bakılabilsin. r: örtü, g: bulut boyunun üst sınıra oranı
     (dağınık küçük bulutlar alçak, büyük sistemler yüksektir). */
  const PISIR = `
    varying vec2 vUv; uniform float yari; uniform highp sampler3D gurultu; uniform sampler2D h0, h1;
    void main() {
      vec2 p = (vUv * 2. - 1.) * vec2(yari, -yari); float u = length(p);
      p += 420. * (textureLod(gurultu, vec3(p / 5200., .37), 0.).xy - .5) + 260. * (textureLod(gurultu, vec3(p / 1900., .71), 0.).yx - .5);
      vec2 q = vec2(p.x, -p.y), a = abs(p) / ${YARI[0]}.; float k = 1. - smoothstep(.8, .98, max(a.x, a.y));
      float g = texture2D(h1, q / ${YARI[1]}. * .5 + .5).r, c = mix(g, texture2D(h0, q / ${YARI[0]}. * .5 + .5).r, k);
      gl_FragColor = vec4(c * smoothstep(500., 3000., u) * (1. - smoothstep(1.05e6, 1.18e6, u)), .26 + .74 * smoothstep(.25, 1., g), 0., 1.);
    }`;

  // Bulut örtüsü ve yoğunluğu. uzay.js bunu bulut gölgesi için de kullanır.
  const ORTU = `
    uniform highp sampler3D gurultu; uniform sampler2D b0, b1; uniform float bulutVar;
    vec2 ortu(vec2 p, float piksel) {
      vec2 q = vec2(p.x, -p.y), a = abs(p) / ${YARI[0]}.; float m = max(a.x, a.y);
      if (m < .8) return textureLod(b0, q / ${YARI[0]}. * .5 + .5, log2(max(1., piksel / ${(2 * YARI[0] / 2048).toFixed(1)}))).rg;
      vec2 g = textureLod(b1, q / ${YARI[1]}. * .5 + .5, log2(max(1., piksel / ${(2 * YARI[1] / 2048).toFixed(1)}))).rg;
      return m < .98 ? mix(textureLod(b0, q / ${YARI[0]}. * .5 + .5, log2(max(1., piksel / ${(2 * YARI[0] / 2048).toFixed(1)}))).rg, g, smoothstep(.8, .98, m)) : g;
    }
    // piksel: ekrandaki bir noktanın o uzaklıkta kapladığı boy (m). Ondan küçük kabarcıklar düzleşir.
    float kabarik(vec3 x, float piksel) {
      vec4 w = vec4(.5, .27, .15, .08) * (1. - smoothstep(vec4(300., 150., 75., 38.), vec4(1200., 600., 300., 150.), vec4(piksel)));
      if (w.x <= 0.) return 0.;
      x = mat3(0., .8, .6, -.8, .36, -.48, -.6, -.48, .64) * x; // eğik: dokunun katları ufka paralel çizgi yapmasın
      return dot(textureLod(gurultu, x / 4800., 0.) - vec4(.52, .52, .52, .52), w);
    }
    float yogunluk(vec3 x, vec2 o, float piksel) {
      float c = o.x, y = (x.y - ${TABAN}.) / (${TEPE - TABAN}. * o.y);
      if (c < .02 || y < 0. || y > 1.) return 0.;
      float s = c * 1.05 - .06 - .92 * y * (.35 + .65 * y) - .5 * (1. - smoothstep(0., .05, y));
      if (s < -.55) return 0.;
      s += 1.3 * kabarik(x, piksel);
      if (s < -.12) return 0.;
      if (piksel < 40.) s += .5 * (1. - smoothstep(12., 40., piksel)) * kabarik(x.zyx * 4.3 + 700., piksel * 4.3) * (1. - smoothstep(.12, .5, s));
      return smoothstep(0., mix(.13, .24, smoothstep(10., 120., piksel)), s);
    }`;

  const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

  const FRAG = hava => `
    varying vec2 vUv;
    uniform mat4 bakis, onceki; uniform sampler2D gecmis; uniform vec2 kayma; uniform float sira, pay, aci, hiz; uniform vec3 gidilen;
    uniform vec3 goz, gunes, sacilma, sonum; uniform vec2 merkez; uniform float R, cc, tavan, kalin, pus, parlak;
    ${ORTU}
    ${hava}
    float saca(float mu, float g) { return (1. - g * g) / pow(1. + g * g - 2. * g * mu, 1.5); }
    vec4 ciz(vec3 d, float zar, out float uzaklik) {
      uzaklik = 1e6;
      float bb = d.y + dot(goz, d) / R, alt = R * cc / (sqrt(1. + cc) + 1.);
      float cT = cc - ${(2 * TEPE).toFixed(1)} / R, cB = cc - ${(2 * TABAN).toFixed(1)} / R, fT = bb * bb - cT, fB = bb * bb - cB, fY = bb * bb - cc;
      if (fT <= 0. || (cT > 0. && bb > 0.)) return vec4(0.);
      float s0 = cT > 0. ? cT / (-bb + sqrt(fT)) : 0., s1 = -bb + sqrt(fT);
      if (cB > 0.) { if (bb < 0. && fB > 0.) s1 = min(s1, cB / (-bb + sqrt(fB))); }
      else { if (bb < 0. && fY > 0.) return vec4(0.); s0 = max(s0, -bb + sqrt(fB)); }
      s0 *= R; s1 *= R;
      if (s1 <= s0 || s0 > 1.3e6) return vec4(0.);
      uzaklik = min((s0 + s1) * .5, s0 + 3000.); // boş yerde de bulut katmanının uzaklığı: geçen bulut arkasında iz bırakmaz
      float t = s0, T = 1., top = 0., agir = 0., mu = dot(d, gunes), duz = (s1 - s0) / float(ADIMB), bos = 0.;
      vec3 L = vec3(0.);
      t += clamp(duz, 30., 34. + .014 * t) * fract(zar * 7.13 + sira * .3819); // satır satır çizgi oluşmasın
      float faz = .72 + .28 * min(3., saca(mu, .55)), faz2 = .85 + .15 * saca(mu, .25);
      for (int i = 0; i < ADIMB; i++) {
        if (t > s1 || T < .015) break;
        // Boş yerde uzun, bulutta kısa adım; örnek her adımın içinde rastgele bir yerden alınır.
        float ince = clamp(duz, 30. + .0035 * t, 34. + .014 * t), ds = min(ince * (1. + bos), max(ince, 300. + .03 * t)), an = t + ds * fract(zar + float(i) * .7548777), o = an / R, q = cc + 2. * bb * o + o * o;
        vec2 p = goz.xz + d.xz * an; p *= 1. + dot(p, p) / (6. * R * R); p += merkez;
        vec3 x = vec3(p.x, R * q / (sqrt(1. + q) + 1.), p.y);
        float uzakta = smoothstep(7000., 45000., t), piksel = max(t * aci * (1. + 1.3 * uzakta), ince * (.09 + .2 * uzakta)); vec2 c = ortu(p, piksel);
        if (c.x < .02 || x.y > ${TABAN}. + ${TEPE - TABAN}. * c.y) { t += ds; bos = min(bos + .8, 6.); continue; }
        if (bos > 1.) { bos = 0.; continue; } // buluta uzun adımla girildi: aynı aralık kısa adımla yeniden gezilir
        float y = yogunluk(x, c, piksel);
        if (y > .003) {
          // Güneşe doğru bulutun ne kadar kalın olduğu
          float k = 0., a = 45. + 40. * fract(zar + float(i) * .618), once = 0.;
          for (int j = 0; j < ISIK; j++) { vec3 z = x + gunes * a; k += yogunluk(z, j < 2 ? c : ortu(z.xz, piksel), max(max(piksel, 41.), a * .3)) * (a - once) * 1.25; once = a; a *= ARA; }
          k *= .018;
          float hf = clamp((x.y - ${TABAN}.) / 2600., 0., 1.);
          // İnce bulut ışığın bir kısmını geçirir; yukarıdan bakınca kalın yerinden koyudur.
          float koyu = mix(1., .5 + .5 * smoothstep(.1, 1., c.x) * (.75 + .25 * c.y), uzakta);
          vec3 gun = vec3(1.16, 1.12, 1.06) * koyu * (.9 * exp(-k) * faz + .5 * exp(-k * .28) * faz2 + .16 * exp(-k * .05));
          vec3 gok = mix(vec3(.13, .17, .23), vec3(.26, .35, .49), hf) * (1. - .5 * y * (1. - hf));
          float sig = .026 * y * ds, g = 1. - exp(-sig);
          L += T * g * (gun * mix(.5 + .5 * (1. - exp(-(k * 2.2 + sig * 1.5) - .25)), .9, uzakta) + gok);
          top += T * g * an; agir += T * g;
          T *= 1. - g;
          bos = 0.;
        } else bos = min(bos + .25, 1.);
        t += ds;
      }
      if (agir < .002) return vec4(0.);
      uzaklik = top / agir;
      vec3 isik, gecen;
      havaYolu(d, bb, alt, uzaklik, isik, gecen);
      float a = (1. - T) * (1. - smoothstep(8.5e5, 1.25e6, uzaklik));
      return vec4((L / max(1. - T, 1e-4) * mix(vec3(1.), gecen, .85) + isik) * a, a);
    }
    // Hesaplanamayan tek bir nokta bile büyütülünce siyah kare olur ve sonraki karelere taşınır; saydam yazılır.
    vec4 temiz(vec4 c) { return c.a >= 0. && c.a <= 1.01 && c.r + c.g + c.b < 1e3 ? c : vec4(0.); }
    void main() {
      float zar = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + sira * .61803399), uzaklik;
      #ifdef CEVRE
        vec2 u = vUv * 2. - 1.; float e = sign(u.y) * u.y * u.y * 1.5707963, a = u.x * 3.14159265;
        gl_FragColor = temiz(ciz(vec3(sin(a) * cos(e), sin(e), cos(a) * cos(e)), zar, uzaklik));
      #else
        vec4 v = bakis * vec4(vUv * 2. - 1. + kayma, 1., 1.); vec3 d = normalize(v.xyz);
        vec4 yeni = temiz(ciz(d, zar, uzaklik));
        // Önceki kareler, bulutun o karede durduğu yerden okunup karıştırılır: titreme kalmaz.
        vec4 k = pay < 1. ? onceki * vec4(gidilen + d * uzaklik, 1.) : vec4(0., 0., 0., 1.); vec2 e = k.xy / k.w * .5 + .5;
        bool var_ = pay < 1. && k.w > 0. && all(greaterThan(e, vec2(0.))) && all(lessThan(e, vec2(1.)));
        vec4 g = var_ ? temiz(texture2D(gecmis, e)) : yeni;
        gl_FragColor = mix(g, yeni, clamp(pay + hiz * smoothstep(.05, .4, abs(g.a - yeni.a)), 0., 1.));
      #endif
    }`;

  class Bulut {
    // u: uzay.js'in gölgelendirici değişkenleri; ortak olanlar buradan okunur. hava: ışığın havada saçılması (GLSL)
    constructor(u, hava, mobile) {
      const THREE = AFRAME.THREE, v = value => ({ value });
      this.u = u; this.mobile = mobile; this.level = 0; this.n = 0; this.slice = 0; this.size = '';
      const blank = this.blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); blank.needsUpdate = true;
      const S = this.S = mobile ? 64 : 128;
      this.noise = new THREE.WebGL3DRenderTarget(S, S, S, { depthBuffer: false, generateMipmaps: false });
      const t = this.noise.texture; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter;
      Object.assign(u, { gurultu: v(t), b0: v(blank), b1: v(blank), bulutVar: v(0), bulutTablo: v(blank), ekran: v(new THREE.Vector2(1, 1)), cevre: v(0) });
      this.own = { bakis: v(new THREE.Matrix4()), onceki: v(new THREE.Matrix4()), gecmis: v(blank), kayma: v(new THREE.Vector2()), gidilen: v(new THREE.Vector3()), sira: v(0), pay: v(1), aci: v(0.001), hiz: v(0) };
      const make = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, ...extra });
      this.mNoise = make(GURULTU, { dilim: v(0) });
      this.mBake = make(PISIR, { yari: v(1), gurultu: u.gurultu, h0: v(blank), h1: v(blank) });
      this.mCopy = make('varying vec2 vUv; uniform sampler2D t; void main() { gl_FragColor = texture2D(t, vUv); }', { t: v(blank) });
      const all = Object.assign({}, u, this.own), D = this.steps(), mix = { blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor };
      this.mView = make(FRAG(hava), all, { defines: { ...D } });
      this.mPano = make(FRAG(hava), all, { defines: { ...D, CEVRE: 1 }, ...mix });
      this.mFine = make(FRAG(hava), all, { defines: { ...D }, ...mix });
      this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mNoise); this.quad.frustumCulled = false;
      this.stage = new THREE.Scene(); this.stage.add(this.quad); this.cam = new THREE.Camera();
      this.eye = new THREE.Vector3(1e9, 0, 0); this.last = new THREE.Matrix4(); this.view = new THREE.Matrix4(); this.rot = new THREE.Matrix4();
    }
    steps() { const q = DUZEY[Math.min(2, this.level + (this.mobile ? 1 : 0))]; this.q = q; return { ADIMB: q.adim, ISIK: q.adim > 40 ? 5 : 3, ARA: q.adim > 40 ? '2.15' : '3.4', ADIM: 6 }; }
    quality(level) {
      if (this.level === level && this.size) return;
      this.level = level;
      const D = this.steps();
      for (const m of [this.mView, this.mFine, this.mPano]) { Object.assign(m.defines, D); m.needsUpdate = true; }
      this.n = 0; this.size = '';
    }
    maps(near, wide) {
      for (const t of [near, wide]) { t.colorSpace = AFRAME.THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = AFRAME.THREE.LinearFilter; t.needsUpdate = true; }
      this.raw = [near, wide];
    }
    bake(renderer) {
      const THREE = AFRAME.THREE, m = this.mBake.uniforms;
      m.h0.value = this.raw[0]; m.h1.value = this.raw[1];
      ['b0', 'b1'].forEach((b, i) => {
        const t = new THREE.WebGLRenderTarget(HARITA, HARITA, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
        m.yari.value = YARI[i]; this.draw(renderer, t, this.mBake); this.u[b].value = t.texture;
      });
      this.raw.forEach(t => t.dispose());
      this.u.bulutVar.value = 1; this.baked = true;
    }
    // Tabloya çizim: gölge ve VR ayarları bozulmadan
    draw(renderer, target, material, layer) {
      const xr = renderer.xr.enabled, shadow = renderer.shadowMap.autoUpdate, old = renderer.getRenderTarget(), clear = renderer.autoClear;
      renderer.xr.enabled = false; renderer.shadowMap.autoUpdate = false; renderer.autoClear = false;
      this.quad.material = material;
      renderer.setRenderTarget(target, layer);
      renderer.render(this.stage, this.cam);
      renderer.setRenderTarget(old);
      renderer.xr.enabled = xr; renderer.shadowMap.autoUpdate = shadow; renderer.autoClear = clear;
    }
    target(w, h, wrap) {
      const THREE = AFRAME.THREE, t = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false });
      if (wrap) t.texture.wrapS = THREE.RepeatWrapping;
      return t;
    }
    free() { for (const t of [this.a, this.b, this.fine, this.pano]) if (t) t.dispose(); this.a = this.b = this.fine = this.pano = null; this.size = ''; this.n = 0; }
    // Çizim bağlantısı kopup geri gelince (ortam.js) saklanan tablolar boştur; gürültü ve haritalar baştan üretilir.
    restart() {
      this.u.bulutVar.value = 0; this.u.bulutTablo.value = this.blank;
      Object.assign(this, { slice: 0, baked: false, a: null, b: null, fine: null, pano: null, size: '', n: 0 });
    }
    /* Her karede bir kez, sahne çizilmeden önce. eye: gözün yeri (yükselme canlandırmasıyla birlikte). */
    update(renderer, camera, eye, on) {
      const u = this.u, vr = renderer.xr.isPresenting;
      if (!this.raw) return;
      if (this.slice < this.S) { // gürültü birkaç kareye yayılarak bir kez üretilir
        for (let i = 0; i < 8; i++, this.slice++) { this.mNoise.uniforms.dilim.value = (this.slice + 0.5) / this.S; this.draw(renderer, this.noise, this.mNoise, this.slice); }
        return;
      }
      if (!this.baked) { this.bake(renderer); return; }
      u.cevre.value = vr ? 1 : 0;
      if (!on) { this.n = 0; return; }
      this.own.sira.value = (this.own.sira.value + 1) % 1024;
      if (vr) this.around(renderer, eye); else this.ahead(renderer, camera, eye);
    }
    ahead(renderer, camera, eye) {
      const { own, u, q } = this, buffer = renderer.getDrawingBufferSize(u.ekran.value), c = renderer.domElement, W = c.clientWidth || buffer.x, H = c.clientHeight || buffer.y;
      const side = (x, k) => Math.max(16, Math.round(x * k)), size = [W, H, this.level].join();
      if (size !== this.size || !this.a) { this.free(); this.a = this.target(side(W, q.boy), side(H, q.boy)); this.b = this.a.clone(); this.fine = this.target(side(W, q.net), side(H, q.net)); this.shown = this.a; this.size = size; }
      camera.updateWorldMatrix(true, false);
      const rot = this.rot.extractRotation(camera.matrixWorld), now = this.view.copy(rot).multiply(camera.projectionMatrixInverse), e = now.elements, f = this.last.elements;
      const moved = eye.distanceTo(this.eye), gap = Math.max(250, eye.y > TEPE ? eye.y - TEPE : TABAN - eye.y);
      const still = this.n > 0 && moved < gap * 2e-4 && e.every((x, i) => Math.abs(x - f[i]) < 2e-6 * Math.max(1, Math.abs(x)));
      this.rest = still ? this.rest + 1 : 0;
      const shake = t => own.kayma.value.set(((own.sira.value * 0.7548777) % 1 - 0.5) * 2 / t.width, ((own.sira.value * 0.5698403) % 1 - 0.5) * 2 / t.height);
      const angle = t => { own.aci.value = 2 * Math.tan(camera.fov * Math.PI / 360) / t.height; };
      if (this.rest > 6) { // bakış duruyor: büyük tablo, her karede bir dilim
        const t = this.fine, K = Math.max(1, Math.round((q.net / q.boy) ** 2)), i = this.rest - 7;
        if (i === 0) { this.mCopy.uniforms.t.value = this.shown.texture; t.scissorTest = false; this.draw(renderer, t, this.mCopy); this.shown = t; }
        if (i < K * q.tur) {
          const k = i % K, x = Math.round(k * t.width / K);
          own.sira.value = i / K | 0; own.pay.value = 1; shake(t); angle(t); // her dilim aynı düzgün sırayla örneklenir
          this.mFine.blendAlpha = 1 / ((i / K | 0) + 6); // ilk turlar az ağırlıklı: kumlanma görünmeden netleşir
          t.scissorTest = true; t.scissor.set(x, 0, Math.round((k + 1) * t.width / K) - x, t.height);
          this.draw(renderer, t, this.mFine);
        }
        u.bulutTablo.value = t.texture;
        return;
      }
      if (moved > gap * 0.5) this.n = 0;
      this.n = Math.min(this.n + 1, 9);
      own.pay.value = 1 / this.n; own.hiz.value = Math.min(1, moved / gap * 40);
      own.gidilen.value.copy(this.n > 1 ? eye : this.eye).sub(this.eye);
      own.bakis.value.copy(now);
      own.gecmis.value = this.shown.texture;
      shake(this.b); angle(this.b);
      this.draw(renderer, this.b, this.mView);
      [this.a, this.b] = [this.b, this.a];
      this.shown = this.a; u.bulutTablo.value = this.a.texture;
      this.last.copy(now); this.eye.copy(eye);
      own.onceki.value.copy(now).invert();
    }
    around(renderer, eye) {
      const { own, u } = this, light = this.mobile && this.level > 0, W = light ? PANO.W / 1.5 : PANO.W, H = light ? PANO.H / 1.5 : PANO.H, size = 'c' + W;
      if (size !== this.size || !this.pano) { this.free(); this.pano = this.target(W, H, true); this.size = size; }
      const gap = Math.max(250, eye.y > TEPE ? eye.y - TEPE : TABAN - eye.y), t = this.pano;
      own.aci.value = 6.28 / W; own.pay.value = 1;
      if (eye.distanceTo(this.eye) > gap * 0.02) { this.eye.copy(eye); this.n = 0; }
      if (this.n > PANO.TUR * PANO.KARO) return;
      // İlk çizim bir kerede (kararma sırasında), iyileştirme dilim dilim
      const first = this.n === 0, turn = (this.n - 1) / PANO.KARO | 0, k = (this.n - 1) % PANO.KARO;
      own.sira.value = first ? 0 : turn + 1;
      this.mPano.blendAlpha = first ? 1 : 1 / (turn + 2);
      t.scissorTest = !first; t.scissor.set(first ? 0 : Math.floor(k * W / PANO.KARO), 0, first ? W : Math.ceil(W / PANO.KARO), H);
      this.draw(renderer, t, this.mPano);
      this.n++;
      u.bulutTablo.value = t.texture;
    }
  }
  Bulut.ORTU = ORTU;
  root.Bulut = Bulut;
})(self);
