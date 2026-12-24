// "idman Analitik" tablosunun örnek sayfaları (başlıklar gerçek düzende, değerler uydurmadır: depoya gerçek idman verisi konmaz) — betik ve uçtan uca testler.
const { Sheet } = require('./fakegas.cjs');

function analitikSheets() {
  return {
    Hedefler: new Sheet('Hedefler', ['Hedef', 'Eşik', 'Güncel', 'Durum', 'Açıklama'], [
      ['Fren', 'MSI < 1 · KN-1 kulaç < 16,3', 'MSI 0,0 · kulaç 15,3', '✓', 'MSI bu hafta; kulaç son KN'],
      ['1 · Yüzme seansı', '≥ 30 / 12 hafta · ara ≤ 14 gün', '8 seans · gereken 7,4 · en uzun ara 5 gün', '✓ yolunda', 'Faz-1 başından bugüne'],
      ['2 · Kara seansı', 'Her hafta ≥ 1 ev seansı', '1/2 hafta · bu hafta 0', '✗', 'Biten haftalar sayılır'],
      ['3 · Kontrol Noktası -1', 'Ort. nabız < 149 · kulaç ≤ 15,2', 'son 4 ort 148,7 / 15,2 · son 144 / 15,3', '✓', 'Eşik W7-W9'],
      ['4 · Eşik+Hız payı', '≤ %9', 'faz %6,0 · bu hafta %8,0', '✓', 'Km ağırlıklı'],
      ['5 · CSS', '≤ 123 (25.12)', '–', 'bekliyor', '06.11 ara ölçüm'],
      ['5 · Barfiks ortalama', '≥ 10', 'test 9,7', 'bekliyor', 'Yalnız Barfiks etiketli max test sayılır'],
      ['Kilometre taşı · Kesintisiz', '40 dk', '35,3 dk', 'bekliyor', 'En uzun kesintisiz'],
      ['İptal kuralı', 'CSS ≥ 125 VE T30 ≥ 2:06', 'CSS – · T30 –', 'bekliyor', '25.12 testinden sonra geçerli'],
    ]),
    durum: new Sheet('durum', ['Hafta', 'Başlangıç', 'Tip', 'Yüzme seans', 'En uzun ara (gün)', 'Kara seans', 'Ev seansı', 'Eşik+Hız %', 'MSI max', 'km', 'Fren'], [
      ['5', '28.09.2026', 'Giriş', '2', '2', '1', '1', '0,00%', '0,0', '5,1', ''],
      ['6', '05.10.2026', 'Giriş', '3', '4', '1', '1', '9,09%', '0,0', '6,2', ''],
      ['7', '12.10.2026', 'Yük', '2', '4', '0', '0', '7,41%', '0,0', '5,8', ''],
      ['8', '19.10.2026', 'Yük', '3', '4', '1', '1', '2,78%', '0,0', '7,0', ''],
      ['9', '26.10.2026', 'Yük', '3', '5', '0', '0', '8,00%', '0,0', '7,4', ''],
    ]),
    KN: new Sheet('KN', ['Tarih', 'Ara (gün)', 'KN-1 süre', 'KN-1 max nabız', 'KN-1 ort nabız', 'KN-1 Δ max', 'KN-1 Δ ort', 'KN-1 kulaç', 'KN-2 süre', 'KN-2 max nabız', 'KN-2 ort nabız', 'KN-2 Δ max', 'KN-2 Δ ort', 'KN-2 kulaç', 'KN-3 süre', 'KN-3 max nabız', 'KN-3 ort nabız', 'KN-3 Δ max', 'KN-3 Δ ort', 'KN-3 kulaç', 'Seans RPE', 'Seans MSI'], [
      ['13.10.2026', '4', '5:02', '164', '150', '0', '0', '15,3', '4:51', '167', '160', '0', '0', '15,5', '4:38', '171', '161', '0', '0', '16,4', '8,0', '0,0'],
      ['20.10.2026', '4', '5:01', '170', '152', '+6', '+2', '15,0', '4:54', '168', '160', '+1', '0', '14,9', '4:38', '173', '144', '+2', '-17', '15,4', '7,0', '0,0'],
      ['27.10.2026', '5', '5:01', '166', '144', '+2', '-6', '15,3', '4:48', '162', '148', '-5', '-12', '15,3', '4:39', '168', '146', '-3', '-15', '15,1', '8,0', '0,0'],
    ]),
    Kesintisiz: new Sheet('Kesintisiz', ['Tarih', 'Ara (gün)', 'Mesafe', 'Süre', 'Gerçek tempo', 'Hedef tempo', 'Fark (sn/100)', 'Max nabız', 'Ort nabız', 'Max−Ort', 'Δ max', 'Δ ort', 'Kulaç', 'Seans RPE', 'Seans MSI', 'Not'], [
      ['30.09.2026', '', '1000', '0:20:31', '2:15', '2:18', '-2,9', '176', '165', '11', '0', '0', '16,9', '7,0', '0,0', 'ORT_NABIZ: 165'],
      ['06.10.2026', '4', '1200', '0:25:36', '2:18', '2:15', '3,0', '175', '160', '15', '-1', '-5', '16,7', '7,0', '0,0', ''],
      ['16.10.2026', '3', '1600', '0:34:33', '2:17', '2:20', '-2,9', '167', '136', '31', '-9', '-29', '15,3', '7,0', '0,0', ''],
      ['22.10.2026', '1', '1600', '0:34:36', '2:17', '2:20', '-2,8', '164', '151', '13', '-12', '-14', '15,4', '8,0', '0,0', ''],
      ['30.10.2026', '2', '1600', '0:35:19', '2:20', '2:20', '0,0', '151', '130', '21', '-25', '-35', '15,3', '7,0', '0,0', ''],
    ]),
    KV: new Sheet('KV', ['Tarih', 'Ara (gün)', 'Set', 'Hedef tempo', 'Gerçek tempo', 'Fark (sn/100)', 'Kulaç', 'Max nabız', 'Ort nabız', 'Max−Ort', 'Δ max', 'Δ ort', 'SWOLF', 'Δ SWOLF', 'Seans RPE', 'Seans MSI', 'Not'], [
      ['21.10.2026', '1', '12×100', '2:25', '2:17', '-8,4', '15,0', '157', '147', '10', '0', '0', '47,2', '0', '6,0', '0,0', ''],
      ['28.10.2026', '1', '8×150', '2:18', '2:17', '-1,0', '15,0', '157', '135', '22', '0', '-12', '47,3', '+0,1', '8,0', '0,0', ''],
    ]),
    Test: new Sheet('Test', ['Tarih', 'Etiket', 'Mesafe', 'Süre', 'Tempo', 'Max nabız', 'Ort nabız', 'Kulaç', 'Δ süre (sn, önceki teste göre)', 'CSS (sn/100)', 'Δ CSS', 'Seans MSI', 'Not'], [
      ['Henüz kayıt yok', 'Henüz kayıt yok', 'Henüz kayıt yok', 'Henüz kayıt yok', 'Henüz kayıt yok', 'Henüz kayıt yok', 'Henüz kayıt yok', 'Henüz kayıt yok', 'Henüz kayıt yok', 'Henüz kayıt yok', 'Henüz kayıt yok', '', 'Henüz kayıt yok'],
    ]),
    Kara: new Sheet('Kara', ['Tarih', 'Yer', 'Süre', 'Seans RPE', 'Seans MSI', 'Barfiks setleri', 'Barfiks ort', 'Δ ort (ilk)', 'Barfiks toplam', 'Barfiks RPE', 'Test'], [
      ['04.10.2026', '', '', '', '0,0', '8-6-4', '6,0', '0', '18', '9,5', 'Max test'],
      ['10.10.2026', '', '', '', '0,0', '9-8-8', '8,3', '+2,3', '25', '9,5', 'Max test'],
      ['25.10.2026', 'Ev', '1:19:06', '8,0', '0,0', '8-8-8', '8,0', '+2,0', '24', '9,0', ''],
    ]),
    // derece: yan yana üç tablo (etkinlik listesi A:G, etiket özeti J:R, CSS geçmişi T:X); "Etiket", "Alet" ve "Tarih" başlıkları tekrarlanır
    derece: new Sheet('derece', ['Tarih', 'Etiket', 'Mesafe', 'Stil', 'Alet', 'Gerçek', 'Tempo /100', '', '', 'Etiket', 'Alet', 'Sayı', 'En iyi', 'En iyi tarih', 'Son', 'Son tarih', 'İlk', 'İlk tarih', '', 'Tarih', 'Yöntem', 'Girdi', 'CSS /100', 'Not'], [
      ['09.10.2026', 'CSS 400', '400', 'FR', '', '0:08:32.0', '0:02:00.5', '', '', 'CSS 400', '', '5', '0:08:05.0', '26.05.2022', '0:08:32.0', '09.10.2026', '0:08:19.0', '12.05.2022', '', '09.10.2026', 'İki mesafe', '400 + 200', '2:16.4', ''],
      ['09.10.2026', 'CSS 200', '200', 'FR', '', '0:04:07.3', '0:01:54.7', '', '', 'CSS 200', '', '3', '0:04:02.0', '12.05.2022', '0:04:07.3', '09.10.2026', '0:04:02.0', '12.05.2022', '', '20.08.2026', 'T30', '1500 m / 33:03', '2:12.3', 'tahmini'],
      ['20.08.2026', 'T30', '1500', 'FR', '', '0:30:43.0', '0:02:02.9', '', '', 'Derece 100', '', '30', '0:01:44.0', '15.12.2022', '0:01:57.0', '21.04.2026', '0:01:55.0', '25.07.2022', '', '26.05.2026', 'T30', '1450 m / 33:30', '2:14.0', 'tahmini'],
    ]),
    sezon: new Sheet('sezon', ['Sezon', 'Seans', 'Km', 'İlk', 'Son', 'Hafta', 'Seans/hafta', 'Ort. seans m', '14+ gün ara', 'MS payı', 'Aerobik Taban', 'Sürat', 'Derece', 'BT', 'Hız Merdiveni', 'CSS', 'MS Gerçek dolu'], [
      ['2024', '98', '380,2', '04.01.2024', '26.12.2024', '52', '1,88', '4093', '3', '42%', '2', '48', '84', '39', '42', '0', '22%'],
      ['2025', '31', '98,4', '03.01.2025', '31.07.2025', '31', '1,00', '3671', '3', '37%', '0', '21', '37', '3', '6', '0', '30%'],
      ['2026', '73', '205,3', '07.01.2026', '21.08.2026', '33', '2,21', '3166', '1', '51%', '1', '22', '28', '0', '0', '2', '94%'],
      ['26-27', '13', '31', '30.09.2026', '30.10.2026', '5', '2,60', '2385', '0', '52%', '4', '0', '0', '0', '0', '2', '100%'],
    ]),
    model: new Sheet('model', ['Dönem', 'Başlangıç', 'Bitiş', 'Hafta', 'Seans', 'Seans/hafta', 'Km/hafta', 'Ort. seans m', 'MS payı', 'Aerobik Taban', 'T (süreli)', 'Sürat', 'Derece', 'BT', 'Hız Merdiveni', 'CSS testi', '14+ gün ara'], [
      ['800 aletsiz en iyi (16:20, 01.06.2022) öncesi 12 hf', '09.03.2022', '31.05.2022', '12', '29', '2,42', '8,8', '3838', '51%', '1', '0', '38', '0', '0', '0', '8', '0'],
      ['26-27 sezonu (30.09\'dan bugüne)', '30.09.2026', '01.11.2026', '4,7', '13', '2,76', '6,2', '2385', '52%', '4', '0', '0', '0', '0', '0', '2', '0'],
    ]),
    bolge: new Sheet('bolge', ['Sezon', 'MS km', 'Bölgeli %', 'Kolay %', 'Orta %', 'Eşik %', 'Hız %', 'TEC %', 'Aletli %', 'Eşik+Hız %'], [
      ['2025', '39,5', '62', '1', '7', '16', '42', '21', '13', '58'],
      ['2026', '116,7', '96', '4', '5', '36', '55', '0', '0', '91'],
      ['26-27', '16,2', '100', '30', '56', '6', '7', '0', '0', '14'],
    ]),
    bilgi: new Sheet('bilgi', ['Tanım', 'Değer', 'Açıklama'], [['Bu Sene', '2026', ''], ['Bu Ay', '11', ''], ['Bu Hafta', '44', '']]),
    // ham veri sayfaları okunmaz (gizlilik ve boyut): sızarsa test yakalar
    veri: new Sheet('veri', ['Tarih', 'Not'], [['30.10.2026', 'GİZLİ-HAM-VERİ']]),
  };
}

module.exports = { analitikSheets };
