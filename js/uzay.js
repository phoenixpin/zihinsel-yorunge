/* uzay.js: yükseklerden görünüş. Göz yerden uzaklaştıkça fotoğraf gökyüzünün ve çayırın yerini
   küre biçimli gezegen alır: uydu görüntüsü, bulutlar, kavisli ufuk ve ışığın havada saçılmasıyla
   kararan gökyüzü. Tek bir gölgelendiricidir, her piksel için bakış ışını gezegenle kesiştirilir.
   Yalnızca görüntüdür; deney düz yer ve sabit g ile hesaplanır. */
(function (root) {
  /* Geçiş yükseklikleri (m). Önce ufkun altı bütünüyle uydu görüntüsüne bırakılır, sonra gökyüzü
     değişir. Yarı saydam yer, altındaki fotoğrafı ve boşluğu gösterirdi. */
  const YER = [25, 60], GOKYUZU = [150, 700];
  const ramp = (x, [a, b]) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  /* sacilma: havanın ışığı saçma katsayıları (1/m), sonum: toz yüzünden ek sönüm, kalin: havanın
     ölçek yüksekliği (m), parlak: güneş ışığının çarpanı, kazanc: uydu görüntüsünün açıklığı.
     yari: katmanların yarı genişliği (m), içten dışa. */
  const GOK = {
    dunya: { R: 6371000, tavan: 100000, sacilma: [5.8e-6, 13.5e-6, 33.1e-6], kalin: 8000, sonum: [0, 0, 0], pus: 2.2e-6, parlak: 8.5, kazanc: [5.0, 3.3, 1.35], orta: [0.02, 0.035, 0.028], yumusat: 0.47, bulut: 1, krater: 0, yari: [1600, 8000, 40000, 200000, 1200000] },
    mars: { R: 3389500, tavan: 100000, sacilma: [1.6e-5, 1.02e-5, 0.58e-5], kalin: 11000, sonum: [1e-6, 4e-6, 8e-6], pus: 0, parlak: 8, kazanc: [2.3, 1.58, 0.73], orta: [0.13, 0.065, 0.055], yumusat: 0.3, bulut: 0, krater: 0.5, yari: [50000, 250000, 900000] },
    ay: { R: 1737400, tavan: 100000, sacilma: [0, 0, 0], kalin: 8000, sonum: [0, 0, 0], pus: 0, parlak: 0, kazanc: [8.6, 8.4, 7.9], orta: [0.027, 0.027, 0.027], yumusat: 0.3, bulut: 0, krater: 1, yari: [40000, 200000, 650000] }
  };

  /* Yakın zemin (ortam.js) ile ortak: ormanlık yerlerdeki benekler. İki çizimde de aynıdır, bu yüzden
     yakın zeminin bittiği yer belli olmaz. dalga() iki gölgelendiricide de tanımlıdır. */
  const ORMAN = `
    float ormanlik(vec3 u) { return 1. - smoothstep(.03, .06, u.g); }
    float benek(vec2 p, float piksel) {
      return 1. + .5 * (dalga(p / 11.) - .5) * (1. - smoothstep(3., 9., piksel)) + .42 * (dalga(p / 4.3) - .5) * (1. - smoothstep(1.2, 4., piksel));
    }`;

  const FRAG = `
    varying vec3 vYon;
    uniform vec3 goz, gunes, sacilma, sonum, kazanc, orta, bosRenk; uniform vec2 merkez;
    uniform float yumusat, R, cc, agirlik, yerAgirlik, tavan, kalin, pus, parlak, bulut, krater, katSayi, yari[5];
    uniform sampler2D k0, k1, k2, k3, k4;
    // Kraterler çayır yerine geçen yakın zemindekilerle (ortam.js) aynı yerde olsun diye karma işlevi de aynıdır.
    float rastK(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
    float rast(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13 + p.y * 3.7); }
    float dalga(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(rast(i), rast(i + vec2(1, 0)), f.x), mix(rast(i + vec2(0, 1)), rast(i + 1.), f.x), f.y);
    }
    ${ORMAN}
    // Uydu katmanları: noktayı içine alan en ayrıntılı katman, kenarında bir dıştakine karışır.
    vec3 oku(sampler2D t, vec2 p, float y) { return texture2D(t, vec2(p.x, -p.y) / y * .5 + .5).rgb; }
    float ic(vec2 p, float y) { vec2 a = abs(p) / y; return 1. - smoothstep(.72, .98, max(a.x, a.y)); }
    vec3 yer(vec2 p) {
      vec3 c = bosRenk;
      if (katSayi > 4.5) c = mix(c, oku(k4, p, yari[4]), ic(p, yari[4]));
      if (katSayi > 3.5) c = mix(c, oku(k3, p, yari[3]), ic(p, yari[3]));
      if (katSayi > 2.5) c = mix(c, oku(k2, p, yari[2]), ic(p, yari[2]));
      if (katSayi > 1.5) c = mix(c, oku(k1, p, yari[1]), ic(p, yari[1]));
      if (katSayi > .5) c = mix(c, oku(k0, p, yari[0]), ic(p, yari[0]));
      return c;
    }
    // Bulut yoğunluğu. Atış yerinin üstü açık kalır, yukarıdan sahaya bakılabilsin.
    float bulutlar(vec2 p, float piksel) {
      float s = 0., a = .5, w = 0., b = 3400.; vec2 q = p + 9100.;
      for (int i = 0; i < 5; i++) { float g = a * (1. - smoothstep(.25, .9, piksel / b)); s += g * dalga(q / b); w += a; s += (a - g) * .5; q = mat2(.8, .6, -.6, .8) * q; a *= .52; b *= .47; }
      float bolge = dalga(p / 41000. + 3.) * .6 + dalga(p / 160000. + 8.) * .4;
      float esik = mix(.68, .47, bolge) + .3 * (1. - smoothstep(600., 6500., length(p)));
      return smoothstep(esik, esik + .13, s / w);
    }
    float kraterEgim(vec2 p, float a, float olas) {
      vec2 c = floor(p / a); float e = 0.;
      for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) {
        vec2 k = c + vec2(i, j);
        if (rastK(k + a) > olas) continue;
        float r = a * (.05 + .3 * pow(rastK(k + 9.), 2.)); vec2 d = p - (k + .2 + .6 * vec2(rastK(k + 3.), rastK(k + 5.))) * a;
        float L = length(d), q = L / r;
        float m = q < 1. ? .62 * q * (1. - smoothstep(.82, 1., q)) - .3 * smoothstep(.86, 1., q) : -.3 * exp(-(q - 1.) * 4.);
        e += m * d.y / max(L, 1e-3);
      }
      return e;
    }
    void main() {
      vec3 d = normalize(vYon);
      // Küreyle kesişme, yarıçapa bölünmüş birimle: ufka yakın ışınlarda da duyarlı kalır.
      float bb = d.y + dot(goz, d) / R, fark = bb * bb - cc;
      bool carpti = fark > 0. && bb < 0.;
      float uzak = carpti ? cc / (-bb + sqrt(fark)) * R : 1e9;
      vec2 p = goz.xz + d.xz * uzak; p *= 1. + dot(p, p) / (6. * R * R); p += merkez;
      float alt = R * cc / (sqrt(1. + cc) + 1.);                     // gözün yüksekliği
      float piksel = carpti ? uzak * fwidth(d.y) * 1.3 / max(.05, -bb) : 1e6;

      vec3 zemin = vec3(0.);
      float golge = 1.;
      if (carpti) {
        vec3 u = yer(p);
        // Uydunun göremediği ince ayrıntı: ormanda ağaç tepeleri, çayırda ot öbekleri
        float yakin = 1. - smoothstep(2., 14., piksel);
        float orman = ormanlik(u);
        if (bulut > 0.) u = mix(orta, u, mix(yumusat, 1., smoothstep(900., 7000., alt)));
        if (yakin > 0. && bulut > 0.) {
          u *= 1. + yakin * (.22 * (1. - orman) * (dalga(p / 7.) - .5) + .3 * (1. - orman) * (dalga(p / 2.3) - .5) + .25 * (dalga(p / 31.) - .5));
          u *= mix(1., benek(p, piksel), orman);
        }
        // Uydu görüntüsü yakından bulanık lekelere ayrılır; alçaktan bakınca karşıtlık azaltılır.
        if (krater > 0.) u = mix(orta, u, mix(yumusat, 1., smoothstep(12., 180., piksel) * smoothstep(900., 7000., alt)));
        // Uydu görüntüsünün kaba kaldığı uzak yerlerde tarla ve orman öbekleri
        float kaba = smoothstep(1500., 9000., length(p)) * (1. - smoothstep(25., 160., piksel));
        if (kaba > 0. && bulut > 0.) u *= 1. + kaba * (.9 * (dalga(p / 290.) - .5) + .6 * (dalga(p / 83.) - .5));
        zemin = u * kazanc;
        if (krater > 0.) {
          float e = kraterEgim(p, 5.5, .5) * (1. - smoothstep(.15, .9, piksel));
          e += kraterEgim(p + 31., 26., .5) * (1. - smoothstep(.8, 4., piksel)) + kraterEgim(p + 77., 120., .4) * (1. - smoothstep(4., 18., piksel));
          e += kraterEgim(p + 13., 520., .4) * (1. - smoothstep(16., 70., piksel)) + kraterEgim(p + 57., 2300., .3) * (1. - smoothstep(70., 300., piksel));
          float egik = clamp((gunes.y - e * gunes.z * .8) / gunes.y, .08, 1.7);
          zemin *= mix(1., egik, krater) * (.86 + .28 * dalga(p / 330.) * (1. - smoothstep(60., 300., piksel)) + .14 * smoothstep(60., 300., piksel));
        }
        if (bulut > 0.) golge = 1. - .55 * bulutlar(p + vec2(0., 1800. / gunes.y * gunes.z), piksel);
      }

      // Bulut katmanı 1.800 metrededir.
      float cb = cc - 3600. / R, fb = bb * bb - cb, tb = -1., yogun = 0.; vec3 pamuk = vec3(0.);
      if (bulut > 0. && fb > 0.) {
        tb = cb < 0. ? (-bb + sqrt(fb)) * R : bb < 0. ? cb / (-bb + sqrt(fb)) * R : -1.;
        if (tb > 0. && tb < uzak) {
          vec2 q = goz.xz + d.xz * tb; q *= 1. + dot(q, q) / (6. * R * R); q += merkez;
          float pb = tb * fwidth(d.y) * 1.3 / max(.05, abs(bb));
          yogun = bulutlar(q, pb);
          float kalinlik = bulutlar(q + vec2(0., 420.), pb);
          pamuk = mix(vec3(1.95, 1.95, 1.97), vec3(.86, .92, 1.02), clamp(kalinlik * .55 + (cb < 0. ? .25 : 0.), 0., 1.));
          yogun *= 1. - smoothstep(9e5, 1.6e6, tb);
        }
      }

      // Havada saçılan ışık: bakış ışını boyunca toplanır.
      vec3 isik = vec3(0.), gecen = vec3(1.), isikB = vec3(0.), gecenB = vec3(1.);
      if (parlak > 0.) {
        float ct = cc - (2. * tavan / R + tavan * tavan / (R * R)), ft = bb * bb - ct;
        if (ft > 0.) {
          float s0 = ct > 0. ? (bb < 0. ? ct / (-bb + sqrt(ft)) * R : -1.) : 0., s1 = min(uzak, (-bb + sqrt(ft)) * R);
          if (s0 >= 0. && s1 > s0) {
            float mu = dot(d, gunes), us = mix(2.2, 1., smoothstep(4000., 40000., alt));
            float fr = .0597 * (1. + mu * mu) , fm = .0195 / pow(1.5776 - 1.52 * mu, 1.5);
            vec3 tau = vec3(0.); float once = s0;
            for (int i = 1; i <= ADIM; i++) {
              float s = s0 + (s1 - s0) * pow(float(i) / float(ADIM), us), ds = s - once, o = (s + once) * .5 / R; once = s;
              float q = cc + 2. * bb * o + o * o, h = max(0., R * q / (sqrt(1. + q) + 1.));
              float yr = exp(-h / kalin), ym = exp(-h / 1200.);
              vec3 sR = sacilma * yr; float sM = pus * ym;
              vec3 yarim = tau + (sR + sonum * yr + sM * 1.1) * ds * .5;
              tau += (sR + sonum * yr + sM * 1.1) * ds;
              vec3 gunesten = (sacilma + sonum) * kalin * yr / gunes.y;
              // Son terim, birden çok kez saçılan ışığın yaklaşık payıdır.
              isik += (sR * (fr + .026) + sM * fm) * exp(-yarim - gunesten) * ds * parlak;
              if (s < tb) { isikB = isik; gecenB = exp(-tau); }
            }
            gecen = exp(-tau);
          }
        }
      }
      /* Gökyüzü daha fotoğrafken yerdeki pus da fotoğraftaki kadar azdır; yoksa tepelerin
         altında, ufuk boyunca açık renkli bir şerit kalır. */
      float hava = carpti ? mix(.12, 1., agirlik) : 1.;
      vec3 renk = carpti ? zemin * golge * mix(vec3(1.), gecen, hava) + isik * hava : isik;
      if (!carpti) { // güneş
        float a = acos(clamp(dot(d, gunes), -1., 1.)) * 57.2958;
        renk += gecen * (6. * (1. - smoothstep(.24, .3, a)) + .5 * exp(-a * 1.7) + .05 * exp(-a / 4.));
      }
      if (yogun > 0.) renk = mix(renk, pamuk * mix(vec3(1.), gecenB, .8) + isikB, yogun);
      renk = 1. - exp(-renk * 1.25);                                // parlak ufuk beyaza patlamasın, film gibi yumuşasın
      // Ufuk çizgisi bir piksel kadar yumuşatılır; altı yer, üstü gökyüzü ağırlığıyla çizilir.
      float ufkaUzak = -bb - sqrt(max(cc, 0.)), incelik = max(fwidth(d.y), 1e-6);
      gl_FragColor = vec4(renk, mix(agirlik, max(yerAgirlik, agirlik), smoothstep(-.5, 1., ufkaUzak / incelik)));
      #include <colorspace_fragment>
    }`;

  class Uzay {
    constructor(group, mobile) {
      const THREE = AFRAME.THREE, v = value => ({ value }), blank = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255]), 1, 1);
      blank.needsUpdate = true;
      this.blank = blank;
      this.u = { goz: v(new THREE.Vector3()), gunes: v(new THREE.Vector3(0, 1, 0)), sacilma: v(new THREE.Vector3()), sonum: v(new THREE.Vector3()), kazanc: v(new THREE.Vector3(1, 1, 1)), orta: v(new THREE.Vector3()),
        bosRenk: v(new THREE.Color('#2e4038')), merkez: v(new THREE.Vector2()), R: v(6371000), cc: v(0), agirlik: v(0), yerAgirlik: v(0), tavan: v(100000), kalin: v(8000), pus: v(0), parlak: v(1),
        bulut: v(0), krater: v(0), katSayi: v(0), yumusat: v(1), yari: v([1, 1, 1, 1, 1]), k0: v(blank), k1: v(blank), k2: v(blank), k3: v(blank), k4: v(blank) };
      this.mesh = new THREE.Mesh(new THREE.BoxGeometry(2e5, 2e5, 2e5), new THREE.ShaderMaterial({
        uniforms: this.u, defines: { ADIM: mobile ? 9 : 16 }, side: THREE.BackSide, depthTest: false, depthWrite: false,
        // Karışım elle verilir: saydam sayılsaydı döşeme ve balondan sonra, onların üstüne çizilirdi.
        blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, // tuval saydamlaşmasın; yoksa arkadaki sayfa görünür
        vertexShader: 'varying vec3 vYon; void main() { vYon = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: FRAG }));
      this.mesh.renderOrder = -9.5;
      this.mesh.frustumCulled = false;
      this.mesh.visible = false;
      group.add(this.mesh);
    }
    setPlanet(name, sunElevation) {
      const P = GOK[name], u = this.u;
      this.name = name;
      for (const k of ['yumusat', 'R', 'tavan', 'kalin', 'pus', 'parlak', 'bulut', 'krater']) u[k].value = P[k];
      for (const k of ['sacilma', 'sonum', 'kazanc', 'orta']) u[k].value.fromArray(P[k]);
      u.gunes.value.set(0, Math.sin(sunElevation), Math.cos(sunElevation));
      u.bosRenk.value.set({ dunya: '#2e4038', mars: '#7a5648', ay: '#2e2e2e' }[name]);
      u.yari.value = [0, 1, 2, 3, 4].map(i => P.yari[i] || 1);
      u.katSayi.value = 0;
    }
    layers(name) { return GOK[name].yari.map((_, i) => name + i); }
    setLayer(i, texture) { this.u['k' + i].value = texture; }
    setCount(n) { this.u.katSayi.value = n; }
    /* eye: gözün sahnedeki yeri; under: kürenin sahneye değdiği nokta (x, z). Deney düz yerde geçer;
       kürenin değme noktası bakılan yerin altında tutulur ki ikisi göze aynı görünsün. */
    follow(eye, under) {
      const R = this.u.R.value, x = eye.x - under.x, z = eye.z - under.z, y = eye.y;
      const c = y * y + 2 * R * y + x * x + z * z, height = c / (Math.sqrt(R * R + c) + R);
      const sky = ramp(height, GOKYUZU), ground = ramp(height, YER);
      this.mesh.visible = ground > 0;
      this.mesh.position.copy(eye);
      this.u.goz.value.set(x, y, z);
      this.u.merkez.value.set(under.x, under.z);
      this.u.cc.value = c / (R * R);
      this.u.agirlik.value = sky; this.u.yerAgirlik.value = ground;
      return { sky, ground };
    }
  }
  Uzay.ORMAN = ORMAN;
  root.Uzay = Uzay;
})(self);
