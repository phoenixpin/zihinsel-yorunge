# Zihinsel Yörünge

Atışlar konusu için 3 boyutlu, gerçekçi fizik deneyleri: **serbest düşme, düşey atış, yatay atış, eğik atış** ve dördünü yan yana karşılaştıran **dört atış bir arada** sahnesi. Her atış Dünya'da, Mars'ta ve Ay'da denenebilir.

## Açma

Yayındaki adres: https://phoenixpin.github.io/zihinsel-yorunge/

Bilgisayarında açmak için `index.html` dosyasına çift tıkla. Kurulum ve internet gerekmez; A-Frame 1.8.0 ve karekod kitaplığı `vendor/` içindedir. Yayındaki site de bir kez açıldıktan sonra internetsiz çalışır (14 MB arkada iner); hazır olup olmadığı Ayarlar menüsünün altında yazar.

## Kullanma

| Tuş | İşi |
|---|---|
| Boşluk | Başlatır, durdurur |
| R | Sıfırlar |
| 1, 2, 3, 4 | Bakış yeri: fırlatma yeri, yandan, düşme yeri, topla birlikte |
| Sarı halkalar | Okun ucundaki halka çekilince hız (eğik atışta açı da), direkteki halka çekilince yükseklik değişir |
| W A S D, oklar veya yere tıklamak | Sahada yürür, Shift ile koşar |
| , ve . | Durmuşken bir adım geri, ileri |
| P | Bütün arayüzü gizler, gösterir (sağ üstteki göz simgesi); Esc de geri getirir |
| G | Canlı grafikleri açar, kapatır |
| H | Yardımı açar |
| Fare | Sürükleyince çevreye bakılır, tekerlek yaklaştırır, çift tık bakışı ilk hâline döndürür |

Hız ve yükseklik sahnede sarı halkalar çekilerek değiştirilebilir. Hız, yükseklik ve kütle panelde de üç yolla değişir: kutuya yazarak ("12,5", "40.000" veya "40 km"), aşağı ve yukarı oklarla (adım sayının büyüklüğüne uyar: 1, 10, 100, 1.000; Shift ile onda biri) veya çizgiyi çekerek. Çizginin başı küçük değerleri tek tek gezer, sonu katlanarak artar. Sınırın dışında yazılan değer en yakın sınıra çekilir ve bu söylenir.
Sağ üstteki göz simgesi (veya P) bütün arayüzü gizler, köşede yalnızca Başlat/Durdur kalır; aynı simge geri getirir.
Yandan bakarken tekerlekle atmosfer sınırına kadar uzaklaşılabilir.

Her panel köşesindeki okla kapanır; yerinde onu geri açan küçük bir sekme kalır. **Seyir modunda** hepsi kapanır, köşede yalnızca Başlat/Durdur kalır; öteki düğmeler onun üstüne gelince açılır. "Grafikler" düğmesi canlı grafikleri sahnenin üstünde gösterir: grafiğin üzerinde sürükleyince top o ana gider, başlığına tıklayınca o grafik kapanıp ötekiler büyür.
Büyük yazı, ses, tam ekran ve görüntü kalitesi sağ üstteki "Ayarlar" menüsündedir. Kalite "Otomatik"teyken bilgisayar yavaş kalırsa görüntü kendiliğinden hafifler; fizik hesabı değişmez. "Büyük yazı" panelleri ve sahnedeki yazıları büyütür; sınıfta yansıtırken veya az gören öğrenci için uygundur.

Atış sürerken bakış topu kendiliğinden izler. Alttaki zaman çubuğuyla istenen ana gidilir; üstündeki **A, B, C, D** harfleri etkinlik kâğıtlarındaki noktalardır, basınca top o noktada durur. "Sahnede göster" altında yatay hız, düşey hız ve ivme okları tek tek açılıp kapanır; istenirse A, B, C'deki oklar yolda kalır. Sonuna kadar izlenen her atış "Denemeler" sekmesine yazılır; bu tablo da "Veri tablosu" da kopyalanıp Excel'e yapıştırılabilir. Bir önceki atışın yolu sahnede soluk çizgiyle kalır.

**Hazır deney paylaşma:** Değerleri ayarla, üstteki "Paylaş"a bas. Karekodu okutan ya da bağlantıyı açan aynı deneyle başlar; "Başlangıç değerlerine dön" de o deneye döner. Bütün bilgi adrestedir, sunucuya bir şey gönderilmez: `egik-atis.html?yer=mars&hiz=20&aci=60&yukseklik=5&bakis=yan`. Öteki adlar: `kutle`, `ikinci=1`, `hiz2`, `aci2`, `kutle2`, `tepe=1` (tepede dur), `oynatma` (0.25, 0.5, 1, 5, 20).

**Resim kaydetme:** Aynı pencerede "Resmi kaydet" sahneyi, ölçümleri, grafikleri ve deneyi açan karekodu tek bir PNG'de toplar; etkinlik kâğıdına, postere veya sunuma konabilir.

**Dört atış bir arada:** Eğik, yatay ve düşey atılan üç top ile bırakılan dördüncü top aynı anda yola çıkar. Yatay atılanla bırakılan hep aynı yüksekliktedir (kesikli çizgiler). Aynı süratle atılan üç top her an, bırakılan topun çevresinde yarıçapı v₀·t olan bir çemberin üstündedir, çünkü dördünün ivmesi aynıdır.

## Simülasyonlar

| Sayfa | Değiştirilen | Karşılaştırılan ikinci top |
|---|---|---|
| `serbest-dusme.html` | yükseklik | farklı kütleli |
| `dusey-atis.html` | ilk hız, başlangıç yüksekliği | farklı ilk hızlı |
| `yatay-atis.html` | ilk hız, yükseklik | aynı anda serbest bırakılan |
| `egik-atis.html` | ilk hız, açı (5–90°), başlangıç yüksekliği | ilk hızı ve açısı ayrı ayarlanan |
| `dort-atis.html` | ilk hız, eğik atışın açısı, yükseklik | dört top birden: eğik, yatay, düşey atılan ve bırakılan |

Hepsinde kütle, yer (yer çekimi) ve oynatma hızı da değişir. Düşey ve eğik atış, istenirse tepe noktasında kendiliğinden durur.

## Dosyalar

| Dosya | Görev |
|---|---|
| `js/physics.js` | Dört atış türünün ortak bağıntıları |
| `js/simulation.js` | Deneyin durumu, zamanı, deneme kaydı ve A, B, C, D noktaları |
| `js/sayfa.js` | Sayfaların ortak arayüzü |
| `js/controls.js` | Denetimleri, ölçümleri ve grafikleri deneye bağlar |
| `js/paylas.js` | "Paylaş" penceresi: bağlantı ve karekod |
| `js/giris.js` | Giriş sayfası: VR'ı doğrudan açan düğmeler, gözlükte nasıl açılacağını anlatan pencere |
| `js/cevrimdisi.js`, `sw.js` | İnternetsiz kullanım: dosyaları cihazda saklar, durumunu yazar |
| `js/paneller.js` | Panellerin açılıp kapanması, seyir modu, sahne üstündeki grafikler, ayarlar menüsü |
| `js/ortam.js` | Saha: gökyüzü, zemin, güneş ve gölge, çarpma izi |
| `js/yapi.js` | Kule, döşeme, fırlatıcı, mıknatıs, direk ve kırmızı düğmeli kumanda kutusu |
| `js/tas.js` | Mars ve Ay'daki taşlar |
| `js/uzay.js` | Yükseklerden görünüş: uydu görüntüsü, kavisli ufuk, kararan gökyüzü |
| `js/bulut.js` | Hacimli bulutlar: içinden geçilir, üstünden bakılır, yere gölge düşürür |
| `js/scene.js` | Toplar, oklar, yazılar ve bakış yerleri |
| `js/cizgi.js` | Kalınlığı ekrana göre sabit kalan çizgiler ve iz noktaları |
| `js/anlar.js` | Yoldaki A, B, C, D noktaları ve okları, aynı anı birleştiren çizgiler, dört atışın çemberi |
| `js/trajectory.js` | Dört atışın yol çizgisi ve iz noktaları, tepe ve menzil işaretleri, önceki atış |
| `js/vectors.js` | Hız ve ivme okları |
| `js/labels.js` | Sahnedeki yazılar |
| `js/ses.js` | Atış ve yere değme sesleri |
| `js/charts.js` | Grafikler ve veri tablosu |
| `js/tutma.js` | Sahnede tutulup çekilen sarı halkalar: hız, açı, yükseklik |
| `js/kalite.js` | Yavaş bilgisayarda görüntüyü kendiliğinden hafifletir |
| `js/kumanda.js` | VR'da kumandalar ve çıplak el: tutma, seçme, yer değiştirme |
| `js/eller.js` | VR'daki eldivenli eller ve kumandalar |
| `js/vr-panel.js` | VR'daki kontrol paneli |
| `js/cizelge.js` | VR paneli ile kaydedilen resmin ortak grafikleri ve çizelgesi |
| `js/resim.js` | Deneyi resim olarak kaydeder: sahne, ölçümler, grafikler, karekod |
| `js/oturum.js` | Gözlükte geçen süre: ders kaydı için, yalnızca o cihazda ve o gün |
| `belgeler/` | Ders belgeleri (PDF): dört haftalık ders planı, öğrenci etkinlikleri, öğretmen yönergeleri |
| `tests/physics-tests.js` | Doğruluk testleri: `node tests/physics-tests.js` |
| `tools/tek-dosya.js` | Her sayfayı tek HTML dosyasında birleştirir (`dist/`): `node tools/tek-dosya.js` |
| `tools/surum.js` | Her değişiklikten sonra çalıştırılır; tarayıcıların eski dosyaları kullanmasını önler, internetsiz kullanım listesini yazar: `node tools/surum.js` |
| `tools/gorsel-gom.js` | Görselleri sayfanın okuyacağı dosyalara gömer: `node tools/gorsel-gom.js` |
| `tools/doku.js` | Tahta, metal, boya, beton ve taş dokularını sitenin kullandığı biçime getirir |
| `tools/eldiven.js`, `tools/vr-gom.js` | Eldiven dokularını üretir; el ve kumanda modellerini tek dosyada toplar |
| `tools/uydu.js` | Uydu katmanlarını indirip atış yerine göre haritaya çevirir |
| `tools/bulut-harita.js` | Bulutların yerini gösteren haritayı NASA uydu görüntüsünden çıkarır |
| `tools/gezegen-gok.js` | Ay ve Mars ufkunu üretir |

## Fizik

x = v₀ cos(θ) t, y = h + v₀ sin(θ) t − ½gt², vₓ = v₀ cos(θ), vᵧ = v₀ sin(θ) − gt. Serbest düşmede v₀ = 0, düşey atışta θ = 90°, yatay atışta θ = 0°. Yukarı yön pozitiftir, hava direnci yoktur. Yükseklik topun alt noktasından ölçülür.
Yükseklik 100 km'ye kadar seçilebilir: Dünya'da atmosferin kabul edilen sınırı (Kármán çizgisi). Karşılaştırma için Mars ve Ay'da da aynıdır. Hız sınırı, yerden dik atılan topu tam bu yüksekliğe çıkaran hızdır (Dünya'da 1.400 m/s). g her yükseklikte sabit alınır ve sürtünme yoktur; gerçekte 100 km'de g yaklaşık %3 daha küçüktür, bu da panelde yazar. Hesap düz yer içindir; küre biçimli Dünya yalnızca görüntüdedir.
100 metreye kadar topu kule, 53,7 km'ye kadar iki helyum balonu taşır (balonla çıkılan rekor yükseklik, JAXA 2013); üstündeki döşeme hayalidir ve öyle yazılır.
Sahnede 1 birim 1 metredir ve "Gerçek hız" seçiliyken hareket gerçek süresinde olur.

Toplar demirdir (1 kg'lık topun çapı 6 cm). Yakından gerçek boyundadır; uzaktan görünsün diye büyütüldüğünde kaç kat olduğu ekranda yazar.
Düşey atışta iniş izi, çıkış izinin üstüne binmesin diye biraz yana çizilir.
Ses havadaki hızıyla yayılır: 40 metre uzağa düşen topun sesi yaklaşık 0,12 saniye geç duyulur. Ay'da hava olmadığı için ses yoktur, toz da bulut olmadan geri düşer.

Testler, formülleri yalnızca ivmeden yola çıkan bağımsız bir sayısal çözümle ve teknik rehberdeki değerlerle karşılaştırır.

## VR

Yayındaki adres Meta Quest'in tarayıcısında açılınca giriş sayfasındaki sarı "VR'da başla" düğmesi doğrudan sahaya götürür; her deneyin altındaki "VR'da aç" o deneyle başlatır. Deney sayfalarında da üstte "VR'da aç" vardır. Gözlük olmayan cihazda sarı düğme, sitenin gözlükte nasıl açılacağını anlatır. Bütün atışlar gözlükten çıkmadan paneldeki düğmelerle değiştirilir.

| Kumanda | Çıplak el | İşi |
|---|---|---|
| Tetik | Baş ve işaret parmağını birleştirme | Düğmeye basar, sarı halkayı tutup çeker, yere tutunca oraya gider |
| A veya X | Paneldeki "Başlat" | Başlatır, durdurur |
| B veya Y | Paneldeki "Paneli kapat", sonra "Paneli aç" | Paneli kapatır, açar |
| Çubuk yana | Kendi dönmek | 30° döndürür |
| Çubuk ileri | | Gösterilen yere götürür |
| Yan tuş, veya alttaki çubukta tetik | Alttaki çubuğu veya kenarını tutma | Paneli taşır; bırakılan yerde kalır |
| Kumandanın ucu | Parmak | Kırmızı düğmeye ve panele dokunarak basar |

Panelde kutucuğu olan ölçüme basınca oku sahnede gizlenir, yeniden basınca gelir; harflere basınca top o noktada durur. Gözlük oturarak da takılabilir: göz, ayakta duran birinin boyuna yükseltilir. Gözlük başka öğrenciye geçerken "Yeni öğrenci"ye iki kez basılır: deney başa döner, süre yeniden sayılır.

**Ders kaydı için:** Ayarlar menüsünün altında sürüm ve o gün gözlükte geçen süreler yazar. Süreler yalnızca o cihazda durur, ad içermez, bir yere gönderilmez.

Yer değişiklikleri baş döndürmemesi için kayarak değil, kısa bir pusun ardında olur. VR kısmı Meta Quest 3'te (30 ve 31 Aralık 2026) ve bilgisayarda taklit aracıyla (IWER) denendi. Giriş sayfasından doğrudan geçiş henüz yalnızca taklitle denendi.

## Görseller

Kaynaklar ve lisanslar: `assets/textures/KAYNAK.md`.
