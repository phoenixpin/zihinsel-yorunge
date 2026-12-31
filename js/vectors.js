/* vectors.js: hız ve ivme okları. Siyah çerçeve oku gökte, bulutta ve çayırda aynı derecede okunur kılar,
   üst üste gelen okları da birbirinden ayırır. */
(function (root) {
  // Ok ucunun boyu, gövdenin yarıçapı ve çerçevenin kalınlığı (ölçek 1 iken m)
  const HEAD = 0.5, BODY = 0.07, EDGE = 0.045, SIDES = 20;

  /* Ok tek seferde çizilir: önce çerçeve, yani okun her yönde EDGE kadar şişmiş hâli, sonra renkli ok. Derinlik
     denetimi kapalı olduğundan sonra gelen öndedir. Biçim bütün oklarda ortaktır, boyları gölgelendirici verir.
     Her satır, okun çevresini dönen bir halkadır: [gövde yarıçapı, uç yarıçapı, boyun, tepe, dışa, yukarı]; son ikisi
     çerçevenin o noktada ne yana şiştiğidir. */
  const c = Math.SQRT1_2, PARTS = [
    [[0, 0, 0, 0, 0, -1], [1, 0, 0, 0, 0, -1], [1, 0, 0, 0, c, -c], [1, 0, 0, 0, 1, 0], [1, 0, 1, 0, 1, 0]],
    [[0, 0, 1, 0, 0, -1], [0, 1, 1, 0, 0, -1], [0, 1, 1, 0, c, -c], [0, 1, 1, 0, 0.92, 0.39], [0, 0, 0, 1, 0.92, 0.39], [0, 0, 0, 1, c, c], [0, 0, 0, 1, 0, 1]],
    [[0, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0], [1, 0, 1, 0, 0, 0]],
    [[0, 0, 1, 0, 0, 0], [0, 1, 1, 0, 0, 0], [0, 0, 0, 1, 0, 0]]
  ];
  const VERT = `
    attribute vec4 yer; attribute vec3 pay;
    uniform vec4 boy; uniform float kalin; varying float vKontur;
    void main() {
      vec2 p = vec2(dot(yer.xy, boy.xy), dot(yer.zw, boy.zw)) + pay.xy * kalin;
      vKontur = pay.z;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x * p.x, p.y, position.z * p.x, 1.);
    }`;
  const FRAG = `
    uniform vec3 renk; varying float vKontur;
    void main() {
      gl_FragColor = vec4(renk * (1. - vKontur), 1.);
      #include <colorspace_fragment>
    }`;

  let shape = null;
  function makeShape() {
    const { BufferGeometry, Float32BufferAttribute } = AFRAME.THREE, turn = [], yer = [], pay = [], index = [];
    PARTS.forEach((rows, part) => rows.forEach((r, k) => {
      for (let j = 0; j <= SIDES; j++) {
        const at = turn.length / 3, a = 2 * Math.PI * j / SIDES;
        turn.push(Math.cos(a), 0, Math.sin(a)); yer.push(r[0], r[1], r[2], r[3]); pay.push(r[4], r[5], part < 2 ? 1 : 0);
        if (k && j) index.push(at - SIDES - 2, at - 1, at - SIDES - 1, at - SIDES - 1, at - 1, at);
      }
    }));
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(turn, 3)); g.setAttribute('yer', new Float32BufferAttribute(yer, 4)); g.setAttribute('pay', new Float32BufferAttribute(pay, 3));
    g.setIndex(index);
    return g;
  }

  // order: üst üste gelen oklarda büyük olan önde çizilir. pale: yolda geride kalan oklar, topunkilerden soluktur
  function makeArrow(color, order = 8, pale = false) {
    const THREE = AFRAME.THREE, up = new THREE.Vector3(0, 1, 0), way = new THREE.Vector3(), boy = new THREE.Vector4(), kalin = { value: 0 };
    const renk = new THREE.Color(color);
    if (pale) renk.lerp(new THREE.Color('#ffffff'), 0.1);
    // depthTest kapalı: yere yaklaşınca okun ucu zeminin arkasında kaybolmasın
    const arrow = new THREE.Mesh(shape || (shape = makeShape()), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false,
      uniforms: { boy: { value: boy }, kalin, renk: { value: renk } } }));
    arrow.renderOrder = order;
    arrow.frustumCulled = false; // boyunu gölgelendirici verir, three.js bilemez
    /* d: okun başından ucuna giden yol (Vector3, m). scale: ölçek, wide: gövdenin kalınlık çarpanı.
       Kısa ok her yönde aynı oranda küçülür; yalnızca boyu kısalsaydı ok değil yassı bir pul görünürdü. */
    arrow.point = (d, scale, wide = 1) => {
      const L = d.length(), k = Math.min(1, L / (2 * HEAD * scale)), thin = scale * Math.min(1, 1.3 * k), w = BODY * thin;
      arrow.visible = L > 0.004 * scale;
      if (!arrow.visible) return;
      arrow.quaternion.setFromUnitVectors(up, way.copy(d).divideScalar(L));
      boy.set(w * wide, w * (1.6 + wide), L - HEAD * scale * k, L);
      kalin.value = EDGE * thin;
    };
    return arrow;
  }
  // Hız okuyla üst üste gelen bileşen oku, çerçevesinin dışından görünecek kadar kalınlaşır. u: hızın öteki bileşeni (m)
  const thick = (u, scale) => 1 + 1.5 * Math.max(0, Math.min(1, 1 - Math.abs(u) / (0.7 * scale)));

  root.Vektor = { makeArrow, thick };
})(self);
