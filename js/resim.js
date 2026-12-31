/* resim.js: deneyi resim olarak kaydeder. Sahnenin o anki görüntüsü, ölçümler, grafikler ve aynı deneyi açan karekod tek
   bir PNG'dedir; etkinlik kâğıdına, postere veya sunuma konur. Bu cihazda çizilir, hiçbir yere gönderilmez. */
(function (root) {
  const sim = root.deney, $ = id => document.getElementById(id), scene = $('sahne');
  const M = 40, HEAD = 122, TALL = 900, SIDE = 560, FOOT = 92, QR = 208; // boşluk, başlık, sahnenin boyu, sağ sütun, alt yazı, karekod (piksel)
  const PLACE = { dunya: 'Dünya', mars: 'Mars', ay: 'Ay' };

  /* Sahnenin panellerin arasında kalan bölümü. Bir kare için çözünürlük artırılır, resim ekrandakinden keskin çıkar;
     zayıf ekran kartı zorlanmasın diye 5 milyon pikselde durur. İkisi de aynı işte çizilir, ekranda bir şey görünmez. */
  function shot() {
    const v = scene.components['atis-sahnesi'], { renderer, canvas } = scene, f = v.free(), i = v.inset, old = renderer.getPixelRatio();
    const k = Math.max(old, Math.min(1.25 * TALL / f.h, 4096 / f.W, Math.sqrt(5e6 / (f.W * f.H)))), out = document.createElement('canvas');
    out.width = Math.round(f.w * k); out.height = Math.round(f.h * k);
    renderer.setPixelRatio(k); scene.render();
    out.getContext('2d').drawImage(canvas, i.left * k, i.top * k, out.width, out.height, 0, 0, out.width, out.height);
    renderer.setPixelRatio(old); scene.render();
    scene.components.kalite.calm(); // bu iki yavaş kare "bilgisayar yavaş" sayılmasın
    return out;
  }

  // Deneyin değerleri, okunduğu gibi: v₀ = 20 m/s, θ = 45°, h = 0 m, m = 1 kg
  function values(i) {
    const { kisa } = root.Yazi, b = sim.launch(i), { tur } = sim.params;
    return [tur !== 'serbest' && `v₀ = ${kisa(b.v0)} m/s`, (tur === 'egik' || sim.four) && `θ = ${b.angle}°`, `h = ${kisa(b.h)} m`, `m = ${kisa(b.m)} kg`].filter(Boolean).join(',  ');
  }
  function wrap(c, s, x, y, w, line, count) { // en çok count satır; yazdığı satır sayısını verir
    let row = '', n = 0;
    for (const word of s.split(' ')) {
      if (row && c.measureText(row + ' ' + word).width > w) { c.fillText(row, x, y + n * line); row = word; if (++n === count) return n; } else row = row ? row + ' ' + word : word;
    }
    c.fillText(row, x, y + n * line);
    return n + 1;
  }

  // address: karekodun açacağı bağlantı; qr: karekodu tuvale çizen işlev (paylas.js)
  function card(address, qr) {
    const { text, box, cells, charts, chart, table, RENK, TOP } = root.Cizelge, { sayi } = root.Yazi, p = sim.params, { four, planar } = sim, two = p.compare && !four;
    const pic = shot(), sw = Math.round(TALL * pic.width / pic.height), W = M + sw + M + SIDE + M, H = M + HEAD + TALL + FOOT + M;
    const out = document.createElement('canvas'), c = out.getContext('2d'); out.width = W; out.height = H;
    c.fillStyle = RENK.zemin; c.fillRect(0, 0, W, H);

    // Başlık: atışın adı ve değerleri
    text(c, document.querySelector('h1').textContent, M, M + 22, 50, RENK.ink, 'left', 700);
    const where = `${PLACE[p.gravity]},  g = ${sayi(sim.g, 2)} m/s²`;
    if (two) [0, 1].forEach(i => { const y = M + 68 + i * 32; c.fillStyle = TOP[i]; c.beginPath(); c.arc(M + 9, y, 9, 0, 7); c.fill(); text(c, values(i) + (i ? '' : `,  ${where}`), M + 30, y + 1, 26, RENK.soft, 'left', 500, W - 2 * M - 30); });
    else text(c, `${values(0)},  ${where}`, M, M + 80, 28, RENK.soft, 'left', 500, W - 2 * M);

    // Sahne
    const top = M + HEAD;
    c.save(); c.beginPath(); c.roundRect(M, top, sw, TALL, 14); c.clip(); c.imageSmoothingQuality = 'high'; c.drawImage(pic, M, top, sw, TALL); c.restore();
    c.font = `500 24px ${root.Yazi.FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = RENK.ink;
    const result = $('sonuc').textContent, used = result ? wrap(c, result, M, top + TALL + 30, sw, 31, 2) : 0;
    text(c, `${scene.components['atis-sahnesi'].scaleNote()}. Hava direnci hesaba katılmaz.`, M, top + TALL + 30 + used * 31, 20, RENK.soft, 'left', 500, sw);

    // Ölçümler ve sayfada seçili olan üç grafik
    const x = M + sw + M, axis = (document.querySelector('input[name=eksen]:checked') || { value: 'y' }).value;
    let y = top - 6;
    if (four) { table(c, sim, x, y, SIDE); y += 256; }
    else { const list = cells(sim); list.forEach(([name, v, , ink], n) => { const cx = x + (n % 2) * (SIDE / 2), cy = y + (n >> 1) * 62; text(c, name, cx, cy + 16, 22, RENK.soft); text(c, v, cx, cy + 43, 33, ink || RENK.ink, 'left', 700, SIDE / 2 - 14); }); y += (list.length >> 1) * 62 + 12; }
    const end = H - M - QR - 26, h = Math.floor((end - y - 26) / 3) - 50;
    charts(sim, axis).forEach((q, i) => { chart(c, sim, q, { x, y, w: SIDE, h, times: i === 2 }); y += h + 50; });

    // Karekod
    box(c, x + SIDE - QR, H - M - QR, QR, QR, '#ffffff', 8);
    qr(c, address, x + SIDE - QR, H - M - QR, QR);
    text(c, 'Zihinsel Yörünge', x, H - M - QR + 26, 32, RENK.ink, 'left', 700);
    c.font = `500 24px ${root.Yazi.FONT}`; c.textAlign = 'left'; c.fillStyle = RENK.soft;
    wrap(c, 'Karekodu okut: aynı deney telefonunda açılır, değerleri değiştirip yeniden atabilirsin.', x, H - M - QR + 72, SIDE - QR - 28, 31, 5);
    return out;
  }

  const two = n => String(n).padStart(2, '0');
  function name() { const d = new Date(); return `${root.Sayfalar[sim.params.tur].replace('.html', '')} ${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}.${two(d.getMinutes())}.${two(d.getSeconds())}.png`; }
  // Telefonda paylaşma penceresi açılır (galeriye kaydetme oradadır), bilgisayarda dosya iner.
  async function save(canvas) {
    const blob = await new Promise(ok => canvas.toBlob(ok, 'image/png'));
    if (!blob) return false;
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare) {
      const file = new File([blob], name(), { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return true; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name();
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 20000);
    return true;
  }

  root.Resim = { card, save };
})(self);
