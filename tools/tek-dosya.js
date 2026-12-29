/* Çalıştırma: node tools/tek-dosya.js
   Her sayfayı bütün stil ve kodlarıyla tek bir HTML dosyasında birleştirir (dist/). */
const fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..'), dir = path.join(root, 'simulations');
const read = p => fs.readFileSync(path.join(dir, p), 'utf8');
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
for (const page of fs.readdirSync(dir).filter(f => f.endsWith('.html'))) {
  const html = read(page)
    .replace(/<link rel="stylesheet" href="([^"?]+)[^"]*">/g, (_, p) => `<style>\n${read(p)}</style>`)
    .replace(/<script (?:async fetchpriority="low" )?src="([^"?]+)[^"]*"><\/script>/g, (_, p) => `<script>\n${read(p).replace(/<\/script/gi, '<\\/script').replace(/\/\/# sourceMappingURL=.*$/m, '')}\n</script>`);
  // Uydu katmanları normalde gerekince yüklenir; tek dosyada baştan içinde olmalı.
  const uydu = ['dunya', 'bulut', 'mars', 'ay'].map(n => `<script>\n${read(`../assets/textures/uydu/uydu-${n}.js`)}</script>\n`).join('');
  fs.writeFileSync(path.join(root, 'dist', page), html.replace('</body>', () => uydu + '</body>'));
}
