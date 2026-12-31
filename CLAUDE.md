# Zihinsel Yörünge: çalışma notları

TÜBİTAK 2204-A projesi. Atışlar konusunda dört simülasyon var: serbest düşme, düşey atış, yatay atış, eğik atış. Beşinci sahne, "Dört atış bir arada" (`dort`), dördünü aynı anda atıp karşılaştırır (ders planı, 4. hafta). Hepsi aynı gerçekçi sahada (Dünya, Mars, Ay) çalışır.
Kullanıcıyla Türkçe konuş. Arayüz ve kod yorumları da Türkçe.

## Hedef

Öğrencinin gerçekten oradaymış gibi hissettiği, gerçekçi bir deney ortamı.

- Öğrenci değerleri değiştirip farklı durumları deneyebilmeli.
- Aynı sayfa bilgisayarda, telefonda ve VR gözlükte açılmalı.

## Kurallar

- Bilgisayar, telefon ve Meta Quest birlikte hedeflenir: yeni bir etkileşim üçünde de çalışmalı. VR değişikliğini önce IWER (`npm i iwer`, proje dışında) ile taklit ederek dene. Akıcılık, tutma hissi ve siyah kareler ancak gerçek gözlükte anlaşılır; taklitte geçeni "gözlükte denendi" diye yazma.
- Derleme adımı yok: düz `<script>` dosyaları, A-Frame 1.8.0 (`vendor/`). Sayfalar çift tıklayınca (`file://`) açılmalı, bu yüzden ES modülü ve `fetch` kullanma.
- Hesaplar `js/physics.js` içinde kalır; sahne ve arayüz formül içermez. `physics.js` dört atış türünü de kapsar.
- Beş sayfa aynı kodu kullanır; sayfa yalnızca `<body data-tur="serbest | dusey | yatay | egik | dort">` ile ayrılır. Bütün arayüz HTML'i `js/sayfa.js` içinde bir kez yazılıdır. Başlangıç değerleri `simulation.js` içindeki `TURLER` tablosundadır.
- İkinci cisim serbest düşmede farklı kütleli, düşey atışta farklı hızlı, yatay atışta serbest bırakılandır; eğik atışta hızı da (`v0b`) açısı da (`angleB`) birinciden ayrı değişkendir (`Deney.launch(1)`). Sahne ve grafikler `at(t, i)`, `duration(i)`, `top(i)`, `range(i)` ile okur.
- `dort`ta dört cisim vardır, sıraları `Deney.DORT`tadır (eğik, yatay, düşey, serbest). Orada `compare` de açıktır: "ikinci top" diye davranmadan önce `sim.four`a bak. Cisimleri `sim.bodies` ile gez, `[0, 1]` yazma. Her topun rengi her yerde aynıdır (`c1`-`c4`); çizgi biçimi de ayrıdır, yalnızca renge güvenme.
- A, B, C, D noktaları `Deney.moments`tan gelir ve öğrenci etkinlik kâğıtlarındaki (`belgeler/`) noktalarla aynıdır; kâğıt değişmeden yerlerini değiştirme. Zaman çubuğu, yol, grafikler, VR paneli ve kaydedilen resim aynı listeyi okur.
- Yoldaki harfler ve orada kalan oklar, aynı anı birleştiren çizgiler ve `dort`un çemberi `js/anlar.js`'tedir. Çember, bırakılan topun çevresinde yarıçapı v₀·t olan çemberdir; atılan üç top her an üstündedir.
- Sahnede gösterilip gizlenenler `scene.js` `SHOW` tablosundadır. Yenisini eklerken sayfadaki kutucuğu (`controls.js`, `shows`) ve VR panelindeki yolunu da ekle.
- Değişken denetimleri `sayfa.js`'de `number` (kutu, oklar, çizgi) ile, açı ise `slider` ile kurulur. Değerler ondalıklı olabilir; ekrana `Yazi.kisa` ile yaz, tam sayı varsayma. Klavye ve ekran okuyucu kutuyu kullanır, çizgi ve ok düğmeleri sekme sırasında değildir.
- Kutuya yazarken harf ve rakam kısayolları çalışmamalı; Boşluk yazılanı uygulayıp deneyi başlatır.
- Paneller, seyir modu ve ayarlar menüsü `js/paneller.js` içindedir. Durum yalnızca `shut` kümesinde (kapatılan paneller) ve `card` değişkeninde tutulur; hepsini birden sağ üstteki göz simgesi (`#gizle`) kapatıp açar. Arayüz fareye göre kendiliğinden gizlenmez (kullanıcının kararı); görünüş `body` sınıflarından (`k-sol`, `seyir`, `kartli`, `dokundu`) gelir. Grafikler tek kopyadır, sağ panel ile kart arasında taşınır; ikinci kopya üretme.
- Panellerin arasında 570 pikselden az yer kalınca (1024 piksellik projeksiyon, büyük yazı) `body.dar` ölçek notunu ve yükseklik yazısını daraltır. Yandan bakışta yüksekteki atış yeri, halkalar bu yazıların altında kalmasın diye aşağı alınır (`scene.js`, `pose`, `room`).
- Yeni bir ayar (erişilebilirlik, ses vb.) üst çubuğa değil Ayarlar menüsüne eklenir.
- `controls.js` sayfada bulunmayan denetimi atlar. Denetim eklemek için `sayfa.js`'e uygun `id` ile eklemek yeter.
- Yazı, ok ve top boyu bakış uzaklığıyla ölçeklenir (`scene.js`, `frame`, `scaleAt`, `magnify`); atış 3 metre de olsa 500 metre de olsa okunur kalmalı.
- Saha `js/ortam.js` içindedir; gezegenlerin bütün renk, ışık ve doku değerleri oradaki `GEZEGEN` tablosundadır. `<a-scene ... ortam atis-sahnesi>` sırası önemlidir, `ortam` önce gelir.
- Atış noktası (x = 0) kulenin döşemesinin dışındadır. Fırlatıcı topun çıktığı yerde kalır; yalnızca top üstüne geri dönecekse (`scene.js`, `returnTime`: düşey ve çok dik atış) dönüşünden hemen önce çekilir. Dönen top hiçbir şeyin içinden geçmez, atış da boş yerden başlamış görünmez. Döşemeyi (`DECK`) x = 0'a yaklaştırma. 100 m üstünde döşemeyi taşıyan iki balonun arası da bunun için açıktır.
- İki cisim aynı yerden atılmaz: yatay ve eğik atışta ikincisi 45 cm arkadaki düzenekten çıkar, düşey harekette yan yana dururlar (`scene.js`, `place`).
- Bakış yerleri (`scene.js`, `gozlem-noktasi`): `yakin`, `yan`, `dusus`, `top`. Kamera, panellerin arasında kalan boş alana ortalanır (`setInset`).
- Hareket eden her şey `sim.t`'den hesaplanır; zaman çubuğu geri sarılınca fırlatıcı, iz ve çukur da geri döner. Yeni hareket eklerken buna uy.
- Yükseklik sınırı `physics.js` `LIMIT` (100 km), hız sınırı `Deney.max(key)`. g sabit, sürtünme yok; bunu değiştirme (kullanıcının kararı). Gerçekten sapmayı `controls.js` `gravityNote` söyler.
- Yükseklerden görünüş `js/uzay.js` içindeki tek gölgelendiricidir. Ufkun altı göz 25-60 m'deyken bütünüyle uydu görüntüsüne geçer, gökyüzü 150-700 m arasında değişir. Yeri yarı saydam bırakma: altından fotoğraf ve boşluk görünür (siyah bant hatası). Yakın zemin (`ortam.js`) bunun üstünde, atış yerinin çevresinde kalır.
- Bulutlar `js/bulut.js` içindedir: yerleri NASA görüntüsünden (`uydu/bulut*.jpg`), biçimleri 3B gürültüden gelir, 1,4-5,4 km arasında hacimli çizilir. Pahalıdır: ekranda hareket varken küçük tabloya çizilir, durulunca büyük tablo şerit şerit tamamlanır; VR'da çevreyi saran tek tablo kullanılır. Doğrudan ekrana çizme, `DUZEY` adım sayılarını ölçmeden artırma. Gölge ve bulut aynı haritayı okur (`ORTU`).
- Yükseklik değişince "Fırlatma yeri" bakışında öğrenci döşemeyle yükselir (`gozlem-noktasi.rise`, `s.lift`): yalnızca dünya aşağı kayar, top ve hesaplar baştan yeni yüksekliktedir. Deney başlayınca sayaç hep gerçek yüksekliği yazar. VR'da ve hareket azaltma açıkken bu yapılmaz.
- Büyük görseller ekran kartına `ortam.js` `gently` ile birer birer aktarılır; hepsi birden aktarılırsa görüntü takılır.
- Kare sırası: `atis-sahnesi.tick` deneyi ilerletir, `gozlem-noktasi.tick` kamerayı koyar, en son `present` okları, halkaları ve yazıları çizer. Çizimi kameradan öne alma: yükseklik değişince göz bir kare eski yerinde sanılır, oklar binlerce kat büyüyüp ekranı kaplar.
- Yüksekliği köşelere, örnek (`InstancedMesh`) veya kemik matrislerine yazma. Ekran kartının sayıları 100 km'de 8 mm'lik adımlarla ilerler; VR'da baş oynadıkça her şey titrer. Kule ve kablo döşemeye göre kurulur, grup `position.y = h` ile konur; eldivenin kemikleri elin kendi uzayındadır (`eller.js`, `DetachedBindMode`).
- Top uzaklaşınca okların düzlemi göze yan duracak biçimde bir bütün olarak çevrilir (`scene.js`, `axes`); açı yayı da aynı eksenlerdedir. Atış anında ve kısa atışlarda (yatay ve eğikte yaklaşık 60 m'ye kadar) yönler gerçektir. Bu olmadan yüksekten atışta oklar noktaya döner, vₓ yukarıyı gösterir. Ok ve yazı eklerken `put` ile `arrow` kullan, dünya eksenlerini varsayma.
- Topun gerçek yeri `b.at`'tir. Döşemenin gizlediği top ve okları göze doğru, döşemenin önüne çekilir (`through`); `ball.position` o çizilen yerdir, hesapta kullanma.
- Ok atıştan önce `setScale`, uçuşta `vScale` ile ölçeklenir; tutma halkası hep okun ucundadır, çekilirken ok halkanın ölçeğini (`held.unit`) kullanır.
- Okların siyah çerçevesi `js/vectors.js`'tedir (kullanıcının isteği: gökte ve çayırda kayboluyorlardı). Ok ile çerçevesi tek gölgelendiricide, tek seferde çizilir; çerçeveyi ayrı nesne yapma, gözlükte çizim sayısı artar. Hız okuyla üst üste gelen bileşen oku `Vektor.thick` ile çerçevenin dışına taşacak kadar kalınlaşır; `EDGE` büyürse onu da büyüt.
- Yakın zemin çevresinden ayrı durmamalı: göz yükselince rengini doğrudan uydu katmanından alır (`uyduGecis`, `isikKat`), orman benekleri iki çizimde ortaktır (`Uzay.ORMAN`). `uzay.js`'te `kazanc`, `orta`, `yumusat` veya ışık değişirse ikisi birlikte değişir; elle ayrı renk verme. Atış şeridi (`serit`) çevresinden yalnızca hafifçe ayrılır.
- `uzay.js`'in katmanı opak listede, katı nesnelerden sonra, derinliği en uzakta (`renderOrder` 1, z = w) ve elle karışımla çizilir. Öne alırsan döşemenin arkasında kalan pikseller de boşuna hesaplanır; `transparent: true` yaparsan balonun üstüne çizilir.
- İki toplu atışta birinci top yere değince ölçümler, kamera ve yükseklik yazısı `Deney.focus` ile ikinciye geçer; panelde hangi topun ölçüldüğü yazar.
- Sahnedeki yazıların çakışmasını `scene.js` `declutter` çözer (önemsiz olan gizlenir, kenardaki içeri çekilir, sayfanın kutusuna veya tutma halkasına değen kenara kayar). Yeni yazı eklersen oradaki sıraya kat. Gözlükte halkanın değdiği yazıyı `dodge` halkanın dışına alır. Yeri başın duruşuna değil gözden topa bakışa göre bulur ve seçtiği yeri korur; her karede en yakın yeri yeniden seçtirme, yazı baş oynadıkça zıplar. Topun çevresine yeni yazı eklersen oradaki listeye de kat.
- İnce çizgiler (yol, önceki atış, kesikli çizgiler, açı yayı, uzak cetvel) `js/cizgi.js` ile çizilir: kalınlıkları pikseldir, yerleri çift duyarlıklı tutulup göze göre aktarılır. İnce boru, kutu veya `THREE.Line` kullanma; uzaklaşınca kopar, yüksekte titrer.
- Yol her karede atıldığı andan `sim.t`'ye kadar yeniden örneklenir (`trajectory.js`, `spread`: uçlarda ve tepede sık, ortada seyrek). Son nokta topun merkezidir.
- Top, okları, yolu ve namlu aynı eksendedir: top, uzaktan büyütülünce de gerçek merkezinde durur (`drawBody`). Büyütmeyi alttan yapma; top fırlatıcıdan ayrı bir yerden çıkar.
- Bileşen okları uçuş boyunca görünür kalır; tepede vₓ, v okunun çevresinden seçilir. Çakıştığı için gizlenen yazı, yeri bir süre (`CALM`) boş kalınca döner.
- Deney düz yerde hesaplanır, görüntü küredir; `follow(..., under)` kürenin değme noktasını bakılan yerin altında tutar.
- Uydu katmanları (`uydu/uydu-*.js`) yalnızca gerekince yüklenir. Sahne yönleri gerçektir: +x doğu, −z kuzey.
- 100 m üstünü `mesafe` ile yaz; 10 km'den sonra kilometreye geçer.
- Telefonda (980 px ve altı) dört bakış yeri eşit sütunlardadır, oynatma hızı tek düğmeyle sırayla değişir (`#hizDar`), zaman çubuğu kendi satırındadır; hiçbir düğme ekran dışında kalmamalı. Sahnedeki yazılar dar ekranda büyütülür (`scene.js`, `layout`, `big`).
- Sahadaki her şey gerçek ölçüdedir. Top demirdir, boyu `physics.js` `ironRadius` ile kütleden hesaplanır; uzaktan görünsün diye büyütülürse kaç kat büyüdüğü ekranda yazar.
- Güneş yandan bakan gözlemcinin arkasındadır; topun gölgesi bu yüzden topla aynı x değerinde kalır. Güneşin yönünü değiştirme.
- Zemin çizgileri, kraterler ve top gölgesi `ortam.js` içindeki zemin gölgelendiricisinde çizilir; ayrı nesne ekleme.
- Kule, döşeme, korkuluk, fırlatıcı, mıknatıs, direk ve kırmızı düğmeli kumanda kutusu `js/yapi.js` içindedir, taşlar `js/tas.js`. Malzemeler gerçek dokuludur (`surface`, `paint`); düz renkli nesne ekleme, sahada sırıtır. Kabartma dokusu (`_n`) renk değildir: `NoColorSpace` verilmezse ışık ters gelir, Ay'da döşeme kapkara olur.
- Kumanda kutusunun düğmesi de bir tutma yeridir (`knobs`, `dugme`): fareyle, ışınla, parmakla ve kumandanın ucuyla basılır.
- Eller ve kumandalar `js/eller.js` içindedir: Dünya'da çalışma eldiveni, Mars ve Ay'da uzay eldiveni. Modeller ve dokuları `assets/vr/vr.js` paketindedir, yalnızca gözlük takılınca yüklenir. Değişince `node tools/eldiven.js`, `node tools/vr-gom.js`.
- Kraterleri iki zemin de `Uzay.KRATER` ile çizer; ayrı ayrı değiştirme.
- Gölgelendiricide bölme ve kök geçersiz sayı (NaN) verebilir; bir tabloya yazmadan önce denetle (`bulut.js`, `temiz`). Tek geçersiz nokta ekranda kareye dönüşebilir.
- Görseller `assets/textures/*.jpg`; sayfa bunları `gorseller.js`, `gezegenler.js` ve (yalnızca geniş ekranda) `genis/gok-genis.js` içinden okur. JPG değişince `node tools/gorsel-gom.js` çalıştır, kaynağı ve lisansı `KAYNAK.md`'ye yaz. Ay ve Mars ufkunu `tools/gezegen-gok.js` üretir.
- Görsel dosyaları `async` yüklenir: yavaş internette saha görselsiz açılır, görsel gelince `ortam.js` `dress` giydirir. Sahneyi görsellere bekletme. A-Frame kendi başına bırakılırsa bütün dosyaları bekler; `sayfa.js` sonundaki `emitReady` çağrısını kaldırma. Sınamak için görselleri geç veren yerel bir sunucu kullan.
- A-Frame bileşen tanımında `get` kullanma: değer kayıt anında donar.
- Ortam durağan kalmalı: hareketli arka plan, müzik ve gereksiz süs yok (teknik rehber, bölüm 3). Ses yalnızca atışta ve yere değmede çıkar, Ay'da hiç çıkmaz.
- Sahnedeki yazılar koyu zeminli etikettir; renkler `scene.js` `COLORS` ve `INKS`, paneldeki karşılıkları `style.css` başındadır. Birini değiştirirsen diğerini de değiştir.
- Sahne ölçeği 1 birim = 1 metre. Küçültme; düşüş yavaş görünür.
- Sahnedeki yazıları `labels.js` ile yaz: A-Frame'in kendi yazı tipinde ş, ğ, ı, İ yok.
- Sahnede tutulan yerler (`tutma.js`) fareden, parmaktan, kumandadan ve elden aynı ışını alır; yeni bir tutma yeri eklersen `knobs`'a ekle, girişleri ayrı ayrı yazma. Ok çekilirken kadraj ve ölçek sabittir (`hold`).
- Sürgü eğrisi ve adımlar `Deney.toLine`, `fromLine`, `nudge` içindedir; sayfa, VR paneli ve halka ortak kullanır.
- VR'da görüntü asla kaydırılmaz: yer, yükseklik, gezegen ve bakış değişikliği `gozlem-noktasi` `blink` ile kısa bir pusun ardında yapılır. Pus gezegenin rengindedir (`PUS`); tam siyah yapma, gözlükte siyah kare gibi görünür. Eller, kumandalar ve panel pusun önünde kalır (`renderOrder` 20 ve üstü). Değer değişince kendiliğinden yer değiştirme yalnızca büyük değişiklikte olur. "Topla birlikte" bakışı VR'da yoktur (baş döndürür).
- Gözlüğü oturarak takan öğrencinin gözü 1,2 m'dedir. `gozlem-noktasi` `posture` onu ayakta duruyormuş gibi yükseltir (`raise`), kalkınca indirir. Göz yüksekliğini hesaba katan her yer `raise`i de katmalı.
- VR'da atış türü `Deney.switchTo` ile sayfa değişmeden değişir; gözlükten çıkınca `controls.js` o türün sayfasını aynı değerlerle açar.
- VR paneli (`vr-panel.js`) iki tuvaldir: atış sürerken yalnızca ölçümlerin küçük tuvali (`LIVE`) yenilenir, büyüğünü her karede ekran kartına göndermek kare kaçırır. Düğmeler çizilirken `items`'a yazılır. Panel kumandayla da elle de tutulup taşınır, bırakıldığı yerde kalır; bakış veya atış türü değişince yerini değiştirme. Çıplak elde tuş yoktur: kumanda tuşuyla yapılan her işin panelde de yolu olmalı. Bilgisayarda görmek için adrese `?panel=1` ekle.
- Panelde kutucuğu olan ölçüme basınca oku gizlenir. "Yeni öğrenci" iki kez basınca deneyi, okları, paneli ve süreyi başa alır (`next`, `Deney.fresh`, `atis-sahnesi.fresh`); yeni bir ayar eklersen orada da başa dönmeli. Tür değiştirirken taşınan değerler (`switchTo`: gezegen, kütle, oynatma hızı) `Deney.base` ile sayfanın açıldığı hâle döner.
- Tuvale çizilen grafik, ölçüm listesi ve çizelge `js/cizelge.js`'tedir; VR paneli ile kaydedilen resim (`js/resim.js`) ortak kullanır. Sayfadaki SVG grafikler `charts.js`'tedir; çizgi biçimi değişirse ikisini de değiştir.
- `resim.js` sahneyi bir kare için yüksek çözünürlükte çizip hemen geri alır. Araya `await` koyma, büyük tuval ekranda görünür.
- Gözlükte geçen süre `js/oturum.js`'tedir (öğretmen yönergesindeki kayıt için). Yalnızca o cihazda ve o gün saklanır; ad yazma, bir yere gönderme.
- Telefonda sekme arkada kalınca veya ekran kartı yeniden başlayınca çizim bağlantısı kopabilir. Bir kez çizilip saklanan her tabloyu (yansıma, bulut, gölge) `ortam.js` `recover` yeniden üretmeli; yenisini eklersen oraya da kat. Sınamak için `WEBGL_lose_context` kullan.
- Tuval saydamlaşmamalı (`uzay.js` `blendSrcAlpha`); yoksa arkadaki sayfa görünür.
- Akıllı tahtalarda ve eski telefonlarda tarayıcı eski olabilir. Alt sınır A-Frame'inkidir (Chrome 94, Firefox 93, Safari 16.4). Daha yeni bir özellik kullanırsan yedeğini de yaz: `dvh` yerine `--dvh`, `:has` yanında `.secili` ve `.odak` (`controls.js`), `roundRect` yedeği `labels.js`'tedir.
- Görüntü kalitesi `kalite.js`'tedir; ağır bir çizim eklersen `ortam.js` `quality` düzeylerine de kat. "Otomatik"in beklemesi ve ölçümü süreyle sınırlıdır: yalnızca kare sayılırsa en yavaş bilgisayarda hiç devreye girmez. En hafif düzey de denenmeden vazgeçilmez (normal ekranda ara düzey çözünürlüğü değiştirmez). VR'da kenar seyreltme (`FOVEA`) kapalıdır, yalnızca "Hafif"te 0,3'tür: A-Frame'in varsayılanında görüntünün kenarları kare kare görünür. Top uçarken VR'da düzey değişmez.
- Paylaşılan bağlantı `Deney.toQuery` / `fromQuery` ile yazılıp okunur (`simulation.js`), pencere `paylas.js`'tedir. Yeni bir deney değişkeni eklersen `ADRES`, `KENDI` veya `IKINCI` tablosuna ve teste de ekle. Adresi herkes yazabilir: değerler yalnızca denetlenmiş sayı olarak kullanılır. Yayımlanan bağlantılar bozulmasın diye var olan adları değiştirme.
- Ders belgeleri `belgeler/*.pdf` içindedir, giriş sayfasında atışların altında durur. Adlarını değiştirme (bağlantısı verilmiş olabilir); yenisi gelince üstüne yaz, giriş sayfasındaki sayfa sayısını düzelt.
- Giriş sayfasındaki VR düğmeleri `js/giris.js` içindedir. Tarayıcı VR'ı yalnızca bir basışın hemen ardından açar ve bu izin sayfa değişince kaybolur; bu yüzden gözlük varken deney sayfası görünmeyen bir çerçevede (`#vrSahne`) önceden hazırlanır, VR oradan açılır. Çerçeve en az 981 piksel geniş kalmalı, yoksa deney telefon düzenine geçer. Gözlükten çıkılınca çerçeve kendi sayfasını değiştirebilir (`controls.js`, `exit-vr`); sahneyi değişkende saklama, her basışta `scene()` ile sor. `file://`da çerçeveye erişilemez, deney sayfasına geçilir.
- Giriş görseli (`assets/giris.jpg`) ve bağlantı önizlemesi (`assets/onizleme.jpg`) sitenin kendi VR sahnesinden alınmıştır; VR paneli veya oklar belirgin biçimde değişirse yenile. Önizlemenin adresi `index.html`'de tam yazılır.
- İnternetsiz kullanım: `sw.js` (yalnızca yayında çalışır, `fetch` orada serbesttir) ve `cevrimdisi.js`. Dosyalar özetleriyle saklanır ve inerken denetlenir. Sayfa internet varken hep sunucudan gelir. `skipWaiting` ekleme: açık sayfanın eski dosyaları silinir. `DOSYALAR` ve `js/surumler.js`'i `tools/surum.js` yazar; elle değiştirme. Ayarlar'da yazan sürüm adı da oradan gelir: tarih ve içerikten çıkan altı haneli kod. Sonradan yüklenen dosyayı `ortam.js` `fetch` ile iste, ek kendiliğinden gelir.
- Sınama: siteyi yerel sunucudan aç, sunucuyu kapat, yeniden yükle. `file://` ile sınanamaz.
- Değişiklikten sonra önce `node tools/surum.js` (dosya adreslerindeki `?v=` eklerini ve `sw.js` listesini yeniler; yoksa yayında eski ve yeni dosyalar karışır), sonra `node tests/physics-tests.js` çalıştır ve sayfayı tarayıcıda aç.
- `dist/` elle değiştirilmez: `node tools/tek-dosya.js` ile yeniden üretilir.

Yayın: https://phoenixpin.github.io/zihinsel-yorunge/ (`main` dalına gönderilen her kayıt birkaç dakikada yayına girer). Depo herkese açıktır: kişisel bilgi ve Word rehberi eklenmez.

Tahmin ve soru ekranları yapılmayacak (kullanıcının kararı). Meta Quest 3'te 30 Aralık 2026'da denendi; yükseklerde titreyen görüntü ve sapıtan hız okları düzeltildi, kullanıcı 31 Aralık'taki denemesini başarılı buldu. Giriş sayfasından doğrudan VR'a geçişi ve okların siyah çerçevesini de aynı gün gözlükte deneyip beğendi. Henüz yok: gerçek telefonda deneme.
