/* oturum.js: gözlükte geçen süre. Öğretmen yönergesi her öğrencinin gerçek kullanım süresinin yazılmasını ister; elle
   tutmak yerine burada ölçülür. Yalnızca gözlük takılıyken sayar: çıkarılınca kareler durur, süre de durur.
   Süreler bu cihazda ve yalnızca o gün için saklanır; ad yazılmaz, hiçbir yere gönderilmez. */
(function (root) {
  const KEY = 'gozlukSureleri', SHORT = 5; // bu kadar saniyeden kısa süren listeye girmez
  const day = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-'); };
  const load = () => {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      return d && d.gun === day() && Array.isArray(d.sureler) ? d.sureler.filter(q => Array.isArray(q) && q.every(Number.isFinite)) : [];
    } catch { return []; }
  };
  const save = list => { try { if (list.length) localStorage.setItem(KEY, JSON.stringify({ gun: day(), sureler: list })); else localStorage.removeItem(KEY); } catch {} };
  let old = [], now = null, kept = 0; // now: [başlangıç saati (ms), süre (s)]
  const keep = () => { if (now && now[1] >= SHORT) save([...old, [now[0], Math.round(now[1])]]); kept = now ? now[1] : 0; };

  root.Oturum = {
    // Gözlük takıldı veya sıra yeni öğrenciye geçti
    start() { this.stop(); old = load(); now = [Date.now(), 0]; kept = 0; },
    tick(seconds) { if (!now) return; now[1] += seconds; if (now[1] - kept > 10) keep(); }, // tarayıcı birden kapanırsa en çok 10 saniye yitirilir
    stop() { keep(); now = null; },
    get list() { return load().map(([at, s]) => ({ at: new Date(at), s })); },
    clear() { save([]); }
  };
})(self);
