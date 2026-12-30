/* kalite.js: görüntü kalitesi. "Otomatik" seçiliyken kareler gecikirse çözünürlüğü ve ot sayısını azaltır;
   böylece zayıf okul bilgisayarında da deney akıcı kalır. Fizik hesabı hiç değişmez. */
(function (root) {
  const RATIO = [2, 1.1, 0.8];             // düzeye göre en büyük piksel oranı
  /* Gözlükte görüşün kenarını kabalaştırma payı (foveation). 0,34'ün üstünde Quest'te kenarlarda koyu kareler
     oluşabiliyor; bu yüzden yalnızca "hafif" düzeyde ve o sınırın altında kullanılır. */
  const FOVEA = [0, 0, 0.3];
  const SLOW = 1000 / 42, SLOW_VR = 1000 / 64; // bundan uzun süren kareler "yavaş"tır; gözlük 72 kare ister
  const WINDOW = 80;                       // ölçüm penceresi (kare)
  AFRAME.registerComponent('kalite', {
    init() {
      this.level = 0; this.mode = 'oto'; this.times = []; this.wait = 240;
      document.addEventListener('visibilitychange', () => this.calm());
      for (const e of ['enter-vr', 'exit-vr']) this.el.addEventListener(e, () => setTimeout(() => { this.done = this.level; this.stopped = this.tried = false; this.use(this.mode === 'hafif' ? 2 : 0); }));
    },
    // Ölçüme ara ver: yükleme, sekme değişimi veya ayar sonrası ilk kareler yanıltır.
    calm(frames = 150) { this.wait = frames; this.times.length = 0; },
    set(mode) { this.mode = mode; this.tried = false; this.use(mode === 'hafif' ? 2 : 0); },
    use(level) {
      this.level = level; this.calm();
      const go = () => this.el.components.ortam.quality(level);
      if (!this.el.renderer.xr.isPresenting) { this.el.renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, RATIO[level])); go(); return; }
      this.el.renderer.xr.setFoveation(FOVEA[level]);
      if (level !== this.done) document.querySelector('[gozlem-noktasi]').components['gozlem-noktasi'].blink(go); // gölgelendiriciler yeniden derlenir, görüntü bir an durabilir
      this.done = level;
    },
    tick(time, delta) {
      if (this.mode !== 'oto' || document.hidden || this.stopped) return;
      if (this.wait > 0) { this.wait--; return; }
      this.times.push(delta);
      if (this.times.length < WINDOW) return;
      const mid = this.times.sort((a, b) => a - b)[WINDOW >> 1];
      this.times.length = 0;
      if (this.el.is('vr-mode') && root.deney.state === 'calisiyor') return; // gözlükte düzey, top havadayken değişmez
      // Düşürmek işe yaramadıysa sorun görüntü değildir (ör. pil tasarrufu); eski hâline dönülür.
      if (this.tried && mid > this.tried * 0.92) { this.stopped = true; this.use(this.level - 1); return; }
      this.tried = false;
      if (mid > (this.el.is('vr-mode') ? SLOW_VR : SLOW) && this.level < 2) { this.tried = mid; this.use(this.level + 1); }
    }
  });
})(self);
