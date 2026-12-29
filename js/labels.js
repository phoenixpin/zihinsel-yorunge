/* labels.js: 3B sahnedeki yazılar. A-Frame'in hazır yazı tipinde ş, ğ, ı, İ
   bulunmadığı için yazılar tuvale (canvas) çizilip doku olarak kullanılır. */
(function (root) {
  const FONT = '"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
  const sayi = (x, d = 2) => {
    const s = x.toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d });
    return (/^-[0,]+$/.test(s) ? s.slice(1) : s).replace('-', '−');
  };

  // Kameraya dönük yazı. height: metre cinsinden harf kutusu yüksekliği.
  function makeLabel(height, color = '#191919') {
    const THREE = AFRAME.THREE;
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 96;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: texture, depthTest: false, transparent: true }));
    sprite.renderOrder = 10;
    sprite.center.set(0, 0.5);
    sprite.scale.set(height * 512 / 96, height, 1);
    let last = null;
    sprite.write = (text, centered) => {
      if (text === last) return;
      last = text;
      const c = canvas.getContext('2d');
      c.clearRect(0, 0, 512, 96);
      c.font = '600 60px ' + FONT;
      c.textBaseline = 'middle';
      c.lineWidth = 12; c.lineJoin = 'round';
      c.strokeStyle = 'rgba(255,255,255,.9)';
      // Ortalanan yazıda dayanak noktası yazının ortasına kaydırılır.
      if (centered) sprite.center.set((10 + c.measureText(text).width / 2) / 512, 0.5);
      c.strokeText(text, 10, 50);
      c.fillStyle = color;
      c.fillText(text, 10, 50);
      texture.needsUpdate = true;
    };
    return sprite;
  }

  // Eksen ve cetvel aralığı: 1, 2, 2,5, 5 ve bunların 10 katları.
  const niceStep = (range, count) => {
    const raw = range / count, p = Math.pow(10, Math.floor(Math.log10(raw)));
    return [1, 2, 2.5, 5, 10].map(k => k * p).find(s => s >= raw * 0.999);
  };
  const decimals = step => [0, 1, 2, 3].find(d => Math.abs(step * 10 ** d - Math.round(step * 10 ** d)) < 1e-9) ?? 4;

  root.Yazi = { FONT, sayi, makeLabel, niceStep, decimals };
})(self);
