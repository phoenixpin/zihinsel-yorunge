/* sayfa.js: simülasyonların ortak sayfası. Hangi atış olduğunu <body data-tur="..."> söyler;
   denetimler ve ölçümler ona göre kurulur. Arayüzü değiştirmek için yalnızca bu dosya düzenlenir. */
(function (root) {
  const tur = document.body.dataset.tur, planar = tur !== 'serbest' && tur !== 'dusey', four = tur === 'dort';
  let gravity = 'dunya';
  try { gravity = sessionStorage.getItem('gezegen') || gravity; } catch {} // atışlar arasında gezerken gezegen değişmesin
  root.deney = new root.Deney({ tur, gravity: root.Fizik.GRAVITY[gravity] ? gravity : 'dunya' });

  // VR'da başka bir atış türüne geçilip çıkıldıysa o deneyin değerleri bu sayfaya taşınır (controls.js).
  try {
    const p = JSON.parse(sessionStorage.getItem('aktar') || 'null');
    sessionStorage.removeItem('aktar');
    if (p && p.tur === tur) for (const k in p) if (k !== 'tur') root.deney.set(k, p[k]);
  } catch {}

  // Paylaşılan bağlantıyla gelindiyse deney o değerlerle başlar (paylas.js).
  if (location.search && root.deney.fromQuery(location.search)) try { sessionStorage.setItem('gezegen', root.deney.params.gravity); } catch {}

  const SAYFALAR = [['serbest', 'serbest-dusme', 'Serbest düşme'], ['dusey', 'dusey-atis', 'Düşey atış'], ['yatay', 'yatay-atis', 'Yatay atış'], ['egik', 'egik-atis', 'Eğik atış'], ['dort', 'dort-atis', 'Dört atış', 'Dört atış bir arada']];
  const slider = (id, name, min, max, ball = '') => `
    <div class="alan"><label for="${id}"><span>${ball && `<i class="top b${ball}"></i>`}${name}</span> <output id="${id}Deger"></output></label>
      <input id="${id}" type="range" min="${min}" max="${max}" step="1"></div>`;
  // Sayı kutusu, aşağı ve yukarı ok ve çizgi. Klavyede ve ekran okuyucuda kutu kullanılır; çizgi fare içindir.
  const ok = d => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d > 0 ? 'M3 10.5L8 5.5L13 10.5' : 'M3 5.5L8 10.5L13 5.5'}"/></svg>`;
  const number = (id, name, unit, min, max, ball = '') => {
    const plain = name.replace(/<[^>]+>/g, '');
    return `
    <div class="alan sayi">
      <div class="bas"><label for="${id}Deger">${ball && `<i class="top b${ball}"></i>`}${name}</label>
        <span class="kutu"><input id="${id}Deger" type="text" inputmode="decimal" autocomplete="off" role="spinbutton" aria-valuemin="${min}" aria-describedby="${id}Uyari"><span>${unit}</span></span></div>
      <div class="cek"><button type="button" class="adim" data-yon="-1" data-id="${id}" tabindex="-1" aria-label="${plain}: azalt">${ok(-1)}</button>
        <input id="${id}" type="range" min="0" max="1000" step="1" data-min="${min}" data-max="${max}" tabindex="-1" aria-hidden="true">
        <button type="button" class="adim" data-yon="1" data-id="${id}" tabindex="-1" aria-label="${plain}: artır">${ok(1)}</button></div>
      <p class="uyari" id="${id}Uyari" aria-live="polite" hidden></p>
    </div>`;
  };
  // Sık denenen yükseklikler: kule, dağ, uçak, stratosfer, atmosfer sınırı
  const heights = `<div class="hazir" role="group" aria-label="Hazır yükseklikler">${[[20, '20 m'], [1000, '1 km'], [10000, '10 km'], [40000, '40 km'], [100000, '100 km']].map(([v, t]) => `<button type="button" data-h="${v}">${t}</button>`).join('')}</div><p class="dipnot tasiyici" id="tasiyici" hidden></p>`;
  const check = (id, name, on = true, ink = '') => `<label class="onay"><input id="${id}" type="checkbox"${on ? ' checked' : ''}> <span>${ink && `<i class="ok ${ink}"></i>`}${name}</span></label>`;
  const choice = (name, list, label) => `<div class="secim" data-ad="${name}" role="radiogroup" aria-label="${label}">${list.map(([v, t, on, title]) =>
    `<label${title ? ` title="${title}"` : ''}><input type="radio" name="${name}" value="${v}"${on ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>`;
  const value = (id, name, unit, ink = '') => `<div><dt>${ink && `<i class="ok ${ink}"></i>`}${name}</dt><dd><span id="${id}"></span> <small id="${id}Birim">${unit}</small></dd></div>`;

  const V0 = 'İlk hız, v<sub>0</sub>', H0 = 'Başlangıç yüksekliği, h<sub>0</sub>';
  const AYAR = {
    serbest: number('yukseklik', 'Yükseklik, h', 'm', 1, 20) + heights,
    dusey: number('ilkHiz', V0, 'm/s', 5, 30) + number('yukseklik', H0, 'm', 0, 20) + heights,
    yatay: number('ilkHiz', V0, 'm/s', 5, 30) + number('yukseklik', 'Yükseklik, h', 'm', 1, 20) + heights,
    egik: number('ilkHiz', V0, 'm/s', 5, 30) + slider('aci', 'Atış açısı, θ', 5, 90) + number('yukseklik', H0, 'm', 0, 20) + heights,
    dort: number('ilkHiz', V0, 'm/s', 5, 30) + '<p class="dipnot atilan">Üç atış da bu süratle yapılır, dördüncü top yalnızca bırakılır.</p>' + slider('aci', 'Eğik atışın açısı, θ', 5, 90) + number('yukseklik', 'Yükseklik, h', 'm', 1, 20) + heights
  }[tur];
  const ESAN = check('esan', 'Aynı anı birleştiren çizgiler');
  const IKINCI = {
    serbest: ['Farklı kütleli ikinci top', '', ESAN], dusey: ['Farklı hızla atılan ikinci top', number('ilkHiz2', 'İlk hızı', 'm/s', 5, 30, 2)],
    yatay: ['Aynı anda bırakılan ikinci top', '', ESAN], egik: ['Farklı hız veya açıyla atılan ikinci top', number('ilkHiz2', 'İlk hızı', 'm/s', 5, 30, 2) + slider('aci2', 'Atış açısı', 5, 90, 2)]
  }[tur];

  // Panelin içindeki kapatma düğmesi ve kapanınca yerinde kalan sekme
  const PANEL = { ust: 'Menü', sol: 'Değerler', sag: 'Ölçümler', alt: 'Oynatma' };
  const YON = { ust: 'M3 10.5L8 5.5L13 10.5', sol: 'M10.5 3L5.5 8L10.5 13', sag: 'M5.5 3L10.5 8L5.5 13', alt: 'M3 5.5L8 10.5L13 5.5' };
  const close = p => `<button type="button" class="kapat" data-panel="${p}" aria-label="${PANEL[p]} panelini kapat" title="${PANEL[p]} panelini kapat"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="${YON[p]}"/></svg></button>`;
  const tab = p => `<div class="tutamak" data-kenar="${p}"><button type="button" data-panel="${p}" title="${PANEL[p]} panelini aç">${PANEL[p]}</button>${p === 'sag' ? '<button type="button" class="grafikDugme" aria-pressed="false" title="G tuşu">Grafikler</button>' : ''}</div>`;

  root.Sayfalar = Object.fromEntries(SAYFALAR.map(([t, f]) => [t, f + '.html']));

  document.body.insertAdjacentHTML('afterbegin', `
<header class="ust">
  <a class="ad" href="../index.html">Zihinsel Yörünge</a>
  <nav aria-label="Simülasyonlar">${SAYFALAR.map(([t, f, n]) => `<a href="${f}.html" aria-label="${n}"${t === tur ? ' aria-current="page"' : ''}>${t === 'dort' ? n : n.replace(/ (.*)/, '<span>&nbsp;$1</span>')}</a>`).join('')}</nav>
  <div class="araclar">
    <button id="paylasAc" type="button" title="Bu deneyi bağlantı, karekod veya resim olarak paylaş">Paylaş</button>
    <button id="yardimAc" type="button" title="H tuşu">Yardım</button>
    <button id="ayarAc" type="button" aria-expanded="false" aria-controls="ayarMenu">Ayarlar</button>
    <button id="vr" class="baslat" type="button" hidden>VR'da aç</button>
    ${close('ust')}
  </div>
</header>
<button id="gizle" type="button" aria-label="Arayüzü gizle" title="Arayüzü gizle (P)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12C5 7.6 8.3 5.5 12 5.5S19 7.6 21.5 12C19 16.4 15.7 18.5 12 18.5S5 16.4 2.5 12Z"/><circle cx="12" cy="12" r="3.2"/><path class="cizik" d="M4 20L20 4"/></svg></button>
<div id="ayarMenu" role="group" aria-label="Ayarlar" hidden>
  ${[['buyuk', 'Büyük yazı', 'Panelleri ve sahnedeki yazıları büyütür.'], ['ses', 'Ses', 'Atış ve yere değme sesi.'], ['tamEkran', 'Tam ekran', 'Tarayıcının çubuklarını gizler.']].map(([id, n, d]) =>
    `<label class="ayar"><span>${n}<small>${d}</small></span><input id="${id}" type="checkbox" role="switch"></label>`).join('')}
  <div class="ayar kaliteAyar"><span>Görüntü kalitesi<small>Otomatik, bilgisayar yavaşsa kendiliğinden hafifler.</small></span>${choice('kalite', [['oto', 'Otomatik', 1], ['yuksek', 'Yüksek'], ['hafif', 'Hafif']], 'Görüntü kalitesi')}</div>
  <div class="ayar durum"><span>İnternetsiz kullanım<small id="cevrimdisi" role="status"></small></span></div>
  <div class="ayar durum" id="sureler" hidden><span>Bugün gözlükte geçen süreler<small id="sureListe"></small></span><button id="sureSil" type="button">Sil</button></div>
  <div class="ayar durum"><span>Sürüm<small>${root.Surum.tarih} (${root.Surum.kod})</small></span></div>
</div>
${tab('ust')}

<main class="sahne" aria-label="Üç boyutlu deney sahnesi">
  <a-scene id="sahne" embedded ortam atis-sahnesi tutma kalite xr-mode-ui="enabled: false" webxr="optionalFeatures: hand-tracking" renderer="antialias: true; colorManagement: true; foveationLevel: 0; highRefreshRate: false"
    light="defaultLightsEnabled: false" loading-screen="enabled: false" keyboard-shortcuts="enterVR: false">
    <a-entity gozlem-noktasi kumanda>
      <a-entity camera="fov: 60; near: 0.05; far: 8000000" look-controls="enabled: false; mouseEnabled: false; touchEnabled: false; magicWindowTrackingEnabled: false"></a-entity>
      <a-entity vr-panel></a-entity>
    </a-entity>
  </a-scene>
  <p class="olcek" id="olcek"></p>
  <p class="irtifa" id="irtifa" hidden><b id="irtifaDeger"></b><span id="irtifaNot"></span></p>
  <p class="ipucu-sahne" id="ipucu"></p>
</main>

<section class="alt" aria-label="Oynatma ve bakış">
  <div class="satir">
    ${choice('bakis', [['yakin', tur === 'serbest' ? 'Bırakma yeri' : 'Fırlatma yeri', !four, '1 tuşu'], ['yan', 'Yandan', four, '2 tuşu'], ['dusus', 'Düşme yeri', 0, '3 tuşu'], ['top', 'Topla birlikte', 0, '4 tuşu']], 'Bakış yeri')}
    ${choice('hiz', [[0.25, '×0,25'], [0.5, '×0,5'], [1, 'Gerçek hız', 1], [5, '×5'], [20, '×20']], 'Oynatma hızı')}
  </div>
  <div class="satir oynat">
    <button id="baslat" class="baslat" type="button">Başlat</button>
    <button id="sifirla" type="button">Sıfırla</button>
    <div class="cizelge"><input id="zaman" type="range" min="0" max="1" step="0.001" value="0" aria-label="Deney zamanı"><div class="anlar" id="anlar" role="group" aria-label="Atışın anları"></div></div>
    <output id="zamanYazi"></output>
    <button id="hizDar" class="hizDugme" type="button" title="Oynatma hızı"></button>
    ${close('alt')}
  </div>
</section>
${tab('alt')}

<section class="mini" id="mini" aria-label="Oynatma" hidden>
  <button id="miniBaslat" class="baslat" type="button">Başlat</button>
  <div class="ek">
    <button id="miniSifirla" type="button" title="R tuşu">Sıfırla</button>
    <output id="miniZaman"></output>
    <button id="miniBakis" type="button" title="1, 2, 3, 4 tuşları"></button>
    <button id="miniHiz" class="hizDugme" type="button" title="Oynatma hızı"></button>
    <button type="button" class="grafikDugme" aria-pressed="false" title="G tuşu">Grafikler</button>
  </div>
</section>

<section class="kart" id="grafikKart" aria-label="Canlı grafikler" hidden>
  <div class="baslik"><h2>Canlı grafikler</h2><button id="kartKapat" class="kapat" type="button" aria-label="Grafikleri kapat" title="Grafikleri kapat (G)"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4L12 12M12 4L4 12"/></svg></button></div>
  <div id="kartIci"></div>
</section>

${tab('sol')}
<aside class="sol" id="sol" aria-label="Deney değerleri">
  <div class="baslik"><h1>${SAYFALAR.find(s => s[0] === tur).slice(2).pop()}</h1>${close('sol')}</div>
  <fieldset class="alan">
    <legend>Yer ve yer çekimi ivmesi</legend>
    ${choice('yercekimi', [['dunya', '<i class="gezegen dunya"></i>Dünya<small>9,81 m/s²</small>', 1], ['mars', '<i class="gezegen mars"></i>Mars<small>3,71 m/s²</small>'], ['ay', '<i class="gezegen ay"></i>Ay<small>1,62 m/s²</small>']], 'Yer')}
    <p class="dipnot" id="havaNotu"></p>
  </fieldset>
  ${AYAR}
  ${number('kutle1', 'Kütle, m', 'kg', 1, 10, 1)}
  <div class="ikinci"${four ? ' hidden' : ''}>
    ${four ? '' : check('ikinci', IKINCI[0], false) + `
    <div id="ikinciAyar" hidden>${IKINCI[1]}${number('kutle2', 'Kütlesi', 'kg', 1, 10, 2)}${IKINCI[2] || ''}</div>`}
    ${tur === 'dusey' || tur === 'egik' ? check('tepedeDur', 'Tepe noktasında durdur', false) : ''}
  </div>
  <details class="gorunum">
    <summary>Sahnede göster</summary>
    ${check('hizOku', planar ? 'Hız oku' : 'Hız', true, 'v')}
    ${planar ? check('vxOku', 'Yatay hız oku, v<sub>x</sub>', !four, 'vx') + check('vyOku', 'Düşey hız oku, v<sub>y</sub>', !four, 'vy') : ''}
    ${check('ivmeOku', planar ? 'İvme oku' : 'İvme', true, 'a')}
    ${check('iz', `Topun izi (<span id="izAralik"></span> s arayla nokta)`)}
    ${tur === 'serbest' || four ? '' : check('onceki', 'Önceki atışın izi')}
    ${four ? check('cember', 'Atılan topların üstünde durduğu çember') + check('esan', 'Yatay atılanla bırakılanı birleştiren çizgiler')
    : check('harfler', `${root.deney.topTime() ? 'A, B, C' : 'A, B, C, D'} noktaları`) + check('harfOku', 'Bu noktalarda hız ve ivme okları', false)}
  </details>
  <button id="basaDon" type="button">Başlangıç değerlerine dön</button>
</aside>

${tab('sag')}
<aside class="sag" id="sag" aria-label="Ölçümler">
  <div class="baslik"><p id="durum" role="status">Hazır</p>${close('sag')}</div>
  <p class="olculen" id="olculen" hidden></p>
  ${four ? `<p class="sure">Süre, t <b><span id="oT"></span> s</b></p>
  <table class="dortlu"><thead><tr><th scope="col">Atış</th><th scope="col">Yatay hız<small>m/s</small></th><th scope="col">Düşey hız<small>m/s</small></th><th scope="col">İvme<small>m/s²</small></th></tr></thead>
    <tbody>${root.Deney.DORT.map((n, i) => `<tr><th scope="row"><i class="top b${i + 1}"></i>${n.split(' ')[0]}</th><td id="dVx${i}"></td><td id="dVy${i}"></td><td id="dA${i}"></td></tr>`).join('')}</tbody></table>` : `<dl class="olcumler">
    ${value('oT', 'Süre, t', 's')}${value('oHiz', 'Sürat, v', 'm/s', 'v')}
    ${planar ? value('oX', 'Yatay konum, x', 'm') : ''}${value('oY', 'Yükseklik, y', 'm')}
    ${planar ? value('oVx', 'Yatay hız, v<sub>x</sub>', 'm/s', 'vx') : ''}${planar ? value('oV', 'Düşey hız, v<sub>y</sub>', 'm/s', 'vy') : ''}
    ${planar ? value('oAx', 'Yatay ivme, a<sub>x</sub>', 'm/s²') : ''}${value('oA', 'Düşey ivme, a<sub>y</sub>', 'm/s²', 'a')}
  </dl>`}
  <p id="sonuc" aria-live="polite"></p>
  <div class="sekmeler" role="tablist" aria-label="Sonuçlar">
    <button type="button" role="tab" id="sekmeGrafik" aria-controls="bolmeGrafik" aria-selected="true">Grafikler</button>
    <button type="button" role="tab" id="sekmeVeri" aria-controls="bolmeVeri" aria-selected="false" tabindex="-1">Veri tablosu</button>
    <button type="button" role="tab" id="sekmeDeneme" aria-controls="bolmeDeneme" aria-selected="false" tabindex="-1">Denemeler</button>
  </div>
  <div id="bolmeGrafik" role="tabpanel" aria-labelledby="sekmeGrafik">
    <p id="anahtar"${four ? '' : ' hidden'}>${four ? root.Deney.DORT.map((n, i) => `<span><i class="top b${i + 1}"></i>${n.split(' ')[0]}</span>`).join(' ') : '<span><i class="top b1"></i>1. top (düz çizgi)</span> <span><i class="top b2"></i>2. top (kesikli)</span>'}</p>
    ${planar ? choice('eksen', [['y', 'Düşey hareket', 1], ['x', 'Yatay hareket']], 'Grafiklerde gösterilen hareket') : ''}
    ${['Y', 'V', 'A'].map(k => `<section class="grafik"><h2><button type="button" aria-expanded="true" aria-controls="grafik${k}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5.5L8 10.5L13 5.5"/></svg><span id="baslik${k}"></span></button>
      <span class="anlik"><span id="anlik${k}1"></span><span id="anlik${k}2"></span></span></h2><svg id="grafik${k}" class="cizim" role="img"></svg></section>`).join('')}
  </div>
  <div id="bolmeVeri" role="tabpanel" aria-labelledby="sekmeVeri" hidden>
    <table><thead><tr>${(four ? ['t (s)', ...root.Deney.DORT.map(n => n.split(' ')[0])] : planar ? ['t (s)', 'x (m)', 'y (m)', 'v<sub>x</sub> (m/s)', 'v<sub>y</sub> (m/s)'] : ['t (s)', 'y (m)', 'v<sub>y</sub> (m/s)', 'a<sub>y</sub> (m/s²)'])
      .map(t => `<th>${t}</th>`).join('')}</tr></thead><tbody id="tablo"></tbody></table>${four ? '<p class="dipnot">Topların aynı anlardaki yükseklikleri (m).</p>' : ''}
    <button id="veriKopyala" type="button">Tabloyu kopyala</button>
  </div>
  <div id="bolmeDeneme" role="tabpanel" aria-labelledby="sekmeDeneme" hidden>
    <p id="denemeYok">Sonuna kadar izlediğin her atış buraya yazılır. Değerleri değiştirip yeniden atınca sonuçları karşılaştırabilirsin.</p>
    <table id="denemeTablo" hidden><thead><tr><th>Atış</th>${planar ? '<th>Menzil (m)</th>' : ''}${tur === 'serbest' ? '<th>Son sürat (m/s)</th>' : '<th>h<sub>max</sub> (m)</th>'}<th>Süre (s)</th></tr></thead><tbody id="denemeler"></tbody></table>
    <button id="kopyala" type="button" hidden>Tabloyu kopyala</button>
  </div>
</aside>

<dialog id="paylas" aria-labelledby="paylasBaslik">
  <div id="karekod" role="img" aria-label="Bu deneyi açan karekod"></div>
  <div class="yan">
    <h2 id="paylasBaslik">Bu deneyi paylaş</h2>
    <p id="paylasOzet"></p>
    <p>Karekodu okutan veya bağlantıyı açan herkes bu değerlerle başlar, sonra istediğini değiştirebilir.</p>
    <label for="paylasAdres">Bağlantı</label>
    <input id="paylasAdres" type="text" readonly>
    <form method="dialog" class="eylem"><button id="paylasKopyala" class="baslat" type="button" autofocus>Bağlantıyı kopyala</button><button id="paylasGonder" type="button" hidden>Gönder</button><button>Kapat</button></form>
    <div class="resim"><p>Sahneyi, ölçümleri, grafikleri ve karekodu tek bir resim olarak kaydet: etkinlik kâğıdına, postere veya sunuma koy.</p><button id="resimKaydet" type="button">Resmi kaydet</button></div>
  </div>
</dialog>

<dialog id="yardim" aria-labelledby="yardimBaslik">
  <h2 id="yardimBaslik" tabindex="-1" autofocus>Nasıl kullanılır?</h2>
  <ol>
    <li>${tur === 'serbest' ? '' : `Hız okunu sarı halkasından tutup çek: ${tur === 'egik' || four ? 'hem hız hem açı değişir' : 'hız değişir'}. `}Direkteki sarı halkayı yukarı çekince yükselirsin.</li>
    <li>İstersen yeri ve değerleri değiştir. Sayıyı kutuya yazabilir, oklarla değiştirebilir veya çizgiyi çekebilirsin. Yükseklik 100 km'ye, atmosfer sınırına kadar çıkar; kutuya "40 km" de yazabilirsin.</li>
    <li>${tur === 'serbest' ? 'Başlat düğmesiyle topu bırak.' : 'Başlat düğmesiyle topu at.'} Alttaki çubukla istediğin ana geri dönebilirsin.${four ? '' : ' Çubuğun üstündeki harfler, etkinlik kâğıdındaki noktalardır: basınca top o noktada durur.'}</li>
    <li>Sonuçları ölçümlerden ve grafiklerden oku. Bir değeri değiştirip yeniden dene, "Denemeler" sekmesinde karşılaştır.</li>${four ? `
    <li>Atılan üç top her an, bırakılan topun çevresindeki çemberin üstündedir: hepsi aynı süratle atılır ve aynı ivmeyle düşer. Oklar, çizgiler ve çember "Sahnede göster" altından açılıp kapanır.</li>` : `
    <li>"Sahnede göster" altında v<sub>x</sub> ve v<sub>y</sub> gibi okları tek tek açıp kapatabilirsin. "Bu noktalarda hız ve ivme okları" açılınca A, B, C'deki oklar yolda kalır.</li>`}
    <li>Hazırladığın deneyi sınıfa vermek için "Paylaş"a bas: karekodu okutan aynı değerlerle başlar. Oradaki "Resmi kaydet" sahneyi, ölçümleri ve grafikleri tek resimde toplar.</li>
    <li>Sağ üstteki göz simgesi bütün arayüzü gizler; panelleri köşelerindeki okla tek tek de kapatabilirsin. Grafiğin üzerinde sürüklersen top o ana gider.</li>
  </ol>
  <table>
    <tbody>
      ${[['Boşluk', 'Başlat, durdur'], ['R', 'Sıfırla'], ['1, 2, 3, 4', 'Bakış yerini değiştir'], ['W A S D veya yere tıkla', 'Sahada yürü (Shift ile koş)'], [', ve .', 'Durmuşken bir adım geri, ileri'], ['P', 'Bütün arayüzü gizle, göster'], ['G', 'Canlı grafikleri aç, kapat'], ['H', 'Bu yardımı aç'],
        ['Sayı kutusunda ↑ ↓', 'Artır, azalt (Shift ile onda biri kadar)'], ['Çift tık', 'Bakışı ilk hâline döndür']].map(([k, v]) => `<tr><th scope="row">${k}</th><td>${v}</td></tr>`).join('')}
    </tbody>
  </table>
  <p id="vrYardim" hidden><b>Gözlükte:</b> tetikle (çıplak elde baş ve işaret parmağını birleştirerek) düğmelere bas, sarı halkaları tut, yere tutup oraya git. A veya X, ya da yanındaki kırmızı düğme başlatır. Panel önünde kalırsa altındaki çubuktan tutup kenara çek; B veya Y kapatıp açar. Çubuğu yana itince dönersin. Panelde kutucuğu olan ölçüme basınca oku gizlenir, harflere basınca top o noktada durur. Gözlük başka öğrenciye geçerken "Yeni öğrenci"ye iki kez bas: deney başa döner, süre yeniden sayılır. Süreler ve sürüm Ayarlar'ın altında yazar.</p>
  <p class="kaynak">Dünya'nın uydu görüntüsü: Sentinel-2 cloudless, <a href="https://s2maps.eu">s2maps.eu</a>, EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 &amp; 2017), CC BY 4.0. Bulutların yerleri: NASA GIBS, Suomi NPP/VIIRS, 19 Ağustos 2023. Mars: NASA/JPL/USGS. Ay: NASA/GSFC/Arizona State University.</p>
  <form method="dialog"><button id="yardimKapat">Kapat</button></form>
</dialog>`);

  /* A-Frame kendi başına bırakılırsa bütün dosyaların, `async` görsellerin bile inmesini bekler. Sayfa okunur
     okunmaz başlatılır: yavaş internette saha sade açılır, deney yapılabilir, görseller geldikçe giydirilir. */
  document.addEventListener('DOMContentLoaded', () => {
    if (root.AFRAME) root.AFRAME.emitReady();
    // Çizim alanı bunun hemen ardından kurulur. Kurulamadıysa (çok eski tarayıcı, kapatılmış ekran kartı desteği) neden söylenir.
    setTimeout(() => {
      if (document.getElementById('sahne').renderer) return;
      const note = document.getElementById('acilis');
      note.className = 'yok'; document.getElementById('ipucu').classList.add('sonuk');
      note.textContent = 'Bu tarayıcıda üç boyutlu görüntü açılamadı. Sayfayı yenile. Olmazsa tarayıcıyı güncelle, ayarlarında "donanım hızlandırma"nın açık olduğuna bak veya başka bir cihazda dene.';
    });
  });
})(self);
