# Zihinsel Yörünge: çalışma notları

TÜBİTAK 2204-A projesi. Atışlar konusunda dört simülasyon var: serbest düşme, düşey atış, yatay atış, eğik atış. Hepsinin ilk prototipi hazır.
Kullanıcıyla Türkçe konuş. Arayüz ve kod yorumları da Türkçe.

## Hedef

Öğrencinin gerçekten oradaymış gibi hissettiği, gerçekçi bir deney ortamı.

- Öğrenci değerleri değiştirip farklı durumları deneyebilmeli.
- Aynı sayfa bilgisayarda, telefonda ve VR gözlükte açılmalı.

## Kurallar

- Önce bilgisayar tarayıcısı hedeflenir; her sayfa Meta Quest'te WebXR ile de çalışmalıdır.
- Derleme adımı yok: düz `<script>` dosyaları, A-Frame 1.8.0 (`vendor/`). Sayfalar çift tıklayınca (`file://`) açılmalı, bu yüzden ES modülü ve `fetch` kullanma.
- Hesaplar `js/physics.js` içinde kalır; sahne ve arayüz formül içermez. `physics.js` dört atış türünü de kapsar.
- Dört sayfa aynı kodu kullanır; sayfa yalnızca `new Deney({ tur: 'serbest' | 'dusey' | 'yatay' | 'egik' })` ile ayrılır. Başlangıç değerleri `simulation.js` içindeki `TURLER` tablosundadır.
- İkinci cisim serbest düşmede farklı kütleli, düşey atışta farklı hızlı, yatay atışta serbest bırakılan, eğik atışta farklı açılıdır (`Deney.launch(1)`). Sahne ve grafikler `at(t, i)`, `duration(i)`, `top(i)`, `range(i)` ile okur.
- `controls.js` sayfada bulunmayan denetimi atlar. Bir sayfaya denetim eklemek için HTML'e uygun `id` ile eklemek yeter.
- Yazı, ok ve top boyu bakış uzaklığıyla ölçeklenir (`scene.js`, `frame`); atış 3 metre de olsa 500 metre de olsa okunur kalmalı.
- Sayfaların ortak HTML kısımları (gezinme, sahne) dört dosyada tekrar eder; birini değiştirirsen diğerlerini de değiştir.
- Sahne ölçeği 1 birim = 1 metre. Küçültme; düşüş yavaş görünür.
- Sahnedeki yazıları `labels.js` ile yaz: A-Frame'in kendi yazı tipinde ş, ğ, ı, İ yok.
- VR panelini bilgisayarda görmek için adrese `?panel=1` ekle.
- Değişiklikten sonra `node tests/physics-tests.js` çalıştır ve sayfayı tarayıcıda aç.
- `dist/` elle değiştirilmez: `node tools/tek-dosya.js` ile yeniden üretilir.

Henüz yok: tahmin ve geri bildirim ekranları, ana menü, GitHub Pages yayını, gerçek gözlükte test.
