/* simulation.js: deneyin durumu ve zamanı. Ekranla ilgili hiçbir şey bilmez.
   Durumlar: hazir -> calisiyor <-> durakladi -> bitti */
(function (root) {
  const F = typeof require !== 'undefined' && typeof module !== 'undefined'
    ? require('./physics.js') : root.Fizik;

  /* Atış türlerinin başlangıç değerleri (rehber, bölüm 6).
     v0b ve angleB, karşılaştırılan ikinci cismin ilk hızı ve açısıdır. */
  const TURLER = {
    serbest: { v0: 0, angle: 0, h: 20, m2: 10 },
    dusey: { v0: 15, angle: 90, h: 0, v0b: 20 },
    yatay: { v0: 10, angle: 0, h: 20, v0b: 0 },
    egik: { v0: 20, angle: 45, h: 0, angleB: 60 }
  };

  class Deney {
    constructor(params) {
      const tur = params.tur || 'serbest';
      this.params = Object.assign(
        { tur, gravity: 'dunya', m1: 1, m2: 1, compare: false, rate: 1, stopTop: false },
        TURLER[tur], params);
      this.listeners = [];
      this.t = 0;
      this.state = 'hazir';
    }
    get g() { return F.GRAVITY[this.params.gravity]; }
    // Yatayda da hareket var mı?
    get planar() { return this.params.tur === 'yatay' || this.params.tur === 'egik'; }

    // Cisimlerin başlangıç koşulları: 0 birinci, 1 karşılaştırılan cisim.
    launch(i) {
      const p = this.params;
      return i
        ? { v0: p.v0b ?? p.v0, angle: p.angleB ?? p.angle, h: p.h, m: p.m2 }
        : { v0: p.v0, angle: p.angle, h: p.h, m: p.m1 };
    }
    get bodies() { return this.params.compare ? [0, 1] : [0]; }
    duration(i = 0) { const b = this.launch(i); return F.flightTime(b.v0, b.angle, b.h, this.g); }
    topTime(i = 0) { const b = this.launch(i); return F.apexTime(b.v0, b.angle, this.g); }
    // t anındaki durum. Yere değen cisim, değdiği andaki değerlerde kalır.
    at(t, i = 0) {
      const b = this.launch(i);
      return F.calculateMotion(Math.min(t, this.duration(i)), b.v0, b.angle, b.h, this.g);
    }
    get now() { return this.at(this.t); }
    top(i = 0) { return this.at(this.topTime(i), i).y; }
    range(i = 0) { return this.at(this.duration(i), i).x; }

    // Deneyin bütünü: son cismin yere değme anı, en büyük yükseklik ve menzil
    get T() { return Math.max(...this.bodies.map(i => this.duration(i))); }
    get maxHeight() { return Math.max(...this.bodies.map(i => this.top(i))); }
    get maxRange() { return this.planar ? Math.max(...this.bodies.map(i => this.range(i))) : 0; }
    // İz noktaları ve tablo satırları arasındaki süre (s); uzun uçuşlarda seyrekleşir.
    get strobe() { return [0.25, 0.5, 1].find(s => this.T / s <= 24) || 2; }

    onChange(fn) { this.listeners.push(fn); }
    emit(what) { this.listeners.forEach(fn => fn(what)); }

    toggle() {
      if (this.state === 'calisiyor') this.state = 'durakladi';
      else {
        if (this.state === 'bitti') this.t = 0;
        this.state = 'calisiyor';
      }
      this.emit('state');
    }
    reset() { this.t = 0; this.state = 'hazir'; this.emit('state'); }

    // Ağır çekim ve tepede durma deneyi sıfırlamaz; diğer değişkenler başa döndürür.
    set(key, value) {
      if (this.params[key] === value) return;
      this.params[key] = value;
      if (key !== 'rate' && key !== 'stopTop') { this.t = 0; this.state = 'hazir'; }
      this.emit('params');
    }

    // seconds: son kareden bu yana geçen gerçek süre
    step(seconds) {
      if (this.state !== 'calisiyor') return;
      const T = this.T, top = this.topTime(0), next = Math.min(this.t + seconds * this.params.rate, T);
      if (this.params.stopTop && this.t < top && next >= top) {
        this.t = top; this.state = 'durakladi'; this.emit('state');
        return;
      }
      this.t = next;
      if (this.t >= T) { this.state = 'bitti'; this.emit('state'); }
    }
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { Deney };
  else root.Deney = Deney;
})(typeof self !== 'undefined' ? self : this);
