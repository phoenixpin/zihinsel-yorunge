/* vectors.js: hız ve ivme okları. */
(function (root) {
  const HEAD = 0.5, BODY = 0.07; // ok ucunun boyu ve gövdenin yarıçapı (ölçek 1 iken m)

  // order: üst üste gelen oklarda büyük olan önde çizilir
  function makeArrow(color, order = 8) {
    const THREE = AFRAME.THREE, up = new THREE.Vector3(0, 1, 0), way = new THREE.Vector3();
    const group = new THREE.Group();
    // depthTest kapalı: yere yaklaşınca okun ucu zeminin arkasında kaybolmasın
    const mat = new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 16), mat);
    const head = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 24), mat);
    shaft.renderOrder = head.renderOrder = order;
    group.add(shaft, head);
    /* d: okun başından ucuna giden yol (Vector3, m). scale: ölçek, wide: gövdenin kalınlık çarpanı.
       Kısa ok her yönde aynı oranda küçülür; yalnızca boyu kısalsaydı ok değil yassı bir pul görünürdü. */
    group.point = (d, scale, wide = 1) => {
      const L = d.length(), k = Math.min(1, L / (2 * HEAD * scale)), headL = HEAD * scale * k, w = BODY * scale * Math.min(1, 1.3 * k);
      group.visible = L > 0.004 * scale;
      if (!group.visible) return;
      group.quaternion.setFromUnitVectors(up, way.copy(d).divideScalar(L));
      shaft.scale.set(w * wide, L - headL, w * wide);
      shaft.position.y = (L - headL) / 2;
      head.scale.set(w * (1.6 + wide), headL, w * (1.6 + wide));
      head.position.y = L - headL / 2;
    };
    return group;
  }
  root.Vektor = { makeArrow };
})(self);
