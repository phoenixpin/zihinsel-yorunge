# Zihinsel Yörünge

Atışlar konusu için 3 boyutlu, VR'a hazır fizik simülasyonları: **serbest düşme, düşey atış, yatay atış, eğik atış**.

## Açma

`simulations/` klasöründeki sayfalardan birine çift tıkla; diğerlerine sol üstteki bağlantılardan geçilir. Kurulum ve internet gerekmez; A-Frame 1.8.0 `vendor/` içindedir.

Klavye: Boşluk başlatır veya durdurur, R sıfırlar. Fareyle sürükleyince görüş açısı değişir, tekerlek yaklaştırır.

## Simülasyonlar

| Sayfa | Değiştirilen | Karşılaştırılan ikinci cisim |
|---|---|---|
| `serbest-dusme.html` | yükseklik | farklı kütleli |
| `dusey-atis.html` | ilk hız, başlangıç yüksekliği | farklı ilk hızlı |
| `yatay-atis.html` | ilk hız, yükseklik | aynı yükseklikten serbest bırakılan |
| `egik-atis.html` | ilk hız, açı (5–90°), başlangıç yüksekliği | farklı açılı |

Hepsinde kütle, yer çekimi ve oynatma hızı da değişir. Düşey ve eğik atış, istenirse tepe noktasında kendiliğinden durur.

## Dosyalar

| Dosya | Görev |
|---|---|
| `js/physics.js` | Dört atış türünün ortak bağıntıları |
| `js/simulation.js` | Deneyin durumu ve zamanı (başlat, durdur, sıfırla, ağır çekim) |
| `js/scene.js` | 3B sahne: toplar, cetvel, iz, kamera |
| `js/trajectory.js` | İz noktaları, yörünge çizgisi, tepe ve menzil işaretleri |
| `js/vectors.js` | Hız ve ivme okları |
| `js/labels.js` | Sahnedeki yazılar |
| `js/charts.js` | Grafikler ve veri tablosu |
| `js/controls.js` | Bilgisayardaki kontrol paneli |
| `js/vr-panel.js` | VR'daki 3B kontrol paneli |
| `tests/physics-tests.js` | Doğruluk testleri: `node tests/physics-tests.js` |
| `tools/tek-dosya.js` | Her sayfayı tek HTML dosyasında birleştirir: `node tools/tek-dosya.js` |

## Fizik

x = v₀ cos(θ) t, y = h + v₀ sin(θ) t − ½gt², vₓ = v₀ cos(θ), vᵧ = v₀ sin(θ) − gt. Serbest düşmede v₀ = 0, düşey atışta θ = 90°, yatay atışta θ = 0°. Yukarı yön pozitiftir, hava direnci yoktur. Yükseklik topun alt noktasından ölçülür.
Sahnede 1 birim 1 metredir ve "Gerçek" hızda hareket gerçek süresinde olur.
Toplar kolay görünsün diye gerçekte olacağından büyük çizilir; büyüklük kütleyle ve bakış uzaklığıyla artar.
Düşey atışta iniş izi, çıkış izinin üstüne binmesin diye biraz yana çizilir. Yatay atışta bırakılan cisim, görünsün diye atılanın soluna konur.

Testler, formülleri yalnızca ivmeden yola çıkan bağımsız bir sayısal çözümle ve teknik rehberdeki değerlerle karşılaştırır.

## Quest'te deneme

WebXR, HTTPS adresi ister. Depo GitHub Pages ile yayımlanıp adres Quest tarayıcısında açılınca "VR'da aç" düğmesi görünür.
Kontrolcünün ışını paneldeki düğmeye tutulur, tetik çekilir.
VR modu yalnızca bilgisayarda taklit edilen bir gözlükle denendi, gerçek gözlükte henüz denenmedi.
