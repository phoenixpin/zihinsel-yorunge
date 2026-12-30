/* Çalıştırma: node tools/gorsel-gom.js
   assets/textures içindeki JPG dosyalarını .js dosyalarına gömer. Sayfa çift tıklanarak (file://)
   açıldığında tarayıcı ayrı görsel dosyalarının 3B sahnede kullanılmasına izin vermez. */
const fs = require('node:fs'), path = require('node:path');
const dir = path.join(__dirname, '..', 'assets', 'textures');
const PAKET = {
  'gorseller.js': ['gok', 'cim'],                                        // her sayfada, önce
  'yapi.js': ['tahta', 'tahta_n', 'metal', 'boya', 'beton'],             // yapıların yüzeyleri (tools/doku.js)
  'gezegenler.js': ['ay', 'ay_gok', 'dunya', 'mars', 'mars_gok', 'kaya', 'kaya_n'], // arkadan yüklenir
  'genis/gok-genis.js': ['genis/gok_genis'],                             // yalnızca geniş ekranda
  'uydu/uydu-dunya.js': [0, 1, 2, 3, 4].map(i => 'uydu/dunya' + i),      // yükseğe çıkılınca
  'uydu/uydu-bulut.js': ['uydu/bulut0', 'uydu/bulut1'],
  'uydu/uydu-mars.js': [0, 1, 2].map(i => 'uydu/mars' + i),
  'uydu/uydu-ay.js': [0, 1, 2].map(i => 'uydu/ay' + i)
};
for (const [file, names] of Object.entries(PAKET)) {
  const lines = names.map(n => `  ${path.basename(n)}: 'data:image/jpeg;base64,${fs.readFileSync(path.join(dir, n + '.jpg')).toString('base64')}'`);
  if (names.includes('kaya')) lines.push(`  kaya_bicim: 'data:application/octet-stream;base64,${fs.readFileSync(path.join(dir, 'kaya.bin')).toString('base64')}'`);
  fs.writeFileSync(path.join(dir, file), '/* tools/gorsel-gom.js ile üretildi; elle değiştirme. Kaynaklar: KAYNAK.md */\n' +
    `self.Gorseller = Object.assign(self.Gorseller || {}, {\n${lines.join(',\n')}\n});\ndocument.dispatchEvent(new Event('gorseller'));\n`);
}
