/* Çalıştırma: node tools/surum.js   (dosya değiştiren her işten sonra)
   1. js/surumler.js: sonradan yüklenen görsel dosyalarının ekleri ve sürümün adı (Ayarlar'da yazar)
   2. Sayfalar: dosya adreslerine, içeriğinden üretilen bir ek konur (labels.js?v=1a2b3c4d)
   3. sw.js: internetsiz kullanım için saklanacak dosyaların listesi
   Tarayıcılar dosyaları bir süre saklar; ek olmazsa güncellemeden sonra eski ve yeni dosyalar karışıp
   sayfayı bozabilir. İçeriği değişmeyen dosyanın eki de değişmez, yeniden indirilmez. */
const fs = require('node:fs'), path = require('node:path'), { createHash } = require('node:crypto');
const root = path.join(__dirname, '..');
const list = (dir, ext) => fs.readdirSync(path.join(root, dir), { recursive: true }).map(f => `${dir}/${f.split(path.sep).join('/')}`).filter(f => f.endsWith(ext)).sort();

function build() {
  const out = new Map(); // yeni içerikler; sonraki adım öncekinin sonucunu okur
  const read = f => out.has(f) ? Buffer.from(out.get(f)) : fs.readFileSync(path.join(root, f));
  const hash = f => createHash('sha256').update(read(f)).digest('hex').slice(0, 8);
  // VR modelleri yalnızca gözlükte yüklenir ama internetsiz kullanım için onlar da saklanır.
  const packs = [...list('assets/textures', '.js'), ...list('assets/vr', '.js')], pages = ['index.html', ...list('simulations', '.html')];

  const eks = `/* node tools/surum.js yazar: sonradan yüklenen görsel dosyalarının ekleri (ortam.js, fetch) ve sürümün adı (Ayarlar) */\nself.Surumler = ${JSON.stringify(Object.fromEntries(packs.map(f => [f.replace(/^assets\/(textures\/)?/, '').slice(0, -3), hash(f)])), null, 1)};\n`;
  /* Sürümün adı: tarih ve bütün dosyaların içeriğinden çıkan kısa kod. Hangi sürümle ölçüm yapıldığı kayda geçebilsin diye
     sayfada yazar. İçerik değişmedikçe ne kod ne de tarih değişir. */
  const all = createHash('sha256'), old = /tarih: '([^']+)', kod: '(\w+)'/.exec(fs.existsSync(path.join(root, 'js/surumler.js')) ? fs.readFileSync(path.join(root, 'js/surumler.js'), 'utf8') : '') || [];
  for (const f of [...pages, 'css/style.css', ...list('js', '.js').filter(f => f !== 'js/surumler.js'), ...list('vendor', '.js'), ...packs]) all.update(f + read(f).toString('latin1').replace(/\?v=\w+/g, ''));
  const kod = all.digest('hex').slice(0, 6), tarih = old[2] === kod ? old[1] : new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
  out.set('js/surumler.js', `${eks}self.Surum = { tarih: '${tarih}', kod: '${kod}' };\n`);
  for (const page of pages) out.set(page, read(page).toString('utf8').replace(/((?:src|href)=")([^"?:]+\.(?:js|css|pdf))(?:\?v=\w+)?"/g,
    (_, head, rel) => `${head}${rel}?v=${hash(path.posix.join(path.posix.dirname(page), rel))}"`));
  // Önce sayfalar ve kod, sonra büyük görseller: yarıda kesilse de en gerekli olan inmiş olur.
  const files = [...pages, 'css/style.css', ...[...new Set([...list('js', '.js'), 'js/surumler.js'])].sort(), ...list('vendor', '.js'), 'assets/textures/gok.jpg', ...packs, ...list('belgeler', '.pdf')];
  const lines = files.map(f => `  ${JSON.stringify([f, hash(f), read(f).length])}`).join(',\n');
  out.set('sw.js', read('sw.js').toString('utf8').replace(/const DOSYALAR = \[[\s\S]*?\];\n/, () => `const DOSYALAR = [\n${lines}\n];\n`));
  return out;
}
// Güncel olmayan dosyalar
const stale = () => [...build()].filter(([f, text]) => !fs.existsSync(path.join(root, f)) || fs.readFileSync(path.join(root, f), 'utf8') !== text).map(([f]) => f);
module.exports = { build, stale };
if (require.main === module) {
  const old = stale(), next = build();
  for (const f of old) { fs.writeFileSync(path.join(root, f), next.get(f)); console.log('güncellendi:', f); }
}
