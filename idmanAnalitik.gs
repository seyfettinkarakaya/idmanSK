/**
 * @OnlyCurrentDoc
 *
 * idmanSK — idman Analitik arka ucu (rapor ve performans takibi; yalnızca okuma)
 *
 * "idman Analitik" tablosuna bağlı (container-bound) betik olarak kurulur ve web
 * uygulaması olarak yayınlanır (erişim: herkes, çalıştıran: ben). Yalnızca bağlı
 * olduğu tabloya erişir ve hiçbir şey yazmaz. Hesapları tablodaki formüller yapar;
 * betik görünen değerleri aynen okur (metin olarak), uygulama yalnızca gösterir.
 *
 * Uç nokta (POST, gövde JSON): getAnalitik →
 *   { hedefler, durum, kn, kesintisiz, kv, test, kara, derece: { etiketler, css }, sezon, model, bolge, bilgi, alindi }
 * Her biri satır dizisidir (nesne: alan → görünen metin). Sayfa ya da sütun yoksa o alan boş kalır
 * (sayfa adları ve başlıklar büyük/küçük harf, boşluk ve Türkçe karakter farkından etkilenmez).
 * veri ve arsiv sayfaları (ham veriler) okunmaz.
 *
 * getRaporlar (13.15) → Raporlar ekranı: "hesap" sayfasındaki bloklar (sayı ve tarih olarak) ve rapor sayfalarının
 *   hüküm cümleleri; ayrıca seans (günlük metre), set (yalnız bu sezon) ve derece (serbest; aletsiz ve pull buoy). Bloklar başlık adıyla bulunur; yeri değişirse ya da eksikse o alan boş kalır, hata vermez.
 */

var TOKEN_PROPERTY = 'TOKEN';
var SON_SATIR = 80; // sayfa başına en çok bu kadar son satır (tarih sırası artan sayfalarda en yeniler)

function doPost(e) {
  var req;
  try {
    req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return reply_(fail_('BAD_REQUEST', 'İstek gövdesi geçerli JSON değil.'));
  }
  return reply_(handle_(req || {}));
}

function doGet() {
  return reply_({ ok: true, data: { uygulama: 'idmanSK idmanAnalitik', surum: 2 } });
}

function handle_(req) {
  if (!checkToken_(req.token)) return fail_('AUTH', 'Geçersiz anahtar (token).');
  try {
    switch (req.action) {
      case 'getAnalitik':
        return ok_(getAnalitik_());
      case 'getRaporlar':
        return ok_(getRaporlar_());
      default:
        return fail_('UNKNOWN_ACTION', 'Bilinmeyen işlem.');
    }
  } catch (err) {
    return errorReply_(err);
  }
}

function errorReply_(err) {
  if (err && err.appCode) return fail_(err.appCode, err.message);
  var ref = Utilities.getUuid().slice(0, 8);
  console.error('SERVER ' + ref + ': ' + ((err && err.stack) || err));
  return fail_('SERVER', 'Sunucuda beklenmeyen bir hata oldu (başvuru: ' + ref + ').');
}

// ---------------------------------------------------------------------------
// Kurulum yardımcıları (Apps Script düzenleyicisinden elle çalıştırılır)
// ---------------------------------------------------------------------------

/**
 * Rastgele bir token üretir, Script Properties'e yazar ve günlüğe basar.
 * Anahtarı yenilemek için de kullanılır: eski anahtar o anda geçersiz olur.
 */
function tokenUret() {
  var token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  PropertiesService.getScriptProperties().setProperty(TOKEN_PROPERTY, token);
  Logger.log('Yeni token: ' + token);
  return token;
}

/** Kayıtlı token'ı günlüğe basar. */
function tokenGoster() {
  Logger.log('Token: ' + PropertiesService.getScriptProperties().getProperty(TOKEN_PROPERTY));
}

// ---------------------------------------------------------------------------
// getAnalitik
// ---------------------------------------------------------------------------

// Sayfa şemaları: [alan, başlık, kaçıncı sütun (varsayılan 1: aynı başlık yan yana tablolarda tekrarlanırsa)]
var TABLOLAR = {
  hedefler: { sayfa: ['Hedefler'], alanlar: [['hedef', 'Hedef'], ['esik', 'Eşik'], ['guncel', 'Güncel'], ['durum', 'Durum'], ['aciklama', 'Açıklama']] },
  durum: { sayfa: ['durum'], alanlar: [['hafta', 'Hafta'], ['baslangic', 'Başlangıç'], ['tip', 'Tip'], ['yuzme', 'Yüzme seans'], ['ara', 'En uzun ara (gün)'], ['kara', 'Kara seans'], ['ev', 'Ev seansı'], ['esikhiz', 'Eşik+Hız %'], ['msi', 'MSI max'], ['km', 'km'], ['fren', 'Fren']] },
  kn: { sayfa: ['KN'], alanlar: [['tarih', 'Tarih'], ['ara', 'Ara (gün)'],
    ['k1sure', 'KN-1 süre'], ['k1max', 'KN-1 max nabız'], ['k1ort', 'KN-1 ort nabız'], ['k1dmax', 'KN-1 Δ max'], ['k1dort', 'KN-1 Δ ort'], ['k1kulac', 'KN-1 kulaç'],
    ['k2sure', 'KN-2 süre'], ['k2max', 'KN-2 max nabız'], ['k2ort', 'KN-2 ort nabız'], ['k2dmax', 'KN-2 Δ max'], ['k2dort', 'KN-2 Δ ort'], ['k2kulac', 'KN-2 kulaç'],
    ['k3sure', 'KN-3 süre'], ['k3max', 'KN-3 max nabız'], ['k3ort', 'KN-3 ort nabız'], ['k3dmax', 'KN-3 Δ max'], ['k3dort', 'KN-3 Δ ort'], ['k3kulac', 'KN-3 kulaç'],
    ['rpe', 'Seans RPE'], ['msi', 'Seans MSI']] },
  kesintisiz: { sayfa: ['Kesintisiz'], alanlar: [['tarih', 'Tarih'], ['ara', 'Ara (gün)'], ['mesafe', 'Mesafe'], ['sure', 'Süre'], ['tempo', 'Gerçek tempo'], ['hedef', 'Hedef tempo'], ['fark', 'Fark (sn/100)'], ['max', 'Max nabız'], ['ort', 'Ort nabız'], ['kulac', 'Kulaç'], ['rpe', 'Seans RPE'], ['msi', 'Seans MSI'], ['not', 'Not']] },
  kv: { sayfa: ['KV'], alanlar: [['tarih', 'Tarih'], ['ara', 'Ara (gün)'], ['set', 'Set'], ['hedef', 'Hedef tempo'], ['tempo', 'Gerçek tempo'], ['fark', 'Fark (sn/100)'], ['kulac', 'Kulaç'], ['max', 'Max nabız'], ['ort', 'Ort nabız'], ['swolf', 'SWOLF'], ['dswolf', 'Δ SWOLF'], ['rpe', 'Seans RPE'], ['msi', 'Seans MSI'], ['not', 'Not']] },
  test: { sayfa: ['Test'], alanlar: [['tarih', 'Tarih'], ['etiket', 'Etiket'], ['mesafe', 'Mesafe'], ['sure', 'Süre'], ['tempo', 'Tempo'], ['max', 'Max nabız'], ['ort', 'Ort nabız'], ['kulac', 'Kulaç'], ['dsure', 'Δ süre (sn, önceki teste göre)'], ['css', 'CSS (sn/100)'], ['dcss', 'Δ CSS'], ['msi', 'Seans MSI'], ['not', 'Not']] },
  kara: { sayfa: ['Kara'], alanlar: [['tarih', 'Tarih'], ['yer', 'Yer'], ['sure', 'Süre'], ['rpe', 'Seans RPE'], ['msi', 'Seans MSI'], ['setler', 'Barfiks setleri'], ['ort', 'Barfiks ort'], ['dort', 'Δ ort (ilk)'], ['toplam', 'Barfiks toplam'], ['brpe', 'Barfiks RPE'], ['test', 'Test']] },
  etiketler: { sayfa: ['derece'], alanlar: [['etiket', 'Etiket', 2], ['alet', 'Alet', 2], ['sayi', 'Sayı'], ['eniyi', 'En iyi'], ['eniyitarih', 'En iyi tarih'], ['son', 'Son'], ['sontarih', 'Son tarih'], ['ilk', 'İlk'], ['ilktarih', 'İlk tarih']] },
  css: { sayfa: ['derece'], alanlar: [['tarih', 'Tarih', 2], ['yontem', 'Yöntem'], ['girdi', 'Girdi'], ['css', 'CSS /100'], ['not', 'Not']] },
  sezon: { sayfa: ['sezon'], alanlar: [['sezon', 'Sezon'], ['seans', 'Seans'], ['km', 'Km'], ['ilk', 'İlk'], ['son', 'Son'], ['hafta', 'Hafta'], ['seanshafta', 'Seans/hafta'], ['ortm', 'Ort. seans m'], ['ara14', '14+ gün ara'], ['ms', 'MS payı']] },
  model: { sayfa: ['model'], alanlar: [['donem', 'Dönem'], ['baslangic', 'Başlangıç'], ['bitis', 'Bitiş'], ['hafta', 'Hafta'], ['seans', 'Seans'], ['seanshafta', 'Seans/hafta'], ['kmhafta', 'Km/hafta'], ['ortm', 'Ort. seans m'], ['ms', 'MS payı'], ['ara14', '14+ gün ara']] },
  bolge: { sayfa: ['bolge'], alanlar: [['sezon', 'Sezon'], ['ms', 'MS km'], ['bolgeli', 'Bölgeli %'], ['kolay', 'Kolay %'], ['orta', 'Orta %'], ['esik', 'Eşik %'], ['hiz', 'Hız %'], ['tec', 'TEC %'], ['aletli', 'Aletli %'], ['esikhiz', 'Eşik+Hız %']] },
  bilgi: { sayfa: ['bilgi'], alanlar: [['tanim', 'Tanım'], ['deger', 'Değer'], ['aciklama', 'Açıklama']] }
};

function getAnalitik_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var out = {};
  Object.keys(TABLOLAR).forEach(function (k) { out[k] = readTablo_(ss, TABLOLAR[k]); });
  return {
    hedefler: out.hedefler, durum: out.durum, kn: out.kn, kesintisiz: out.kesintisiz, kv: out.kv, test: out.test, kara: out.kara,
    derece: { etiketler: out.etiketler, css: out.css },
    sezon: out.sezon, model: out.model, bolge: out.bolge, bilgi: out.bilgi,
    alindi: Date.now()
  };
}

/** Şemaya göre görünen değerleri okur; boş ve "Henüz kayıt yok" satırları atılır; en yeni SON_SATIR satır. */
function readTablo_(ss, spec) {
  var sheet = null;
  for (var i = 0; i < spec.sayfa.length && !sheet; i++) sheet = sheetByName_(ss, spec.sayfa[i]);
  if (!sheet) return [];
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow < 2 || !lastCol) return [];
  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var disp = sheet.getRange(2, 1, lastRow - 1, lastCol).getDisplayValues();
  var cols = spec.alanlar.map(function (a) { return colN_(headers, a[1], a[2] || 1); });
  var rows = [];
  disp.forEach(function (row) {
    var o = {};
    var dolu = false;
    spec.alanlar.forEach(function (a, j) {
      var v = cols[j] >= 0 ? String(row[cols[j]] == null ? '' : row[cols[j]]).trim() : '';
      if (/^henüz kayıt yok$/i.test(v)) v = '';
      if (v !== '') dolu = true;
      o[a[0]] = v;
    });
    if (dolu) rows.push(o);
  });
  return rows.length > SON_SATIR ? rows.slice(rows.length - SON_SATIR) : rows;
}

/** Başlığa göre n'inci sütun (aynı başlık yan yana tablolarda tekrarlanabilir); yoksa -1. */
function colN_(headers, header, n) {
  var k = normalize_(header);
  var say = 0;
  for (var i = 0; i < headers.length; i++) {
    if (normalize_(headers[i]) === k && ++say === n) return i;
  }
  return -1;
}

// ---------------------------------------------------------------------------
// getRaporlar (13.15): yeni rapor sayfaları (Bugün, Haftalık, Gelişim, Vücut, Faz karnesi, Yarış ve yıllar)
// ---------------------------------------------------------------------------

// hesap blokları. capa: [başlık, sağındaki başlık]; alanlar: [alan, başlık, tür]. İlk alan boşsa satır atlanır.
// Tür: t tarih (YYYY-AA-GG), n sayı, g gün kesri → saniye, m görünen metin.
var BLOKLAR = {
  takvim: { capa: ['Takvim başı', 'Takvim sonu'], alanlar: [['bas', 'Takvim başı', 't'], ['son', 'Takvim sonu', 't'], ['ne', 'Ne', 'm'], ['tip', 'Tip', 'm']] },
  fazlar: { capa: ['Sezon', 'Faz'], alanlar: [['faz', 'Faz', 'm'], ['bas', 'Başı', 't'], ['son', 'Sonu', 't'], ['ad', 'Ad', 'm'], ['haftalik', 'Haftalık', 'm']] },
  karaGun: { capa: ['Kara günleri', 'Tarih'], alanlar: [['tarih', 'Kara günleri', 't']] },
  gunler: { capa: ['Tarih', 'Mesafe'], alanlar: [['tarih', 'Tarih', 't'], ['m', 'Mesafe', 'n'], ['rpe', 'RPE', 'n'], ['sn', 'Süre sn', 'n'], ['omuz', 'Sağ omuz', 'n'], ['kalca', 'Kalça', 'n'], ['diz', 'Sağ diz', 'n'], ['not', 'Not', 'm']] },
  kn: { capa: ['KN Tarih', 'Tekrar'], alanlar: seriAlan_('KN Tarih') },
  kv: { capa: ['KV Tarih', 'Tekrar'], alanlar: seriAlan_('KV Tarih') },
  at: { capa: ['AT Tarih', 'Tekrar'], alanlar: seriAlan_('AT Tarih') },
  seri: { capa: ['Seri', 'm ilk 3'], alanlar: [['ad', 'Seri', 'm'], ['m0', 'm ilk 3', 'n'], ['m1', 'm son 3', 'n'], ['t0', 'tempo ilk 3', 'n'], ['t1', 'tempo son 3', 'n'], ['k0', 'kulaç ilk 3', 'n'], ['k1', 'kulaç son 3', 'n'], ['n0', 'nabız ilk 3', 'n'], ['n1', 'nabız son 3', 'n']] },
  donem: { capa: ['Dönem', 'Başı'], alanlar: [['ad', 'Dönem', 'm'], ['bas', 'Başı', 't'], ['son', 'Sonu', 't'], ['km', 'km', 'n'], ['yuzme', 'Yüzme', 'n'], ['kara', 'Kara', 'n'], ['rpe', 'RPE', 'n'], ['kmhf', 'km/hf', 'n'], ['yuzmehf', 'Yüzme/hf', 'n'], ['ara', 'En uzun ara', 'n']] },
  hafta: { capa: ['Hafta', 'Biten hafta'], alanlar: [['hafta', 'Hafta', 'm'], ['biten', 'Biten hafta', 'n'], ['bu', 'Bu hafta', 'n'], ['alt', 'Hedef alt', 'n'], ['ust', 'Hedef üst', 'n'], ['planli', 'e.Planlı', 'm'], ['hafif', 'Hafif hafta', 'n']] },
  siddet: { capa: ['Şiddet', 'Hedef %'], alanlar: [['ad', 'Şiddet', 'm'], ['hedef', 'Hedef %', 'n'], ['gercek', 'Gerçek %', 'n']] },
  etiket: { capa: ['Etiket', 'Son tarih'], alanlar: [['ad', 'Etiket', 'm'], ['tarih', 'Son tarih', 't'], ['gun', 'Gün', 'n']] },
  fazOzet: { capa: ['Faz', 'Yüzme'], alanlar: [['faz', 'Faz', 'm'], ['yuzme', 'Yüzme', 'n'], ['km', 'km', 'n'], ['mdk', 'm/dk', 'n'], ['teknik', 'Teknik', 'n'], ['kara', 'Kara', 'n']] },
  css: { capa: ['Test', 'Yöntem'], alanlar: [['tarih', 'Test', 't'], ['yontem', 'Yöntem', 'm'], ['sn', 'CSS sn', 'n'], ['kalan', 'Kalan gün', 'n']] },
  anaSet: { capa: ['Ana set', 'Tarih'], alanlar: [['ad', 'Ana set', 'm'], ['tarih', 'Tarih', 't'], ['etiket', 'Etiket', 'm'], ['set', 'Set', 'm'], ['tempo', 'Tempo', 'n'], ['kulac', 'Kulaç', 'n'], ['nabiz', 'Nabız', 'n']] },
  isik: { capa: ['Işık', 'Durum'], alanlar: [['ad', 'Işık', 'm'], ['durum', 'Durum', 'm'], ['neden', 'Neden', 'm'], ['cumle', 'Cümle', 'm']] },
  sirada: { capa: ['Sırada', 'Tarih'], alanlar: [['bas', 'Sırada', 't'], ['tarih', 'Tarih', 'm'], ['ne', 'Ne', 'm'], ['m', 'Metre', 'n']] },
  olcut: { capa: ['Ölçüt', 'Eşik'], alanlar: [['ad', 'Ölçüt', 'm'], ['esik', 'Eşik', 'm'], ['gercek', 'Gerçek', 'm'], ['hukum', 'Hüküm', 'm']] },
  secim: { capa: ['Seçilen faz', 'Başı'], alanlar: [['faz', 'Seçilen faz', 'm'], ['bas', 'Başı', 't'], ['son', 'Sonu', 't']] },
  yil: { capa: ['Yıl', 'Yüzme'], alanlar: [['yil', 'Yıl', 'm'], ['yuzme', 'Yüzme', 'n'], ['km', 'km', 'n'], ['kmhf', 'km/hf', 'n'], ['yuzmehf', 'Yüzme/hf', 'n'], ['ortm', 'Ort. m', 'n'], ['enuzun', 'En uzun', 'n'], ['saat', 'Saat', 'n'], ['ara14', '14+ ara', 'n'], ['t800', '800', 'g']] }
};
function seriAlan_(capa) {
  return [['tarih', capa, 't'], ['tekrar', 'Tekrar', 'n'], ['m', 'Mesafe', 'n'], ['tempo', 'Tempo', 'n'], ['kulac', 'Kulaç', 'n'], ['nabiz', 'Nabız', 'n'], ['hedef', 'Hedef tempo', 'n']];
}

// hesap Ayar / Değer satırları: [alan, ad, tür]
var AYARLAR = [['bugun', 'Bugün', 't'], ['sezon', 'Sezon', 'm'], ['faz', 'Faz', 'm'], ['fazBas', 'Faz başı', 't'], ['fazSon', 'Faz sonu', 't'], ['fazAd', 'Faz adı', 'm'],
  ['kmAlt', 'Haftalık km, alt', 'n'], ['kmUst', 'Haftalık km, üst', 'n'], ['nabizSapma', 'Şüpheli nabız sapması', 'n'], ['yaris', 'Yarış tarihi (yaklaşık)', 't'], ['kiyasYil', 'Kıyas yılı', 'm'],
  ['genelIyi', 'Genel % hedefi, iyi akıntı', 'n'], ['genelNormal', 'Genel % hedefi, normal', 'n'], ['genelZayif', 'Genel % hedefi, zayıf', 'n']];

// Rapor sayfaları: 3. satırdaki hüküm cümlesi ve yalnız sayfada bulunan tablolar (bölüm adı, başlık satırında geçen sözcük).
var RAPOR_SAYFA = { bugun: 'Bugün', hafta: 'Haftalık', gelisim: 'Gelişim', vucut: 'Vücut', faz: 'Faz karnesi', yaris: 'Yarış ve yıllar' };
var BOLUMLER = {
  son28: ['hafta', 'Son 28 gün', 'Son 28'], koruyan: ['vucut', 'Omzu koruyan', 'Gerçek'], bogaz: ['yaris', 'Boğaziçi ·', 'Akıntı'],
  digerYaris: ['yaris', 'Diğer açık su', 'Yarış'], aylik: ['yaris', 'Aylık km', 'Ay']
};

function getRaporlar_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var tz = ss.getSpreadsheetTimeZone();
  var out = { ayar: {}, hukum: {}, alindi: Date.now() };
  var hesap = sheetByName_(ss, 'hesap');
  var v = hesap && hesap.getLastRow() > 1 ? hesap.getRange(1, 1, hesap.getLastRow(), hesap.getLastColumn()).getValues() : [[]];
  var d = v.length > 1 ? hesap.getRange(1, 1, v.length, v[0].length).getDisplayValues() : [[]];
  var head = v[0].map(normalize_);
  Object.keys(BLOKLAR).forEach(function (k) { out[k] = blok_(v, d, head, BLOKLAR[k], tz); });
  var ia = capaBul_(head, 'Ayar', 'Değer');
  AYARLAR.forEach(function (a) {
    out.ayar[a[0]] = null;
    for (var r = 1; ia >= 0 && r < v.length; r++) {
      if (normalize_(v[r][ia]) === normalize_(a[1])) { out.ayar[a[0]] = deger_(v[r][ia + 1], d[r][ia + 1], a[2], tz); break; }
    }
  });
  var sayfa = {};
  Object.keys(RAPOR_SAYFA).forEach(function (k) {
    var s = sheetByName_(ss, RAPOR_SAYFA[k]);
    sayfa[k] = s && s.getLastRow() ? s.getRange(1, 1, s.getLastRow(), s.getLastColumn()).getDisplayValues() : [];
    out.hukum[k] = sayfa[k].length > 2 ? String(sayfa[k][2][1] || '').trim() : '';
  });
  Object.keys(BOLUMLER).forEach(function (k) { out[k] = bolum_(sayfa[BOLUMLER[k][0]], BOLUMLER[k][1], BOLUMLER[k][2]); });
  // Boğaziçi yarışları (hesap'ta aynı başlıklı iki blok var; ilki Boğaziçi), günlük metre, sezon setleri, aletsiz dereceler
  out.yarislar = blok_(v, d, head, { capa: ['Sene', 'Tarih'], alanlar: [['tarih', 'Tarih', 't'], ['genel', 'Genel %', 'm']] }, tz);
  out.yuzmeler = sayfaOku_(ss, 'seans', [['tarih', 'Tarih', 't'], ['m', 'Mesafe', 'n'], ['tur', 'Tür', 'm']], tz)
    .filter(function (x) { return x.tarih && x.m > 0 && normalize_(x.tur) === normalize_('Yüzme'); })
    .map(function (x) { return [x.tarih, x.m]; }).sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });
  out.setler = sayfaOku_(ss, 'set', [['tarih', 'Tarih', 't'], ['blok', 'Blok', 'm'], ['tekrar', 'Tekrar', 'n'], ['m', 'Mesafe', 'n'], ['stil', 'Stil', 'm'], ['tur', 'Tür', 'm'],
    ['alet', 'Alet', 'm'], ['sn', 'Gerçek sn', 'n'], ['etiket', 'Etiket', 'm'], ['top', 'Metre', 'n'], ['grup', 'Grup', 'm'], ['sezon', 'Sezon', 'm']], tz)
    .filter(function (x) { return x.tarih && out.ayar.sezon && x.sezon === out.ayar.sezon; })
    .map(function (x) { delete x.sezon; return x; });
  out.dereceler = sayfaOku_(ss, 'derece', [['tarih', 'Tarih', 't'], ['m', 'Mesafe', 'n'], ['stil', 'Stil', 'm'], ['alet', 'Alet', 'm'], ['sn', 'Gerçek', 'g']], tz)
    .filter(function (x) { return x.tarih && x.m > 0 && x.sn > 0 && x.stil === 'FR' && (!x.alet || x.alet === 'PB') && x.sn / x.m > 0.6 && x.sn / x.m < 2.4; })
    .map(function (x) { return [x.tarih, x.m, x.sn, x.alet]; });
  out.haftaNot = hucre_(sayfa.hafta, function (x) { return x.indexOf('Sıradaki') === 0; });
  out.fazOneri = hucre_(sayfa.faz, function (x) { return /· öneri$/.test(x); }).replace(/\s*· öneri$/, '');
  return out;
}

/** Sayfayı başlıklarıyla okur: tekrarlanan başlıkta ilk sütun geçerlidir; hepsi boş satır atlanır. */
function sayfaOku_(ss, ad, alanlar, tz) {
  var s = sheetByName_(ss, ad);
  if (!s || s.getLastRow() < 2) return [];
  var a = s.getRange(1, 1, s.getLastRow(), s.getLastColumn());
  var v = a.getValues(), d = a.getDisplayValues();
  var head = v[0].map(normalize_);
  var cols = alanlar.map(function (x) { return head.indexOf(normalize_(x[1])); });
  var rows = [];
  for (var r = 1; r < v.length; r++) {
    if (cols[0] < 0 || String(d[r][cols[0]]).trim() === '') continue;
    var o = {};
    alanlar.forEach(function (x, j) { o[x[0]] = cols[j] < 0 ? null : deger_(v[r][cols[j]], d[r][cols[j]], x[2], tz); });
    rows.push(o);
  }
  return rows;
}

function capaBul_(head, a, b) {
  a = normalize_(a); b = normalize_(b);
  for (var i = 0; i < head.length; i++) if (head[i] === a && head[i + 1] === b) return i;
  return -1;
}

/** Bloğu okur: sütunlar çapadan sağa, ilk boş başlığa kadar aranır. */
function blok_(v, d, head, spec, tz) {
  var i0 = capaBul_(head, spec.capa[0], spec.capa[1]);
  if (i0 < 0) return [];
  var cols = spec.alanlar.map(function (a) {
    var k = normalize_(a[1]);
    for (var c = i0; c < head.length && head[c] !== ''; c++) if (head[c] === k) return c;
    return -1;
  });
  var rows = [];
  for (var r = 1; r < v.length; r++) {
    if (cols[0] < 0 || String(d[r][cols[0]]).trim() === '') continue;
    var o = {};
    spec.alanlar.forEach(function (a, j) { o[a[0]] = cols[j] < 0 ? null : deger_(v[r][cols[j]], d[r][cols[j]], a[2], tz); });
    rows.push(o);
  }
  return rows;
}

/** Hücre → türüne göre değer. Sayı sütunu yanlışlıkla tarih/süre biçimliyse gelen Date yeniden sayıya çevrilir. */
function deger_(x, goster, tur, tz) {
  if (tur === 'm') return String(goster == null ? '' : goster).trim();
  if (x === '' || x == null) return null;
  var tarihMi = Object.prototype.toString.call(x) === '[object Date]';
  var seri = tarihMi ? seriNo_(x, tz) : (typeof x === 'number' ? x : null);
  if (tarihMi && tur === 'n' && seri != null) seri = Math.round(seri * 10) / 10; // 1900 öncesi saat dilimi kayması (saniyeler)
  if (tur === 't') {
    if (seri != null) return seri > 0 ? new Date(Date.UTC(1899, 11, 30) + Math.floor(seri + 0.01) * 864e5).toISOString().slice(0, 10) : null;
    var m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(String(x).trim());
    return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : null;
  }
  var saat = tur === 'g' && seri == null ? /^(\d+):(\d{2}):(\d{2}(?:[.,]\d+)?)$/.exec(String(x).trim()) : null;
  if (saat) return Math.round((saat[1] * 3600 + saat[2] * 60 + Number(saat[3].replace(',', '.'))) * 10) / 10;
  if (seri == null) {
    var n = Number(String(x).trim().replace(',', '.'));
    return String(x).trim() !== '' && isFinite(n) ? n : null;
  }
  return tur === 'g' ? Math.round(seri * 864000) / 10 : Math.round(seri * 1000) / 1000;
}

/** Date → tablo seri numarası (30.12.1899 = 0). */
function seriNo_(x, tz) {
  var m = /^(\d+)-(\d+)-(\d+)(?: (\d+):(\d+):(\d+))?/.exec(Utilities.formatDate(x, tz, 'yyyy-MM-dd HH:mm:ss'));
  if (!m) return null;
  return (Date.UTC(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) + ((x.getTime() % 1000) + 1000) % 1000 - Date.UTC(1899, 11, 30)) / 864e5;
}

/** Rapor sayfasında adı verilen bölümün tablosu: ilk satır başlıklar; satırlar B sütunu boşalana kadar. */
function bolum_(disp, ad, sozcuk) {
  var i = 0;
  while (i < disp.length && String(disp[i][1]).trim().indexOf(ad) !== 0) i++;
  var h = i + 1;
  while (h < disp.length && h <= i + 5 && !disp[h].some(function (x) { return String(x).trim() === sozcuk; })) h++;
  if (h >= disp.length || h > i + 5) return [];
  var cols = [1];
  disp[h].forEach(function (x, c) { if (c > 1 && String(x).trim() !== '') cols.push(c); });
  var rows = [];
  for (var r = h; r < disp.length && (r === h || String(disp[r][1]).trim() !== ''); r++) {
    var satir = cols.map(function (c) { return String(disp[r][c]).replace(/\s+/g, ' ').trim(); });
    if (r > h && satir.slice(1).join('') === '') break; // tablonun altındaki açıklama satırı
    rows.push(satir);
  }
  return rows;
}

function hucre_(disp, kosul) {
  for (var r = 0; r < disp.length; r++) for (var c = 0; c < disp[r].length; c++) {
    var x = String(disp[r][c]).trim();
    if (kosul(x)) return x;
  }
  return '';
}

/** Sayfa adı büyük/küçük harf ve Türkçe karakter farkına bakmadan bulunur. */
function sheetByName_(ss, name) {
  var s = ss.getSheetByName(name);
  if (s) return s;
  var k = normalize_(name);
  var all = ss.getSheets();
  for (var i = 0; i < all.length; i++) if (normalize_(all[i].getName()) === k) return all[i];
  return null;
}

// ---------------------------------------------------------------------------
// Yardımcılar (idmanRef.gs / idmanKutuphane.gs ile aynı)
// ---------------------------------------------------------------------------

function normalize_(s) {
  return String(s == null ? '' : s)
    .trim()
    .replace(/İ/g, 'i').replace(/I/g, 'i').replace(/ı/g, 'i')
    .toLowerCase()
    .replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u')
    .replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/â/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u')
    .replace(/\s+/g, ' ');
}

function checkToken_(token) {
  var expected = PropertiesService.getScriptProperties().getProperty(TOKEN_PROPERTY);
  if (!expected || typeof token !== 'string' || token.length !== expected.length) return false;
  var diff = 0;
  for (var i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ token.charCodeAt(i);
  return diff === 0;
}

function ok_(data) {
  return { ok: true, data: data };
}

function fail_(code, message) {
  return { ok: false, error: code, message: message };
}

function reply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
