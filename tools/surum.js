/* Çalıştırma: node tools/surum.js
   Sayfalardaki dosya adreslerine, dosyanın içeriğinden üretilen bir ek koyar (labels.js?v=1a2b3c4d).
   Tarayıcılar dosyaları bir süre saklar; ek olmazsa güncellemeden sonra eski ve yeni dosyalar karışıp
   sayfayı bozabilir. İçeriği değişmeyen dosyanın eki de değişmez, yeniden indirilmez. */
const fs = require('node:fs'), path = require('node:path'), { createHash } = require('node:crypto');
const root = path.join(__dirname, '..');
const pages = ['index.html', ...fs.readdirSync(path.join(root, 'simulations')).filter(f => f.endsWith('.html')).map(f => 'simulations/' + f)];
function stamp(page) {
  const file = path.join(root, page), before = fs.readFileSync(file, 'utf8');
  const after = before.replace(/((?:src|href)=")([^"?:]+\.(?:js|css))(?:\?v=\w+)?"/g, (_, head, rel) => {
    const hash = createHash('sha256').update(fs.readFileSync(path.join(path.dirname(file), rel))).digest('hex').slice(0, 8);
    return `${head}${rel}?v=${hash}"`;
  });
  return { file, before, after };
}
// Ekleri güncel olmayan sayfalar
const stale = () => pages.filter(p => { const s = stamp(p); return s.before !== s.after; });
module.exports = { stale };
if (require.main === module) for (const p of pages) { const s = stamp(p); if (s.before !== s.after) { fs.writeFileSync(s.file, s.after); console.log('güncellendi:', p); } }
