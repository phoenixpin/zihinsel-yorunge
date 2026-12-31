# Görsellerin kaynağı

Hepsi bu projede kullanılabilir. Raporda kaynak gösterin; Sentinel-2 görüntüsünde bu zorunludur.

| Dosya | Kaynak | Lisans |
|---|---|---|
| `gok.jpg`, `genis/gok_genis.jpg` | "Horn-koppe Spring", Grzegorz Wronkowski, https://polyhaven.com/a/horn-koppe_spring (küçültüldü, ufkun altı kesildi) | CC0 |
| `cim.jpg` | "Grass004", https://ambientcg.com/view?id=Grass004 | CC0 |
| `ay.jpg` | "Moon 02", Greg Zaal, Rico Cilliers, Jenelle van Heerden, Dario Barresi, https://polyhaven.com/a/moon_02 | CC0 |
| `mars.jpg` | "Red Sand", Rohit Seervi, https://polyhaven.com/a/red_sand (Dünya'daki kızıl kum; rengi Mars'a göre ayarlandı) | CC0 |
| `dunya.jpg` | NASA, Apollo 17, AS17-148-22727, https://images.nasa.gov/details/as17-148-22727 | NASA görseli, telifsiz |
| `uydu/dunya0-4.jpg` | Sentinel-2 cloudless, https://s2maps.eu by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 & 2017). Atış yeri, `gok.jpg` fotoğrafının çekildiği çayırdır (50,4586° K, 16,3354° D). `tools/uydu.js` ile haritaya çevrildi | CC BY 4.0: kaynak göstermek zorunludur |
| `uydu/bulut0-1.jpg` | NASA GIBS, Suomi NPP/VIIRS gerçek renkli görüntüsü, 19 Ağustos 2023, https://earthdata.nasa.gov/gibs. Yalnızca bulutların yeri kullanılır; `tools/bulut-harita.js` ile çıkarıldı | NASA görseli |
| `uydu/mars0-2.jpg` | Viking MDIM 2.1 renkli mozaiği, NASA/JPL/USGS, https://planetarymaps.usgs.gov (Valles Marineris'in güney kenarı) | NASA/USGS görseli |
| `uydu/ay0-2.jpg` | LROC WAC mozaiği, NASA/GSFC/Arizona State University, https://planetarymaps.usgs.gov (Taurus-Littrow, Apollo 17'nin indiği vadi) | NASA görseli |
| `tahta.jpg`, `tahta_n.jpg` | "Brown Planks 09", Rob Tuytel, https://polyhaven.com/a/brown_planks_09 | CC0 |
| `beton.jpg` | "Concrete Floor Worn 001", Dimitrios Savva, Rico Cilliers, https://polyhaven.com/a/concrete_floor_worn_001 | CC0 |
| `metal.jpg` | "Metal041A", https://ambientcg.com/view?id=Metal041A | CC0 |
| `boya.jpg` | "PaintedMetal004", https://ambientcg.com/view?id=PaintedMetal004 | CC0 |
| `kaya.jpg`, `kaya_n.jpg`, `kaya.bin` | "Moon Rock 02, 04, 06, 07", Greg Zaal, Rico Cilliers, Jenelle van Heerden, https://polyhaven.com/a/moon_rock_02 (öteki üçünün adresi aynı biçimde) | CC0 |
| `../vr/el-*.glb`, `../vr/kumanda-*.glb`, `../vr/vr.js` | WebXR Input Profiles (`@webxr-input-profiles/assets` 1.0), https://github.com/immersive-web/webxr-input-profiles. Kumanda biçimi ve adı üreticisinindir; bu proje üreticiyle bağlantılı değildir | MIT, © 2019 Amazon (`../vr/LISANS.txt`) |
| `../vr/eldiven-*.jpg` | Bu proje için `tools/eldiven.js` ile üretildi | Projeye ait |
| `ay_gok.jpg`, `mars_gok.jpg` | Bu proje için `tools/gezegen-gok.js` ile üretildi. Gerçek bir yerin fotoğrafı değil, hesaplanmış arazidir | Projeye ait |
| `../giris.jpg`, `../onizleme.jpg` | Sitenin kendi sahnesinden, gözlükten görüldüğü gibi alındı (eğik atış). İçinde `gok.jpg`, `cim.jpg` ve eldivenli el görünür | Projeye ait; içindeki görsellerin lisansı yukarıdadır |

Tahta, beton, metal, boya ve taş dokularını `tools/doku.js` küçültüp sitenin kullandığı biçime getirdi.

`.js` dosyaları elle değiştirilmez; `node tools/gorsel-gom.js` bu klasördeki JPG dosyalarından üretir.
