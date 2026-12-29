/* ses.js: atış ve yere değme sesleri. Dosya kullanılmaz, sesler o anda üretilir.
   Ses havada yayılır: uzağa düşen topun sesi geç duyulur, havası olmayan Ay'da hiç duyulmaz. */
(function (root) {
  const SPEED = { dunya: 340, mars: 240, ay: 0 };   // sesin havadaki hızı (m/s)
  const AIR = { dunya: 1, mars: 0.35, ay: 0 };      // ince Mars havasında ses kısıktır
  let ctx = null, noise = null;
  const Ses = {
    on: true,
    // Tarayıcı, sesi ancak öğrenci bir düğmeye bastıktan sonra açar.
    wake() {
      const C = root.AudioContext || root.webkitAudioContext;
      if (!C) return;
      if (!ctx) {
        ctx = new C();
        noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const d = noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ctx.state === 'suspended') ctx.resume();
    },
    burst(at, freq, q, length, level) {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
      g.gain.setValueAtTime(level, at); g.gain.exponentialRampToValueAtTime(0.0001, at + length);
      s.connect(f).connect(g).connect(ctx.destination);
      s.start(at, Math.random() * 0.4, length + 0.05);
    },
    thump(at, from, to, length, level) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + length);
      g.gain.setValueAtTime(level, at); g.gain.exponentialRampToValueAtTime(0.0001, at + length);
      o.connect(g).connect(ctx.destination);
      o.start(at); o.stop(at + length + 0.05);
    },
    // Fırlatıcının yayı veya mıknatısın bırakma tıkırtısı
    // Yükseldikçe hava incelir, ses kısılır: her 8 km'de yaklaşık üçte birine iner.
    launch(v0, planet, h = 0) {
      const k = AIR[planet] * Math.exp(-h / 8000);
      if (!this.on || !ctx || k < 0.005) return;
      const t = ctx.currentTime;
      this.burst(t, 2600, 3, 0.05, 0.25 * k);
      if (v0 > 0) { this.burst(t, 700, 1.2, 0.14, 0.4 * k); this.thump(t, 190, 80, 0.12, 0.25 * k); }
    },
    impact(m, v, distance, planet) {
      const k = AIR[planet];
      if (!this.on || !ctx || !k || distance > 2500) return; // daha uzaktan duyulmaz
      const t = ctx.currentTime + distance / SPEED[planet];
      const level = Math.min(0.9, 0.12 + 0.03 * v * Math.cbrt(m)) * k / (1 + distance / 25);
      this.thump(t, 120 / Math.cbrt(m) + 30, 38, 0.22, level);
      this.burst(t, 420, 0.8, 0.13, level * 0.8);
    }
  };
  root.Ses = Ses;
})(self);
