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
      this.first = { ...this.params };
      this.listeners = [];
      this.records = [];     // sonuna kadar izlenen atışların sonuçları, en yenisi sonda
      this.runs = [];        // aynı atışların değerleri; önceki atışın izi buradan çizilir
      this.t = 0;
      this.reach = 0;        // bu atışta ulaşılan en ileri an; geri sarınca da grafikte görünür kalır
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
    // Ölçülen ve izlenen top: birincisi yere değdikten sonra ikincisi hâlâ havadaysa ikincisi
    get focus() { return this.params.compare && this.t > this.duration(0) && this.duration(1) > this.duration(0) ? 1 : 0; }
    get watched() { return this.at(this.t, this.focus); }
    top(i = 0) { return this.at(this.topTime(i), i).y; }
    range(i = 0) { return this.at(this.duration(i), i).x; }

    // Deneyin bütünü: son cismin yere değme anı, en büyük yükseklik ve menzil
    get T() { return Math.max(...this.bodies.map(i => this.duration(i))); }
    get maxHeight() { return Math.max(...this.bodies.map(i => this.top(i))); }
    get maxRange() { return this.planar ? Math.max(...this.bodies.map(i => this.range(i))) : 0; }
    // İz noktaları ve tablo satırları arasındaki süre (s); uzun uçuşlarda seyrekleşir.
    get strobe() { return [0.25, 0.5, 1, 2, 5, 10, 20].find(s => this.T / s <= 24) || 50; }

    // Değişkenlerin en büyük değeri. Hız sınırı, yerden dik atılan topu tam atmosfer sınırına çıkaran hızdır.
    max(key) { return key === 'h' ? F.LIMIT : key === 'm1' || key === 'm2' ? 10 : key.startsWith('v0') ? Math.floor(F.speedFor(F.LIMIT, this.g)) : 90; }

    onChange(fn) { this.listeners.push(fn); }
    emit(what) { this.listeners.forEach(fn => fn(what)); }

    toggle() {
      if (this.state === 'calisiyor') this.state = 'durakladi';
      else {
        if (this.state === 'bitti') this.t = this.reach = 0;
        this.state = 'calisiyor';
      }
      this.emit('state');
    }
    // Değişkenleri sayfanın ilk açıldığı değerlere döndürür; deneme listesi kalır.
    restore() {
      const { rate, stopTop, ...rest } = this.first;
      Object.assign(this.params, rest);
      this.reset();
      this.emit('params');
    }
    get changed() { return Object.keys(this.first).some(k => k !== 'rate' && k !== 'stopTop' && this.params[k] !== this.first[k]); }
    reset() { this.t = this.reach = 0; this.state = 'hazir'; this.emit('state'); }
    // Zaman çizelgesinden bir ana gitme; deney orada durur.
    seek(t) {
      this.t = Math.max(0, Math.min(t, this.T));
      this.reach = Math.max(this.reach, this.t);
      this.state = this.t <= 0 ? 'hazir' : this.t >= this.T ? 'bitti' : 'durakladi';
      this.emit('state');
    }

    // Sonuna kadar izlenen atışı deneme listesine yazar; aynı değerlerle tekrarı bir kez yazılır.
    record() {
      const { rate, stopTop, compare, ...rest } = this.params;
      for (const i of this.bodies) {
        const b = this.launch(i), key = JSON.stringify([b.v0, b.angle, b.h, b.m, rest.gravity]);
        if (this.records.some(r => r.key === key)) continue;
        this.records.push({ key, no: this.records.length + 1, ...b, gravity: rest.gravity,
          T: this.duration(i), top: this.top(i), range: this.range(i), speed: this.at(this.duration(i), i).speed });
      }
      const run = JSON.stringify(rest);
      this.runs = [...this.runs.filter(x => x !== run), run].slice(-20);
    }
    // Şimdiki değerlerden farklı olan en son atış, ayrı bir deney olarak
    get ghost() {
      const { rate, stopTop, compare, ...rest } = this.params, now = JSON.stringify(rest);
      const run = compare ? null : this.runs.filter(x => x !== now).pop();
      return run ? new Deney(JSON.parse(run)) : null;
    }

    // Ağır çekim ve tepede durma deneyi sıfırlamaz; diğer değişkenler başa döndürür.
    set(key, value) {
      if (typeof value === 'number' && /^(h|v0b?|m[12])$/.test(key)) value = Math.max(0, Math.min(value, this.max(key))); // sınır hiçbir yoldan aşılmaz
      if (this.params[key] === value) return;
      this.params[key] = value;
      // Yer çekimi azalınca hız sınırı da düşer.
      if (key === 'gravity') for (const k of ['v0', 'v0b']) if (this.params[k] > this.max(k)) this.params[k] = this.max(k);
      if (key !== 'rate' && key !== 'stopTop') { this.t = this.reach = 0; this.state = 'hazir'; }
      this.emit('params');
    }

    // seconds: son kareden bu yana geçen gerçek süre
    step(seconds) {
      if (this.state !== 'calisiyor') return;
      const T = this.T, top = this.topTime(0), next = Math.min(this.t + seconds * this.params.rate, T);
      if (this.params.stopTop && this.t < top && next >= top) {
        this.t = top; this.reach = Math.max(this.reach, top); this.state = 'durakladi'; this.emit('state');
        return;
      }
      this.t = next;
      this.reach = Math.max(this.reach, next);
      if (this.t >= T) { this.state = 'bitti'; this.record(); this.emit('state'); }
    }
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { Deney };
  else root.Deney = Deney;
})(typeof self !== 'undefined' ? self : this);
