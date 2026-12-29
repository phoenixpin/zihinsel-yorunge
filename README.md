# Zihinsel Yörünge

Atışlar konusu için 3 boyutlu, VR'a hazır fizik simülasyonları: **serbest düşme, düşey atış, yatay atış, eğik atış**.

## Açma

Yayındaki adres: https://phoenixpin.github.io/zihinsel-yorunge/

Bilgisayarında açmak için `index.html` dosyasına veya `simulations/` klasöründeki sayfalardan birine çift tıkla; diğerlerine sol üstteki bağlantılardan geçilir. Kurulum ve internet gerekmez; A-Frame 1.8.0 `vendor/` içindedir.

Klavye: Boşluk başlatır veya durdurur, R sıfırlar. Fareyle sürükleyince görüş açısı değişir, tekerlek yaklaştırır. Telefonda parmakla çevrilir, iki parmakla yaklaştırılır.

## Simülasyonlar

| Sayfa | Değiştirilen | Karşılaştırılan ikinci cisim |
|---|---|---|
| `serbest-dusme.html` | yükseklik | farklı kütleli |
| `dusey-atis.html` | ilk hız, başlangıç yüksekliği | farklı ilk hızlı |
| `yatay-atis.html` | ilk hız, yükseklik | aynı yükseklikten serbest bırakılan |
| `egik-atis.html` | ilk hız, açı (5–90°), başlangıç yüksekliği | farklı açılı |

Hepsinde kütle, yer çekimi ve oynatma hızı da değişir. Düşey ve eğik atış, istenirse tepe noktasında kendiliğinden durur.
Eğik atışta gerçekçi açık hava sahası vardır; öğrenci yandan veya fırlatıcının yanından bakabilir.

## Dosyalar

| Dosya | Görev |
|---|---|
| `js/physics.js` | Dört atış türünün ortak bağıntıları |
| `js/simulation.js` | Deneyin durumu ve zamanı (başlat, durdur, sıfırla, ağır çekim) |
| `js/scene.js` | 3B sahne: toplar, cetvel, iz, kamera |
| `js/ortam.js` | Gerçekçi saha: gökyüzü, çim, güneş ve gölge, kule, fırlatıcı |
| `js/trajectory.js` | İz noktaları, yörünge çizgisi, tepe ve menzil işaretleri |
| `js/vectors.js` | Hız ve ivme okları |
| `js/labels.js` | Sahnedeki yazılar |
| `js/charts.js` | Grafikler ve veri tablosu |
| `js/controls.js` | Bilgisayardaki kontrol paneli |
| `js/vr-panel.js` | VR'daki 3B kontrol paneli |
| `tests/physics-tests.js` | Doğruluk testleri: `node tests/physics-tests.js` |
| `tools/gorsel-gom.js` | `assets/textures` içindeki görselleri sayfanın okuyacağı dosyaya gömer: `node tools/gorsel-gom.js` |
| `tools/tek-dosya.js` | Her sayfayı tek HTML dosyasında birleştirir: `node tools/tek-dosya.js` |

## Fizik

x = v₀ cos(θ) t, y = h + v₀ sin(θ) t − ½gt², vₓ = v₀ cos(θ), vᵧ = v₀ sin(θ) − gt. Serbest düşmede v₀ = 0, düşey atışta θ = 90°, yatay atışta θ = 0°. Yukarı yön pozitiftir, hava direnci yoktur. Yükseklik topun alt noktasından ölçülür.
Sahnede 1 birim 1 metredir ve "Gerçek" hızda hareket gerçek süresinde olur.
Toplar uzaktan görünsün diye gerçekte olacağından büyük çizilir. Eğik atışta top demirdir (1 kg'lık topun çapı 6 cm); yakından gerçek boyundadır, büyütüldüğünde kaç kat olduğu ekranda yazar.
Düşey atışta iniş izi, çıkış izinin üstüne binmesin diye biraz yana çizilir. Yatay atışta bırakılan cisim, görünsün diye atılanın soluna konur.

Testler, formülleri yalnızca ivmeden yola çıkan bağımsız bir sayısal çözümle ve teknik rehberdeki değerlerle karşılaştırır.

## Quest'te deneme

WebXR, HTTPS adresi ister. Yayındaki adres Quest tarayıcısında açılınca "VR'da aç" düğmesi görünür.
Kontrolcünün ışını paneldeki düğmeye tutulur, tetik çekilir.
VR modu yalnızca bilgisayarda taklit edilen bir gözlükle denendi, gerçek gözlükte henüz denenmedi.

## Görseller

Gökyüzü Poly Haven'dan (Grzegorz Wronkowski), çim dokusu ambientCG'den alınmıştır; ikisi de CC0 lisanslıdır. Ayrıntı: `assets/textures/KAYNAK.md`.
