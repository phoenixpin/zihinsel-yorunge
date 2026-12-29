/* Çalıştırma: node tools/gorsel-gom.js
   assets/textures içindeki JPG dosyalarını gorseller.js içine gömer. Sayfa çift tıklanarak
   (file://) açıldığında tarayıcı ayrı görsel dosyalarının 3B sahnede kullanılmasına izin vermez. */
const fs = require('node:fs'), path = require('node:path');
const dir = path.join(__dirname, '..', 'assets', 'textures');
const lines = fs.readdirSync(dir).filter(f => f.endsWith('.jpg')).sort().map(f =>
  `  ${path.basename(f, '.jpg')}: 'data:image/jpeg;base64,${fs.readFileSync(path.join(dir, f)).toString('base64')}'`);
fs.writeFileSync(path.join(dir, 'gorseller.js'),
  `/* tools/gorsel-gom.js ile üretildi; elle değiştirme. Kaynaklar: KAYNAK.md */\nself.Gorseller = {\n${lines.join(',\n')}\n};\n`);
