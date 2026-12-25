// idman Analitik rapor sayfaları ("hesap" + altı rapor sayfası), Raporlar ekranı testleri için.
// BÜTÜN DEĞERLER UYDURMADIR: gerçek idman, sağlık ya da yarış verisi yazılmaz (depo herkese açık).
// Gerçek tablodaki tuzaklar korunur: bloklar yan yana ve arada boş sütun var; başlıklar tekrarlanır (Faz, km, Tarih);
// bazı tarihler seri numarası; "Gün", "Kalan gün" ve "CSS sn" tarih/süre biçimli olduğundan getValues Date döndürür.
const { Sheet } = require('./fakegas.cjs');

const SIFIR = Date.UTC(1899, 11, 30);
const seri = (k) => Date.parse(`${k}T00:00:00Z`) / 864e5 - SIFIR / 864e5;
const tarihli = (n) => new Date(SIFIR + n * 864e5);
const s = (v) => ({ v, d: String(v).replace('.', ',') });
const BUGUN = '2031-03-20';
const gun = (n) => new Date(Date.parse(`${BUGUN}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const dmy = (k) => `${k.slice(8, 10)}.${k.slice(5, 7)}.${k.slice(0, 4)}`;

function bloklar() {
  // 12 yüzme: eskiden yeniye
  const yuzme = Array.from({ length: 12 }, (_, i) => gun(-44 + i * 4));
  const set = (rows) => rows.map(([g, tek, m, t, k, n, h]) => [seri(gun(g)), tek, m, s(t), s(k), n, h]);
  const H = ['Tekrar', 'Mesafe', 'Tempo', 'Kulaç', 'Nabız', 'Hedef tempo'];
  return [
    [['Ayar', 'Değer'], [
      ['Bugün', tarihli(seri(BUGUN))], ['Sezon', '30-31'], ['Faz', 'Faz-2'], ['Faz başı', seri(gun(-20))], ['Faz sonu', seri(gun(19))], ['Faz adı', 'Örnek faz'],
      ['Haftalık km, alt', s(5.5)], ['Haftalık km, üst', s(6.5)], ['Şüpheli nabız sapması', 25], ['Yarış tarihi (yaklaşık)', seri(gun(70))], ['Kıyas yılı', 2029],
      ['Genel % hedefi, iyi akıntı', 30], ['Genel % hedefi, normal', 35], ['Genel % hedefi, zayıf', 40]]],
    [['Takvim başı', 'Takvim sonu', 'Ne', 'Tip'], [[seri(gun(10)), seri(gun(16)), 'Yüzme yok (planlı)', 'ara'], [seri(gun(18)), '', 'CSS testi', 'test']]],
    [['Sezon', 'Faz', 'Başı', 'Sonu', 'Ad', 'Haftalık', 'Dağılım'], [['30-31', 'Faz-1', seri(gun(-60)), seri(gun(-21)), 'İlk faz', '4,0 - 5,0 km', ''], ['30-31', 'Faz-2', seri(gun(-20)), seri(gun(19)), 'Örnek faz', '5,5 - 6,5 km', '']]],
    [['Kara günleri'], [[seri(gun(-30))]]],
    [['Tarih', 'Mesafe', 'RPE', 'Süre sn', 'Sağ omuz', 'Kalça', 'Sağ diz', 'Not', 'Ara, gün'], yuzme.map((t, i) => [seri(t), 2000 + i * 50, 6, 3000 + i * 60, i === 3 ? 1 : i === 7 ? s(0.5) : 0, 0, i === 11 ? s(0.5) : '', i === 7 ? 'Örnek not <b>kalın</b>' : i === 11 ? 'Uydurma son not' : '', 4])],
    [['KN Tarih', ...H], set([[-40, 4, 100, 150, 15, 140, 150], [-30, 4, 100, 149, 15.2, 142, 150], [-20, 4, 100, 146.4, 15.1, 90, 145], [-10, 4, 100, 145, 14.8, 141, 145]])],
    [['KV Tarih', ...H], set([[-35, 4, 150, 152, 14, 130, 150], [-8, 2, 300, 150, 14.1, 133, 150]])],
    [['AT Tarih', ...H], set([[-25, 1, 900, 155, 16, 135, 155]])],
    [['KN gün', 'KN metre'], [[1, 2]]],
    [['Seri', 'm ilk 3', 'm son 3', 'tempo ilk 3', 'tempo son 3', 'kulaç ilk 3', 'kulaç son 3', 'nabız ilk 3', 'nabız son 3', 'Kayıt'], [['Kontrol Noktası', 100, 100, 149, 146, 15.1, 15.1, 140, 141, 4], ['Kulaç Verimi', 150, 300, 152, 150, 14, 14.1, 130, 133, 2]]],
    [['Dönem', 'Başı', 'Sonu', 'km', 'Yüzme', 'Kara', 'RPE', 'Planlı ara, gün', 'Net hafta', 'km/hf', 'Yüzme/hf', 'En uzun ara'], [
      ['Hafta', seri(gun(-3)), seri(BUGUN), s(2.5), 1, 0, 6, 0, 1, s(2.5), 1, 4], ['Ay', seri(gun(-19)), seri(BUGUN), 12.5, 5, 0, 6, 0, 2.7, 4.6, 1.9, 4], ['Faz', seri(gun(-20)), seri(BUGUN), 12.5, 5, 0, 6, 0, 3, 4.2, 1.7, 4],
      ['Sezon', seri(gun(-60)), seri(BUGUN), 27.3, 12, 1, 6, 0, 8.7, 3.1, 1.4, 4], ['Son 28 gün', seri(gun(-27)), seri(BUGUN), 17, 7, 0, 6, 0, 4, s(4.3), 1.8, 4], ['Önceki 28 gün', seri(gun(-55)), seri(gun(-28)), 10, 5, 1, 6, 0, 4, 2.5, 1.3, 4]]],
    [['Hafta', 'Biten hafta', 'Bu hafta', 'Planlı', 'Hedef alt', 'Hedef üst', 'e.Biten', 'e.Bu', 'e.Planlı', 'Hafif hafta', 'e.Hafif', 'Şiddet', 'Hedef %', 'Gerçek %'], [
      ['31.03', '', '', 1, '', '', '', '', 'ara', '', '', 'Kolay', 50, 55], ['24.03', '', '', 1, '', '', '', '', '', '', '', 'Orta', 30, 25], ['17.03', '', 2.5, '', 5.5, 6.5, '', '', '', '', '', 'Eşik', 10, 12],
      ['10.03', 6, '', '', 5.5, 6.5, '', '', '', '', '', 'Hız', 5, 3], ['03.03', '', '', '', 5.5, 6.5, '', '', '', 3.2, '', 'Teknik', 5, 5]]],
    [['Etiket', 'Son tarih', 'Gün'], [['Kontrol Noktası', seri(gun(-10)), tarihli(10)], ['Aerobik Taban', seri(gun(-25)), tarihli(25)], ['Kara idmanı', seri(gun(-50)), tarihli(50)], ['CSS testi', seri(gun(-50)), tarihli(50)]]],
    [['Faz', 'Yüzme', 'km', 'm/dk', 'Teknik', 'Kara'], [['Faz-1', 7, 14.8, 35, 0.3, 1], ['Faz-2', 5, 12.5, 36.5, 0.2, 0]]],
    [['Test', 'Yöntem', 'CSS sn', 'Kalan gün'], [[tarihli(seri(gun(-50))), '400 / 200', tarihli(141), tarihli(40)], [tarihli(seri(gun(-200))), 'T30', tarihli(144), tarihli(0)]]],
    [['Ana set', 'Tarih', 'Etiket', 'Set', 'Tempo', 'Kulaç', 'Nabız'], [['Son', seri(BUGUN), 'Kulaç Verimi', '2×300', 150, 14.1, 133], ['Önceki', seri(gun(-8)), 'Kulaç Verimi', '4×150', 152, 14, 130]]],
    [['Işık', 'Durum', 'Neden', 'Cümle'], [['Yük', '● izle', 'örnek', ''], ['Vücut', '✓ iyi', 'örnek', ''], ['Gelişim', '✓ iyi', 'örnek', ''], ['Kara', '✗ eksik', 'Faz-2: 3 haftada 0 seans · son 18.02', '']]],
    [['Sırada', 'Tarih', 'Ne', 'Metre'], [[seri(gun(2)), 'Cmt 22.03', 'Kontrol Noktası 4×100', 2100], [seri(gun(5)), '25.03', 'CSS 90 gününü dolduruyor · yeni test gerekli', 0], [seri(gun(10)), '30.03 – 05.04', 'Yüzme yok (planlı)', 0]]],
    [['Ölçüt', 'Eşik', 'Gerçek', 'Hüküm'], [['Yüzme seansı', '≥ 10', '5', '✓ yolunda'], ['En uzun ara', '≤ 14 gün', '4 gün', '✓ tuttu'], ['Eşik + Hız payı', '≤ %9', '%15', '● sınırda'], ['Kara idmanı', 'haftada ≥ 1', '3 haftada 0', '✗ tutmadı'], ['T30 temposu', '≤ 2:20', '–', '○ ölçülmedi']]],
    [['Seçilen faz', 'Başı', 'Sonu'], [['Faz-2', seri(gun(-20)), seri(gun(19))]]],
    [['Sene', 'Tarih', 'Genel %'], [[2030, seri(gun(-210)), '55%'], [2029, seri(gun(-575)), '45%']]],
    [['Sene', 'Tarih', 'Genel %'], [[2028, seri(gun(-900)), '65%']]], // aynı başlıklı ikinci blok (diğer yarışlar) okunmamalı
    [['Yıl', 'Yüzme', 'km', 'km/hf', 'Yüzme/hf', 'Ort. m', 'En uzun', 'Saat', '14+ ara', '800'], [[2031, 20, 44, 4, 1.8, 2200, 2550, 18, 0, tarihli(1100 / 86400)], [2030, 60, 150, 2.9, 1.2, 2500, 4000, 60, 2, ''], [2029, 90, 260, 5, 1.7, 2900, 5000, 105, 1, tarihli(1050 / 86400)]]],
  ];
}

function hesap(list = bloklar()) {
  const boy = Math.max(...list.map((b) => b[1].length));
  const satirlar = Array.from({ length: boy + 1 }, () => []);
  list.forEach(([bas, rows], i) => {
    if (i) satirlar.forEach((r) => r.push(''));
    satirlar.forEach((r, k) => { const src = k ? rows[k - 1] : bas; bas.forEach((_, c) => r.push(src && src[c] !== undefined ? src[c] : '')); });
  });
  return new Sheet('hesap', satirlar[0], satirlar.slice(1));
}

/** Rapor sayfası: A boş, B1 başlık, B3 hüküm; ek satırlar B'den başlar. */
function sayfa(ad, hukum, ek = []) {
  const w = 10;
  const satir = (r = []) => Array.from({ length: w }, (_, i) => (i && r[i - 1] !== undefined ? r[i - 1] : ''));
  return new Sheet(ad, satir([ad]), [satir(), satir([hukum]), satir(), ...ek.map(satir)]);
}

/** seans, set, derece: bloklardaki 12 yüzmeyle uyumlu, uydurma. */
function hamSayfalar() {
  const g = (i) => gun(-44 + i * 4);
  const seans = Array.from({ length: 12 }, (_, i) => [seri(g(i)), 2000 + i * 50, 'Yüzme']);
  const eski = Array.from({ length: 90 }, (_, i) => [seri(gun(-1400 + i * 14)), 1800 + (i % 5) * 100, 'Yüzme']);
  const set = (n, blok, tek, m, stil, tur, alet, sn, grup, sezon = '30-31') => [seri(gun(n)), blok, tek, m, stil, tur, alet, sn, '', tek * m, grup, sezon];
  return {
    seans: new Sheet('seans', ['Tarih', 'Mesafe', 'Tür'], [...eski, ...seans, [seri(gun(-30)), 9999, 'Kara']]),
    set: new Sheet('set', ['Tarih', 'Blok', 'Tekrar', 'Mesafe', 'Stil', 'Tür', 'Alet', 'Gerçek sn', 'Etiket', 'Metre', 'Grup', 'Sezon'], [
      set(-8, 'WU', 1, 200, 'FR', 'Swim', '', 320, 'Kolay'), set(-8, 'PS', 4, 50, 'FR', 'Drill', 'Snorkel, <u>x', 90, 'TEC'), set(-8, 'MS', 2, 300, 'FR', 'Swim', '', 450, 'Orta'), set(-8, 'CD', 1, 100, 'BK', 'Swim', '', '', 'Kolay'),
      set(-24, 'MS', 1, 900, 'FR', 'Swim', '', 1500, 'Orta'), set(-20, 'MS', 1, 1500, 'FR', 'Pull', 'PB', 2400, 'Orta'), set(-500, 'MS', 1, 3000, 'FR', 'Swim', '', 5000, 'Orta', '28-29')]),
    derece: new Sheet('derece', ['Tarih', 'Mesafe', 'Stil', 'Alet', 'Gerçek'], [
      [seri(gun(-50)), 200, 'FR', '', tarihli(250.5 / 86400)], [seri(gun(-50)), 400, 'FR', '', '0:09:00,0'], [seri(gun(-600)), 400, 'FR', '', '0:08:40,0'], [seri(gun(-600)), 2500, 'FR', '', '0:55:00,0'],
      [seri(gun(-230)), 2600, 'FR', 'PB', '1:01:00,0'], [seri(gun(-600)), 100, 'BK', '', '0:02:00,0'], [seri(gun(-600)), 100, 'FR', 'Finn', '0:01:10,0'], [seri(gun(-600)), 100, 'FR', '', '0:00:20,0']]),
  };
}

function raporSheets() {
  return {
    ...hamSayfalar(),
    hesap: hesap(),
    Bugün: sayfa('Bugün', 'Örnek hüküm: yük bandın altında.'),
    Haftalık: sayfa('Haftalık', 'Örnek hafta hükmü.', [['Son 28 gün'], ['', 'Son 28', 'Önceki 28', 'Hedef', 'Durum'], ['km / hafta', '4,3', '2,5', '5,5–6,5', '● altında'], ['Kara / hafta', '0,0', '0,3', '≥ 1', '✗ eksik'], ['Sıradaki 2.100 m yüzülürse bugünün ortalaması 4,8 km/hf olur.']]),
    Gelişim: sayfa('Gelişim', 'Örnek gelişim hükmü.'),
    Vücut: sayfa('Vücut', 'Örnek vücut hükmü.', [['Omzu koruyan işler'], ['', 'Gerçek', 'Hedef'], ['Kara, bu faz', '3 haftada 0', 'haftada 1']]),
    'Faz karnesi': sayfa('Faz karnesi', 'Örnek faz hükmü.', [['Sonraki faz'], ['', 'aynen devam · öneri']]),
    'Yarış ve yıllar': sayfa('Yarış ve yıllar', 'Örnek yarış hükmü.', [
      ['Boğaziçi · bütün yarışlar'], ['Yıl', 'Süre', 'Kaz. oranı', 'Kategori sırası', 'Kat%', 'Gen%', 'Akıntı'], ['2030', '1:23:45', '1,90', '50 / 100', '%50', '%55', 'zayıf'], ['2029', '1:11:11', '1,80', '40 / 100', '%40', '%45', 'iyi'], [''],
      ['Diğer açık su yarışları'], ['Yıl', 'Yarış', 'Süre', 'Kat%', 'Gen%'], ['2028', 'Örnek Yarış · 2 km', '0:44:44', '%60', '%65'], [''],
      ['Aylık km'], ['Ay', '2031', '2030', '2029'], ['Mar', '12,5', '10', '30,2'], ['Şub', '14,8', '·', '20']]),
    // ham veri sayfaları okunmaz: sızarsa test yakalar
    veri: new Sheet('veri', ['Tarih', 'Not'], [[dmy(BUGUN), 'GİZLİ-HAM-VERİ']]),
  };
}

module.exports = { raporSheets, hesap, bloklar, BUGUN, gun };
