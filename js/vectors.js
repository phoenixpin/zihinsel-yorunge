/* vectors.js: hız ve ivme okları. */
(function (root) {
  function makeArrow(color) {
    const THREE = AFRAME.THREE;
    const group = new THREE.Group();
    // depthTest kapalı: yere yaklaşınca okun ucu zeminin arkasında kaybolmasın
    const mat = new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 16), mat);
    const head = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 24), mat);
    shaft.renderOrder = head.renderOrder = 8;
    group.add(shaft, head);
    // length: metre; işareti yönü verir (eksi = aşağı)
    group.setLength = (length, scale) => {
      const L = Math.abs(length);
      group.visible = L > 0.02;
      if (!group.visible) return;
      const headL = Math.min(0.5 * scale, L * 0.5);
      const w = 0.07 * scale * Math.min(1, headL / (0.5 * scale) + 0.3);
      shaft.scale.set(w, L - headL, w);
      shaft.position.y = (L - headL) / 2;
      head.scale.set(w * 2.6, headL, w * 2.6);
      head.position.y = L - headL / 2;
      group.rotation.x = length < 0 ? Math.PI : 0;
    };
    // Eğik yönlü ok: (dx, dy) metre cinsinden uç noktanın başlangıca uzaklığıdır.
    group.setVector = (dx, dy, scale) => {
      group.setLength(Math.hypot(dx, dy), scale);
      group.rotation.z = Math.atan2(dy, dx) - Math.PI / 2;
    };
    return group;
  }
  root.Vektor = { makeArrow };
})(self);
