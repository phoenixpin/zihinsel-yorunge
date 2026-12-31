/* kalite.js: görüntü kalitesi. "Otomatik" seçiliyken kareler gecikirse çözünürlüğü ve ot sayısını azaltır;
   böylece zayıf okul bilgisayarında da deney akıcı kalır. Fizik hesabı hiç değişmez. */
(function (root) {
  const RATIO = [2, 1.1, 0.8];             // düzeye göre en büyük piksel oranı
  /* Gözlükte görüşün kenarını kabalaştırma payı (foveation). 0,34'ün üstünde Quest'te kenarlarda koyu kareler
     oluşabiliyor; bu yüzden yalnızca "hafif" düzeyde ve o sınırın altında kullanılır. */
  const FOVEA = [0, 0, 0.3];
  const SLOW = 1000 / 42, SLOW_VR = 1000 / 64; // bundan uzun süren kareler "yavaş"tır; gözlük 72 kare ister
  /* Ölçüm penceresi: 80 kare. Yavaş bilgisayarda bu kadar kare çok uzun sürer; orada en çok 2,5 saniyelik (en az 12)
     kareye bakılır. Bekleme de aynı yüzden süreyle sınırlıdır: yoksa ayar, en yavaş bilgisayarda en geç devreye girer. */
  const WINDOW = 80, SPAN = 2500, LEAST = 12;
  AFRAME.registerComponent('kalite', {
    init() {
      this.level = 0; this.mode = 'oto'; this.calm(240);
      document.addEventListener('visibilitychange', () => this.calm());
      for (const e of ['enter-vr', 'exit-vr']) this.el.addEventListener(e, () => setTimeout(() => { this.done = this.level; this.stopped = this.tried = false; this.use(this.mode === 'hafif' ? 2 : 0); }));
    },
    // Ölçüme ara ver: yükleme, sekme değişimi veya ayar sonrası ilk kareler yanıltır.
    calm(frames = 150) { this.wait = frames; this.rest = frames * 1000 / 60; this.times = []; this.sum = 0; },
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
      const vr = this.el.is('vr-mode');
      if (!vr && time < 20000 && !this.el.components.ortam.dome.material.map) { this.calm(240); return; } // gökyüzü gelmeden ölçme
      if (this.wait > 0) { this.rest -= delta; this.wait = !vr && this.rest <= 0 ? 0 : this.wait - 1; return; }
      this.times.push(delta); this.sum += delta;
      const n = this.times.length;
      if (n < WINDOW && (vr || n < LEAST || this.sum < SPAN)) return;
      const mid = this.times.sort((a, b) => a - b)[n >> 1];
      this.times = []; this.sum = 0;
      if (vr && root.deney.state === 'calisiyor') return; // gözlükte düzey, top havadayken değişmez
      if (mid <= (vr ? SLOW_VR : SLOW)) { this.tried = 0; return; }
      // Ara düzey tek başına yetmeyebilir (büyük ekranda çözünürlüğü değiştirmez); en hafifine kadar inilir.
      if (this.level < 2) { if (!this.tried) { this.tried = mid; this.from = this.level; } this.use(this.level + 1); return; }
      // O da işe yaramadıysa sorun görüntü değildir (ör. pil tasarrufu); ilk düzeye dönülür.
      if (this.tried && mid > this.tried * 0.92) { this.stopped = true; this.use(this.from); }
      this.tried = 0;
    }
  });
})(self);
