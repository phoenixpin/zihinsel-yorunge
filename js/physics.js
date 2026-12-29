/* physics.js: dört atış türünün ortak hareket bağıntıları.
   SI birimleri kullanılır, yukarı yön pozitiftir, hava direnci yoktur. */
(function (root) {
  const GRAVITY = { dunya: 9.81, mars: 3.71, ay: 1.62 };

  // t anındaki konum, hız ve ivme. Serbest düşme için v0 = 0 ve angle = 0 verilir.
  function calculateMotion(t, v0, angle, h0, g = GRAVITY.dunya) {
    const rad = angle * Math.PI / 180;
    const vx = v0 * Math.cos(rad);
    const vy0 = v0 * Math.sin(rad);
    const vy = vy0 - g * t;
    return {
      x: vx * t,
      y: h0 + vy0 * t - 0.5 * g * t * t,
      vx, vy,
      speed: Math.hypot(vx, vy),
      ax: 0, ay: -g
    };
  }

  // Cismin yere (y = 0) ulaşma süresi.
  function flightTime(v0, angle, h0, g = GRAVITY.dunya) {
    const vy0 = v0 * Math.sin(angle * Math.PI / 180);
    return (vy0 + Math.sqrt(vy0 * vy0 + 2 * g * h0)) / g;
  }

  // En yüksek noktaya ulaşma süresi (vᵧ = 0). Yukarı doğru atılmayan cisimde sıfırdır.
  function apexTime(v0, angle, g = GRAVITY.dunya) {
    return Math.max(0, v0 * Math.sin(angle * Math.PI / 180)) / g;
  }

  // Kütlesi m olan dolu demir kürenin yarıçapı (m). Yoğunluk 7870 kg/m³.
  function ironRadius(m) { return Math.cbrt(3 * m / (4 * Math.PI * 7870)); }

  // Gezegenlerin ortalama yarıçapı (m)
  const RADIUS = { dunya: 6371000, mars: 3389500, ay: 1737400 };
  /* Deneyin üst sınırı: Dünya'da atmosferin kabul edilen sınırı (Kármán çizgisi, 100 km).
     Karşılaştırma yapılabilsin diye Mars ve Ay'da da aynıdır. */
  const LIMIT = 100000;
  // Yerden dik atılınca tam H yüksekliğine çıkan ilk hız
  function speedFor(H, g) { return Math.sqrt(2 * g * H); }
  // H yüksekliğinde gerçek yer çekiminin yüzeydekine oranı. Deneyde g sabit alınır; bu yalnızca bilgidir.
  function gravityRatio(H, R) { return (R / (R + H)) ** 2; }

  const api = { GRAVITY, RADIUS, LIMIT, calculateMotion, flightTime, apexTime, ironRadius, speedFor, gravityRatio };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Fizik = api;
})(typeof self !== 'undefined' ? self : this);
