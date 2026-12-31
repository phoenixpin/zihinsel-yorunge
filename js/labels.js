/* labels.js: 3B sahnedeki yazılar. A-Frame'in hazır yazı tipinde ş, ğ, ı, İ bulunmadığı için
   yazılar tuvale (canvas) çizilip doku olarak kullanılır. Koyu zemin üstüne açık yazı, çayırda da
   Ay'da da okunur. Alt simge: 'v_{x}'. */
(function (root) {
  // 2023'ten eski Firefox ve 2022'den eski Chrome'da tuvalin köşesi yuvarlak dikdörtgeni yoktur; okul tahtalarında olabilir.
  const tuval = CanvasRenderingContext2D.prototype;
  if (!tuval.roundRect) tuval.roundRect = function (x, y, w, h, r = 0) {
    const q = Math.min(r, w / 2, h / 2);
    this.moveTo(x + q, y);
    for (const [a, b, c, d] of [[x + w, y, x + w, y + h], [x + w, y + h, x, y + h], [x, y + h, x, y], [x, y, x + w, y]]) this.arcTo(a, b, c, d, q);
    this.closePath();
  };

  const FONT = '"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif', H = 96;
  // Hesap artığı yüzünden 43,75 yerine 43,7499… çıkan sayı aşağı yuvarlanmasın.
  const sayi = (x, d = 2) => {
    const s = (x * (1 + 1e-11)).toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d });
    return (/^-[0,]+$/.test(s) ? s.slice(1) : s).replace('-', '−');
  };

  // Ayarlanan değerler: tam sayıysa virgülsüz, değilse bir basamak (12 veya 12,5)
  const kisa = x => sayi(x, Number.isInteger(x) ? 0 : 1);

  // Uzunluk: 10 km'ye kadar metre, sonrası kilometre
  const birim = x => (Math.abs(x) < 10000 ? [1, 'm'] : [1000, 'km']);
  const mesafe = (x, d = 2) => { const [k, u] = birim(x); return sayi(x / k, d) + ' ' + u; };

  // Kameraya dönük yazı. height: metre cinsinden etiket yüksekliği. W: tuvalin eni; uzun cümlede artırılır.
  function makeLabel(height, color = '#f2f5f2', W = 512) {
    const THREE = AFRAME.THREE, canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true }));
    sprite.renderOrder = 10;
    sprite.center.set(0, 0.5);
    sprite.setSize = k => sprite.scale.set(k * W / H, k, 1);
    sprite.setSize(height);
    let last = null, width = 0, when = 0;
    // canli: her karede değişen değer; saniyede 12 kez yenilenir, hem okunur hem gözlüğü yormaz.
    // align: yazının dayanak noktasına göre yeri: 'left' sağında, 'right' solunda, 'center' ortasında durur
    sprite.write = (text, align = 'left', canli = false) => {
      const now = performance.now();
      if (text !== last && !(canli && now - when < 80)) {
        last = text; when = now;
        const c = canvas.getContext('2d'), parts = text.split(/_\{([^}]*)\}/); // tek sıradakiler alt simge
        const font = i => '600 ' + (i % 2 ? 36 : 54) + 'px ' + FONT;
        const size = parts.map((s, i) => { c.font = font(i); return c.measureText(s).width; });
        width = Math.min(W, size.reduce((a, b) => a + b, 0) + 36);
        c.clearRect(0, 0, W, H);
        c.fillStyle = 'rgba(16,22,20,.78)';
        c.beginPath(); c.roundRect(0, 8, width, H - 16, 18); c.fill();
        c.textBaseline = 'middle'; c.fillStyle = color;
        let x = 18;
        parts.forEach((s, i) => { c.font = font(i); c.fillText(s, x, i % 2 ? 64 : 51); x += size[i]; });
        texture.needsUpdate = true;
      }
      sprite.base = sprite.center.x = (align === 'center' ? width / 2 : align === 'right' ? width : 0) / W;
      sprite.frac = width / W; // yazının tuvalde kapladığı pay; çakışma denetiminde kullanılır
    };
    return sprite;
  }

  // Eksen ve cetvel aralığı: 1, 2, 2,5, 5 ve bunların 10 katları.
  const niceStep = (range, count) => {
    const raw = range / count, p = Math.pow(10, Math.floor(Math.log10(raw)));
    return [1, 2, 2.5, 5, 10].map(k => k * p).find(s => s >= raw * 0.999);
  };
  const decimals = step => [0, 1, 2, 3].find(d => Math.abs(step * 10 ** d - Math.round(step * 10 ** d)) < 1e-9) ?? 4;

  root.Yazi = { FONT, sayi, kisa, birim, mesafe, makeLabel, niceStep, decimals };
})(self);
