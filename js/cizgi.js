/* cizgi.js: sahnedeki ince çizgiler ve iz noktaları. Kalınlıkları ekrana göredir: göz ne kadar uzaklaşırsa
   uzaklaşsın çizgi incelip kopmaz, yaklaşınca kalın bir boruya dönüşmez. İnce koyu kenar, çizgiyi açık
   gökte, bulutta ve çayırda aynı derecede okunur kılar. Yerler çift duyarlıklı tutulur ve göze göre
   aktarılır; 100 km yukarıda da titremez. */
(function (root) {
  // aci: bir ekran pikselinin gözden görülen açısı (VR'da eşdeğeri). Bütün çizgiler ortak kullanır.
  const ortak = { aci: { value: 0.0014 } }, alive = new Set();

  const VERT = `
    attribute vec3 yon; attribute vec2 kenar;
    uniform float aci, yari, govde, golge;
    varying float vKenar, vYari, vTam, vYol, vUzak;
    void main() {
      vec4 p = modelViewMatrix * vec4(position, 1.);
      vec3 n = cross(mat3(modelViewMatrix) * yon, p.xyz);
      float L = length(n);
      n = L > 0. ? n / L : vec3(1., 0., 0.);
      // Kalınlık derinlikle doğrusaldır: gözün arkasına uzanan parça da doğru çizilir.
      vUzak = -p.z; vYol = kenar.y;
      vYari = yari * aci * vUzak + govde;
      vTam = vYari + golge * aci * vUzak;
      vKenar = kenar.x * vTam;
      p.xyz += n * vKenar;
      gl_Position = projectionMatrix * p;
    }`;
  const FRAG = `
    uniform vec3 renk; uniform float aci, opak, kesik;
    varying float vKenar, vYari, vTam, vYol, vUzak;
    float parca(float u) { float w = max(fwidth(u), 1e-4); return 1. - smoothstep(.29 - w, .29 + w, abs(fract(u + .5) - .5)); }
    void main() {
      float a = abs(vKenar), w = fwidth(vKenar) * .75;
      float ic = 1. - smoothstep(vYari - w, vYari + w, a), dis = .5 * (1. - smoothstep(vYari * .8, vTam, a));
      float A = ic + dis * (1. - ic);
      vec3 c = renk * ic * (1. + .22 * (1. - smoothstep(0., vYari * .7, a))) / max(A, 1e-4);
      if (kesik > 0.) { // Kesik boyu ekranda hep benzerdir; uzaklaştıkça ikişer ikişer birleşir.
        float e = log2(max(kesik * aci * vUzak, 1e-4)), k = floor(e);
        A *= mix(parca(vYol / exp2(k)), parca(vYol / exp2(k + 1.)), smoothstep(.3, .7, e - k));
      }
      gl_FragColor = vec4(c, A * opak);
      if (gl_FragColor.a < .004) discard;
      #include <colorspace_fragment>
    }`;
  const NOKTA_VERT = `
    attribute vec2 kose, boy; uniform float aci, yari, govde; varying vec2 vKose; varying float vSaydam;
    void main() {
      vec4 p = modelViewMatrix * vec4(position, 1.);
      p.xy += kose * boy.x * 1.45 * (yari * aci * max(-p.z, 0.) + govde);
      vKose = kose * 1.45; vSaydam = boy.y;
      gl_Position = projectionMatrix * p;
    }`;
  const NOKTA_FRAG = `
    uniform vec3 renk; varying vec2 vKose; varying float vSaydam;
    void main() {
      float d = length(vKose), w = fwidth(d) * .75;
      float ic = 1. - smoothstep(1. - w, 1. + w, d), orta = 1. - smoothstep(.55 - w, .55 + w, d), dis = .5 * (1. - smoothstep(.9, 1.45, d));
      float A = ic + dis * (1. - ic);
      gl_FragColor = vec4(mix(renk, vec3(1.), orta) * ic / max(A, 1e-4), A * vSaydam);
      if (gl_FragColor.a < .004) discard;
      #include <colorspace_fragment>
    }`;

  // Noktaları göze göre aktaran ortak bölüm. each: bir noktanın kaç köşesi var?
  class Temel {
    constructor(count, each, vertexShader, fragmentShader, uniforms, { renk, opak = 1, sira = 5, derinlik = true }) {
      const THREE = AFRAME.THREE;
      this.count = count; this.each = each;
      this.P = new Float64Array(count * 3);
      this.eye = new THREE.Vector3(Infinity, 0, 0);
      this.dirty = true;
      const g = this.geometry = new THREE.BufferGeometry();
      this.attribute('position', 3);
      this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader, fragmentShader, transparent: true, depthWrite: false, depthTest: derinlik, side: THREE.DoubleSide,
        uniforms: { aci: ortak.aci, renk: { value: new THREE.Color(renk) }, opak: { value: opak }, ...uniforms } }));
      this.mesh.renderOrder = sira;
      this.mesh.frustumCulled = false;
      this.mesh.userData.cizgi = this;
      alive.add(this);
    }
    attribute(name, size) {
      const a = new AFRAME.THREE.BufferAttribute(new Float32Array(this.count * this.each * size), size);
      a.setUsage(AFRAME.THREE.DynamicDrawUsage);
      this.geometry.setAttribute(name, a);
      return a;
    }
    // Göz yarım metreden çok yer değiştirdiyse veya çizgi değiştiyse noktaları yeniden aktar.
    place(eye) {
      if (!this.mesh.visible || (!this.dirty && this.eye.distanceToSquared(eye) < 0.25)) return;
      this.dirty = false;
      this.eye.copy(eye); this.mesh.position.copy(eye);
      const { P, count, each } = this, a = this.geometry.attributes.position, A = a.array;
      for (let k = 0, o = 0; k < count; k++) for (let j = 0; j < each; j++) { A[o++] = P[k * 3] - eye.x; A[o++] = P[k * 3 + 1] - eye.y; A[o++] = P[k * 3 + 2] - eye.z; }
      a.needsUpdate = true;
    }
    dispose() { alive.delete(this); this.mesh.removeFromParent(); this.geometry.dispose(); this.mesh.material.dispose(); }
  }

  /* Bir veya birkaç şerit. parts: her şeridin nokta sayısı. kalin: piksel olarak kalınlık,
     govde: yakından bakınca buna eklenen gerçek yarıçap (m), kesik: kesik aralığı (piksel), 0 ise düz çizgi */
  class Cizgi extends Temel {
    constructor(parts, { kalin = 3, govde = 0, golge = 1.6, kesik = 0, ...rest }) {
      super(parts.reduce((a, b) => a + b, 0), 2, VERT, FRAG, { yari: { value: kalin / 2 }, govde: { value: govde }, golge: { value: golge }, kesik: { value: kesik } }, rest);
      this.yon = this.attribute('yon', 3); this.kenar = this.attribute('kenar', 2);
      const index = [];
      let k = 0;
      for (const n of parts) { for (let j = 0; j < n - 1; j++) { const a = (k + j) * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } k += n; }
      this.geometry.setIndex(index);
    }
    // k. nokta: yeri, çizginin oradaki yönü ve kesikler için baştan uzaklığı
    put(k, x, y, z, dx, dy, dz, along = 0) {
      const { P, yon, kenar } = this;
      P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = z;
      yon.setXYZ(k * 2, dx, dy, dz); yon.setXYZ(k * 2 + 1, dx, dy, dz);
      kenar.setXY(k * 2, -1, along); kenar.setXY(k * 2 + 1, 1, along);
      yon.needsUpdate = kenar.needsUpdate = this.dirty = true;
    }
  }
  // Uçları verilen düz parçalar: [[x1, y1, z1, x2, y2, z2], …]
  function lines(list, options) {
    const c = new Cizgi(list.map(() => 2), options);
    list.forEach(([x1, y1, z1, x2, y2, z2], i) => {
      const L = Math.hypot(x2 - x1, y2 - y1, z2 - z1) || 1, d = [(x2 - x1) / L, (y2 - y1) / L, (z2 - z1) / L];
      c.put(i * 2, x1, y1, z1, ...d, 0); c.put(i * 2 + 1, x2, y2, z2, ...d, L);
    });
    return c.mesh;
  }

  // Eşit zaman aralıklı iz noktaları: ortası açık, kenarı cismin renginde yuvarlaklar
  class Noktalar extends Temel {
    constructor(count, { cap = 5.6, govde = 0, ...rest }) {
      super(count, 4, NOKTA_VERT, NOKTA_FRAG, { yari: { value: cap / 2 }, govde: { value: govde } }, rest);
      const kose = this.attribute('kose', 2), index = [];
      this.boy = this.attribute('boy', 2);
      for (let k = 0; k < count; k++) {
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, y], j) => kose.setXY(k * 4 + j, x, y));
        index.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4 + 1, k * 4 + 3, k * 4 + 2);
      }
      this.geometry.setIndex(index);
    }
    put(k, x, y, z) { this.P[k * 3] = x; this.P[k * 3 + 1] = y; this.P[k * 3 + 2] = z; this.dirty = true; }
    // size: 0 görünmez, 1 tam boy
    size(k, size, opacity) { for (let j = 0; j < 4; j++) this.boy.setXY(k * 4 + j, size, opacity); this.boy.needsUpdate = true; }
  }

  function clear(group) {
    group.children.slice().forEach(o => {
      if (o.userData.cizgi) { o.userData.cizgi.dispose(); return; }
      group.remove(o);
      if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
      if (o.geometry && !o.isSprite) o.geometry.dispose();
    });
  }

  // Sahne her karede, her şey yerleştikten sonra çağırır. pixel: bir pikselin açısı (radyan)
  function update(eye, pixel) { ortak.aci.value = pixel; alive.forEach(c => c.place(eye)); }

  root.Cizim = { Cizgi, Noktalar, lines, clear, update };
})(self);
