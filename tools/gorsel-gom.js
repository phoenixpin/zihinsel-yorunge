/* Çalıştırma: node tools/gorsel-gom.js
   assets/textures içindeki JPG dosyalarını .js dosyalarına gömer. Sayfa çift tıklanarak (file://)
   açıldığında tarayıcı ayrı görsel dosyalarının 3B sahnede kullanılmasına izin vermez. */
const fs = require('node:fs'), path = require('node:path');
const dir = path.join(__dirname, '..', 'assets', 'textures');
const PAKET = {
  'gorseller.js': ['gok', 'cim'],                                        // her sayfada, önce
  'gezegenler.js': ['ay', 'ay_gok', 'dunya', 'mars', 'mars_gok'],        // arkadan yüklenir
  'genis/gok-genis.js': ['genis/gok_genis']                              // yalnızca geniş ekranda
};
for (const [file, names] of Object.entries(PAKET)) {
  const lines = names.map(n => `  ${path.basename(n)}: 'data:image/jpeg;base64,${fs.readFileSync(path.join(dir, n + '.jpg')).toString('base64')}'`);
  fs.writeFileSync(path.join(dir, file), '/* tools/gorsel-gom.js ile üretildi; elle değiştirme. Kaynaklar: KAYNAK.md */\n' +
    `self.Gorseller = Object.assign(self.Gorseller || {}, {\n${lines.join(',\n')}\n});\ndocument.dispatchEvent(new Event('gorseller'));\n`);
}
