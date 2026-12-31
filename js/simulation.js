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
    egik: { v0: 20, angle: 45, h: 0, v0b: 20, angleB: 60 },
    dort: { v0: 15, angle: 45, h: 20, compare: true }
  };
  /* "Dört atış bir arada": aynı yerden, aynı anda ve aynı süratle. Eğik atış başta durur, çünkü ölçümler ve
     sahnedeki hız halkası ilk cismindir. */
  const DORT = ['Eğik atış', 'Yatay atış', 'Düşey atış', 'Serbest düşme'];

  const SMALL = { h: 20, v0: 30, v0b: 30 }; // sürgünün tek tek gezdiği küçük değerlerin sonu

  /* Paylaşılan bağlantı: egik-atis.html?yer=mars&hiz=20&aci=60&yukseklik=5
     Her atışta yalnızca o atışın değişkenleri yazılır; ikinci cisim ve oynatma ayarları gerekirse eklenir. */
  const RATES = [0.25, 0.5, 1, 5, 20];
  const ADRES = { gravity: 'yer', v0: 'hiz', angle: 'aci', h: 'yukseklik', m1: 'kutle', v0b: 'hiz2', angleB: 'aci2', m2: 'kutle2' };
  const KENDI = { serbest: ['h'], dusey: ['v0', 'h'], yatay: ['v0', 'h'], egik: ['v0', 'angle', 'h'], dort: ['v0', 'angle', 'h'] };
  const IKINCI = { serbest: ['m2'], dusey: ['v0b', 'm2'], yatay: ['m2'], egik: ['v0b', 'angleB', 'm2'], dort: [] };

  class Deney {
    constructor(params) {
      const tur = params.tur || 'serbest';
      this.params = Object.assign(
        { tur, gravity: 'dunya', m1: 1, m2: 1, compare: false, rate: 1, stopTop: false },
        TURLER[tur], params);
      this.opened();
      this.listeners = [];
      this.records = [];     // sonuna kadar izlenen atışların sonuçları, en yenisi sonda
      this.runs = [];        // aynı atışların değerleri; önceki atışın izi buradan çizilir
      this.t = 0;
      this.reach = 0;        // bu atışta ulaşılan en ileri an; geri sarınca da grafikte görünür kalır
      this.state = 'hazir';
    }
    get g() { return F.GRAVITY[this.params.gravity]; }
    // Yatayda da hareket var mı?
    get planar() { return this.params.tur !== 'serbest' && this.params.tur !== 'dusey'; }
    get four() { return this.params.tur === 'dort'; }

    // Cisimlerin başlangıç koşulları: 0 birinci, 1 karşılaştırılan cisim. "Dört atış"ta sıra DORT'taki gibidir.
    launch(i) {
      const p = this.params;
      if (this.four) return { v0: i === 3 ? 0 : p.v0, angle: [p.angle, 0, 90, 0][i], h: p.h, m: p.m1 };
      return i
        ? { v0: p.v0b ?? p.v0, angle: p.angleB ?? p.angle, h: p.h, m: p.m2 }
        : { v0: p.v0, angle: p.angle, h: p.h, m: p.m1 };
    }
    get bodies() { return this.four ? [0, 1, 2, 3] : this.params.compare ? [0, 1] : [0]; }
    duration(i = 0) { const b = this.launch(i); return F.flightTime(b.v0, b.angle, b.h, this.g); }
    topTime(i = 0) { const b = this.launch(i); return F.apexTime(b.v0, b.angle, this.g); }
    // t anındaki durum. Yere değen cisim, değdiği andaki değerlerde kalır.
    at(t, i = 0) {
      const b = this.launch(i);
      return F.calculateMotion(Math.min(t, this.duration(i)), b.v0, b.angle, b.h, this.g);
    }
    get now() { return this.at(this.t); }
    // Ölçülen ve izlenen top: ilki yere değdikten sonra havada kalanı, hepsi değince en son değeni
    get focus() {
      const last = this.T, i = this.bodies.find(i => this.t <= this.duration(i));
      return i ?? this.bodies.find(i => this.duration(i) === last);
    }
    get watched() { return this.at(this.t, this.focus); }
    top(i = 0) { return this.at(this.topTime(i), i).y; }
    range(i = 0) { return this.at(this.duration(i), i).x; }

    // Deneyin bütünü: son cismin yere değme anı, en büyük yükseklik ve menzil
    get T() { return Math.max(...this.bodies.map(i => this.duration(i))); }
    get maxHeight() { return Math.max(...this.bodies.map(i => this.top(i))); }
    get maxRange() { return this.planar ? Math.max(...this.bodies.map(i => this.range(i))) : 0; }
    /* Atışın harfle anılan anları: { ad, t, not }. Öğrenci etkinlik kâğıtlarındaki noktalarla aynıdır: yukarı çıkan topta
       A yükselirken, B tepede, C aynı yükseklikte alçalırken; düşen topta A başlangıç, B, C, D eşit aralıklarla. */
    get moments() {
      if (this.four) return [];
      const T = this.duration(0), top = this.topTime(0);
      if (!top) return [0, 0.3, 0.6, 0.9].map((k, i) => ({ ad: 'ABCD'[i], t: k * T, not: i ? 'Düşerken' : this.params.tur === 'serbest' ? 'Bırakıldığı an' : 'Atıldığı an' }));
      const list = [[0.36, 'Yükselirken'], [1, 'En yüksek noktada'], [1.64, 'Alçalırken']].map(([k, not], i) => ({ ad: 'ABC'[i], t: k * top, not }));
      return T > 3.2 * top ? [...list, { ad: 'D', t: 0.9 * T, not: 'Yere yaklaşırken' }] : list; // yüksekten atılınca tepeden sonra uzun bir düşüş vardır
    }
    // İz noktaları ve tablo satırları arasındaki süre (s); uzun uçuşlarda seyrekleşir.
    get strobe() { return [0.25, 0.5, 1, 2, 5, 10, 20].find(s => this.T / s <= 24) || 50; }

    // Değişkenlerin en büyük değeri. Hız sınırı, yerden dik atılan topu tam atmosfer sınırına çıkaran hızdır.
    max(key) { return key === 'h' ? F.LIMIT : key === 'm1' || key === 'm2' ? 10 : key.startsWith('v0') ? Math.floor(F.speedFor(F.LIMIT, this.g)) : 90; }

    min(key) { return key === 'h' ? (['serbest', 'yatay', 'dort'].includes(this.params.tur) ? 1 : 0) : key[0] === 'm' ? 1 : 5; }

    /* Sürgü çizgisi (0-1000). İlk %40'ı küçük değerleri tek tek gezer (0-20 m, 5-30 m/s); kalanı katlanarak
       atmosfer sınırına çıkar. Böylece hem 3 metre hem 60 kilometre aynı çizgiyle seçilir.
       Sayfadaki sürgü, VR paneli ve sahnedeki yükseklik halkası bunu ortak kullanır. */
    toLine(key, x) {
      const min = this.min(key), max = this.max(key), mid = SMALL[key] || max, at = SMALL[key] ? 400 : 1000;
      return x <= mid ? (x - min) / (mid - min) * at : at + Math.log(x / mid) / Math.log(max / mid) * (1000 - at);
    }
    // fine: elle çekerken küçük değerler de akıcı değişsin
    fromLine(key, s, fine) {
      const min = this.min(key), max = this.max(key), mid = SMALL[key] || max, at = SMALL[key] ? 400 : 1000;
      if (s <= at) { const x = min + (mid - min) * Math.max(0, s) / at; return fine ? Math.round(x * 10) / 10 : Math.round(x); }
      if (s >= 1000) return max;
      const x = mid * (max / mid) ** ((s - at) / (1000 - at)), q = x < 100 ? (fine ? 1 : 5) : x < 1000 ? (fine ? 5 : 20) : x < 10000 ? (fine ? 50 : 500) : 1000;
      return Math.min(max, Math.round(x / q) * q);
    }
    // Bir basışın değiştirdiği miktar sayının büyüklüğüne uyar: 1, 10, 100, 1.000
    nudge(key, by) {
      const x = this.params[key] - (by < 0 ? 0.05 : 0), q = key[0] === 'm' || key.startsWith('angle') || x < 100 ? 1 : x < 1000 ? 10 : x < 10000 ? 100 : 1000;
      return Math.round(Math.max(this.min(key), Math.min(this.max(key), this.params[key] + by * q)) * 10) / 10;
    }

    // VR'da sayfadan çıkmadan başka bir atış türüne geçer. Gezegen, kütle ve oynatma hızı kalır.
    switchTo(tur) {
      const { gravity, m1, rate } = this.params;
      for (const k of Object.keys(this.params)) delete this.params[k];
      Object.assign(this.params, { tur, gravity, m1, m2: 1, compare: false, rate, stopTop: false }, TURLER[tur]);
      this.first = { ...this.params };
      this.records = []; this.runs = [];
      this.t = this.reach = 0; this.state = 'hazir';
      this.emit('params');
    }

    // Şimdiki değerler, adrese yazılacak biçimde
    toQuery() {
      const p = this.params, q = [['yer', p.gravity], ...KENDI[p.tur].map(k => [ADRES[k], p[k]])];
      if (p.m1 !== 1) q.push(['kutle', p.m1]);
      if (p.compare && !this.four) q.push(['ikinci', 1], ...IKINCI[p.tur].map(k => [ADRES[k], p[k]]));
      if (p.stopTop) q.push(['tepe', 1]);
      if (p.rate !== 1) q.push(['oynatma', p.rate]);
      return q.map(x => x.join('=')).join('&');
    }
    /* Adresteki değerleri uygular. Adresi herkes yazabilir: sayı olmayan atlanır, sınır dışındaki en yakın sınıra
       çekilir. Gelen deney bu sayfanın başlangıcı sayılır, "Başlangıç değerlerine dön" ona döner. */
    fromQuery(text) {
      const q = new URLSearchParams(text), p = this.params, { tur } = p, before = JSON.stringify(p);
      const place = q.get('yer'), rate = Number(q.get('oynatma'));
      if (Object.keys(F.GRAVITY).includes(place)) this.set('gravity', place); // hız sınırı gezegene bağlı, bu yüzden önce
      for (const k of [...KENDI[tur], 'm1', ...IKINCI[tur]]) {
        const s = (q.get(ADRES[k]) || '').trim().replace(',', '.'), x = Number(s), unit = k.startsWith('angle') ? 1 : 10;
        if (s && isFinite(x)) this.set(k, Math.max(this.min(k), Math.min(this.max(k), Math.round(x * unit) / unit)));
      }
      if (q.get('ikinci') === '1') this.set('compare', true);
      if (q.get('tepe') === '1' && (tur === 'dusey' || tur === 'egik')) this.set('stopTop', true);
      if (RATES.includes(rate)) this.set('rate', rate);
      this.opened();
      return JSON.stringify(p) !== before;
    }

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
    opened() { const { gravity, m1, rate } = this.params; this.first = { ...this.params }; this.base = { gravity, m1, rate }; }
    // Değişkenleri sayfanın ilk açıldığı değerlere döndürür; deneme listesi kalır.
    restore() {
      const { rate, stopTop, ...rest } = this.first;
      Object.assign(this.params, rest);
      this.reset();
      this.emit('params');
    }
    /* Gözlük yeni öğrenciye geçti: ilk değerler ve boş deneme listesi. Önceki öğrencinin tür değiştirirken yanında
       taşıdığı gezegen, kütle ve oynatma hızı (switchTo) da sayfanın açıldığı değerlere döner. */
    fresh() {
      this.records = []; this.runs = [];
      Object.assign(this.params, this.first, this.base);
      this.first = { ...this.params };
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
        this.records.push({ key, no: this.records.length + 1, i, ...b, gravity: rest.gravity,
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
      /* Eğik atışta ikinci topun hızı ayrı bir değişkendir. Yalnızca top henüz eklenmemişken birincinin hızını izler: eklenince
         iki top önce aynı hızda ve farklı açıdadır. hiz2 yazmayan eski bağlantılar da bu sayede aynı deneyi açar. */
      const p = this.params;
      if (key === 'v0' && p.tur === 'egik' && !p.compare && p.v0b === p.v0) p.v0b = value;
      p[key] = value;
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

  Object.assign(Deney, { RATES, DORT });
  if (typeof module !== 'undefined' && module.exports) module.exports = { Deney };
  else root.Deney = Deney;
})(typeof self !== 'undefined' ? self : this);
