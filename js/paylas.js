/* paylas.js: "Paylaş" penceresi. Şimdiki değerleri bağlantıya ve karekoda çevirir; bağlantıyı açan
   aynı deneyle başlar (simulation.js, toQuery ve fromQuery). Sunucu yoktur, bütün bilgi adrestedir. */
(function (root) {
  const SITE = 'https://phoenixpin.github.io/zihinsel-yorunge/simulations/'; // dosyadan açılan sayfa da yayındaki adresi paylaşır
  const $ = id => document.getElementById(id), sim = root.deney, box = $('paylas');
  const scene = $('sahne'), view = () => (scene.components && scene.components['atis-sahnesi'] || {}).view;

  function address() {
    const base = location.protocol === 'https:' ? location.origin + location.pathname : SITE + root.Sayfalar[sim.params.tur];
    return base + '?' + sim.toQuery() + (view() && view() !== 'yakin' ? '&bakis=' + view() : '');
  }
  // Karekodun koyu kareleri, satır satır birleştirilmiş dikdörtgenler: { n: kenarı, d: SVG yolu }
  function code(text) {
    const q = root.qrcode(0, 'M');
    q.addData(text); q.make();
    const n = q.getModuleCount();
    let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (!q.isDark(y, x)) continue;
      let w = 1;
      while (x + w < n && q.isDark(y, x + w)) w++;
      d += `M${x + 4} ${y + 4}h${w}v1h-${w}z`; x += w;
    }
    return { n, d };
  }
  // Tek bir SVG yoluna çizilir: her boyda keskin kalır. Çevresinde 4 karelik beyaz boşluk zorunludur.
  function draw(text) {
    if (!root.qrcode) { $('karekod').hidden = true; return; }
    const { n, d } = code(text);
    $('karekod').hidden = false;
    $('karekod').innerHTML = `<svg viewBox="0 0 ${n + 8} ${n + 8}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n + 8}v${n + 8}h-${n + 8}z"/><path fill="#000" d="${d}"/></svg>`;
  }
  // Kaydedilen resimdeki karekod (resim.js)
  function stamp(c, text, x, y, size) {
    if (!root.qrcode) return;
    const { n, d } = code(text);
    c.save(); c.translate(x, y); c.scale(size / (n + 8), size / (n + 8)); c.fillStyle = '#000'; c.fill(new Path2D(d)); c.restore();
  }
  function summary() {
    const one = i => root.Denetimler.describe({ ...sim.launch(i), i, gravity: sim.params.gravity });
    const name = document.querySelector('nav [aria-current]').textContent;
    return sim.params.compare && !sim.four ? `${name}. 1. top: ${one(0)}. 2. top: ${one(1)}.` : `${name}: ${one(0)}.`;
  }
  const COPY = 'Bağlantıyı kopyala';
  $('paylasAc').addEventListener('click', () => {
    if (sim.state === 'calisiyor') sim.toggle(); // pencere sahneyi örter; kaydedilen resim de bu anı göstersin
    const text = address();
    $('paylasAdres').value = text; $('paylasOzet').textContent = summary(); $('paylasKopyala').textContent = COPY;
    $('paylasGonder').hidden = !(navigator.share && matchMedia('(pointer: coarse)').matches);
    draw(text);
    box.showModal();
  });
  $('paylasAdres').addEventListener('focus', () => $('paylasAdres').select());
  $('paylasAdres').addEventListener('blur', () => { $('paylasAdres').scrollLeft = 0; }); // uzun adres sona kayıp boş görünmesin
  $('paylasKopyala').addEventListener('click', async () => {
    let done = false;
    try { await navigator.clipboard.writeText($('paylasAdres').value); done = true; } catch {
      $('paylasAdres').focus(); try { done = document.execCommand('copy'); } catch {} // güvenli olmayan adreste pano kapalıdır
    }
    $('paylasKopyala').textContent = done ? 'Kopyalandı' : 'Seçili, elle kopyala';
    setTimeout(() => { $('paylasKopyala').textContent = COPY; }, 2000);
  });
  $('paylasGonder').addEventListener('click', () => navigator.share({ title: document.title, url: $('paylasAdres').value }).catch(() => {}));
  const SAVE = 'Resmi kaydet';
  $('resimKaydet').addEventListener('click', async () => {
    const b = $('resimKaydet');
    b.disabled = true; b.textContent = 'Hazırlanıyor…';
    await new Promise(ok => setTimeout(ok, 30)); // yazı görünsün, sonra çizim başlasın
    let done = false;
    try { done = await root.Resim.save(root.Resim.card(address(), stamp)); } catch (e) { console.error(e); }
    b.disabled = false; b.textContent = done ? 'Kaydedildi' : 'Kaydedilemedi';
    setTimeout(() => { b.textContent = SAVE; }, 2200);
  });
  box.addEventListener('click', e => { if (e.target === box) box.close(); }); // dışına tıklayınca kapanır
})(self);
