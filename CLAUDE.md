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
- Yazı, ok ve top boyu bakış uzaklığıyla ölçeklenir (`scene.js`, `frame`, `scaleAt`, `magnify`); atış 3 metre de olsa 500 metre de olsa okunur kalmalı.
- Gerçekçi saha `js/ortam.js` içindedir ve yalnızca `<a-scene ... ortam atis-sahnesi>` yazan sayfada açılır (`ortam` önce gelmeli). Şimdilik yalnızca eğik atışta var; öteki sayfalar eski sade sahneyi kullanır.
- Sahadaki her şey gerçek ölçüdedir. Top demirdir, boyu `physics.js` `ironRadius` ile kütleden hesaplanır; uzaktan görünsün diye büyütülürse kaç kat büyüdüğü ekranda yazar.
- Güneş yandan bakan gözlemcinin arkasındadır; topun gölgesi bu yüzden topla aynı x değerinde kalır. Güneşin yönünü değiştirme.
- Zemin çizgileri ve top gölgesi `ortam.js` içindeki zemin gölgelendiricisinde çizilir; ayrı nesne ekleme.
- Görseller `assets/textures/*.jpg`; sayfa bunları `gorseller.js` içinden okur. JPG değişince `node tools/gorsel-gom.js` çalıştır, kaynağı ve lisansı `KAYNAK.md`'ye yaz.
- A-Frame bileşen tanımında `get` kullanma: değer kayıt anında donar.
- Ortam durağan kalmalı: hareketli arka plan ve gereksiz süs yok (teknik rehber, bölüm 3).
- Sayfaların ortak HTML kısımları (gezinme, sahne) dört dosyada tekrar eder; birini değiştirirsen diğerlerini de değiştir.
- Sahne ölçeği 1 birim = 1 metre. Küçültme; düşüş yavaş görünür.
- Sahnedeki yazıları `labels.js` ile yaz: A-Frame'in kendi yazı tipinde ş, ğ, ı, İ yok.
- VR panelini bilgisayarda görmek için adrese `?panel=1` ekle.
- Değişiklikten sonra `node tests/physics-tests.js` çalıştır ve sayfayı tarayıcıda aç.
- `dist/` elle değiştirilmez: `node tools/tek-dosya.js` ile yeniden üretilir.

Yayın: https://phoenixpin.github.io/zihinsel-yorunge/ (`main` dalına gönderilen her kayıt birkaç dakikada yayına girer). Depo herkese açıktır: kişisel bilgi ve Word rehberi eklenmez.

Henüz yok: öteki üç atışta gerçekçi saha, Mars ve Ay ortamı, düşme yerinden bakış, sesler, tahmin ve geri bildirim ekranları, gerçek gözlükte test.
