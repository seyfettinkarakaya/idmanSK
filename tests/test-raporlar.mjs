// raporlar.js (13.15): model ve ekran metni. Değerler uydurmadır.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as R from '../raporlar.js';

const req = createRequire(import.meta.url);
const { makeEnv } = req('./fakegas.cjs');
const { raporSheets, gun } = req('./rapor-ornek.cjs');
const veri = (sh = raporSheets()) => makeEnv(sh, 's', 'idmanAnalitik.gs', { alias: false }).call({ action: 'getRaporlar', token: 's' }).data;
let n = 0;
const test = (name, fn) => { try { fn(); n++; } catch (e) { console.error('BAŞARISIZ:', name); throw e; } };

test('biçimler: sayı, tempo, süre; veri yoksa çizgi', () => {
  assert.deepEqual([R.sayiYaz(5.25), R.sayiYaz(3, 1, true), R.sayiYaz(null), R.tempoYaz(134.6), R.tempoYaz(null), R.sureYaz(3725)], ['5,3', '3,0', '–', '2:15', '–', '1:02:05']);
});

test('durum ve hedef oranı: üst sınırda ve farklı birimde yüzde gösterilmez', () => {
  assert.deepEqual([R.durum('✓ iyi').kod, R.durum('● izle').kod, R.durum('✗ eksik').kod, R.durum('○ ölçülmedi').kod, R.durum('').kod], ['ok', 'warn', 'bad', 'wait', 'wait']);
  assert.equal(R.hedefOran('5', '≥ 10'), 0.5);
  assert.equal(R.hedefOran('50 dk', '40 dk'), 1);
  assert.equal(R.hedefOran('4 gün', '≤ 14 gün'), null);
  assert.equal(R.hedefOran('3 haftada 0', 'haftada ≥ 1'), null);
  assert.equal(R.hedefOran('–', '≥ 10'), null);
});

test('seri: en yeni önce; ortancadan uzak nabız şüpheli; hedef tempo değişimi işaretli', () => {
  const m = R.seriModel(veri().kn, 25);
  assert.deepEqual(m.map((x) => x.tarih), [gun(-10), gun(-20), gun(-30), gun(-40)]);
  assert.deepEqual(m.map((x) => x.supheli), [false, true, false, false]);
  assert.deepEqual(m.map((x) => x.hedefDegisti), [false, true, false, false]);
});

test('ağrısız sayaç ve aylar en yeniden geriye', () => {
  const g = veri().gunler;
  assert.deepEqual([R.agrisiz(g, 'omuz'), R.agrisiz(g, 'kalca'), R.agrisiz(g, 'diz')], [4, 12, 0]);
  const a = R.aylar(g);
  assert.deepEqual(a.map((x) => x.ad), ['Mart', 'Şubat']);
  assert.equal(a[0].gunler.length + a[1].gunler.length, 12);
});

test('ana ekran özeti: cümle ve dört ışık; ışık yoksa null', () => {
  const o = R.ozet(veri());
  assert.deepEqual(o.isiklar.map((x) => `${x.ad}:${x.kod}`), ['Yük:warn', 'Vücut:ok', 'Gelişim:ok', 'Kara:bad']);
  assert.equal(R.ozet(null), null);
  assert.equal(R.ozet(veri({})), null);
});

test('yedi ekran ve yüzme kartı dolu ve boş veriyle üretilir: undefined/NaN yok, satır içi stil yok, tablo metni kaçışlı', () => {
  const kotu = raporSheets();
  kotu.Bugün.data[2][1] = '<img src=x onerror=alert(1)>';
  for (const d of [veri(), veri({}), veri(kotu)]) {
    for (const [k] of R.SEKMELER) {
      const h = R.sayfa(k, d, { seri: 'kn', gun: 1, kutu: gun(-16), yil: '2029', hafta: gun(-10) }) + R.yuzmeKarti(d, gun(-8)) + R.yuzmeKarti(d, gun(0));
      assert.ok(!/undefined|NaN|Infinity|\[object|null/.test(h), `${k}: ${(/.{40}(undefined|NaN|Infinity|\[object|null).{20}/.exec(h) || [])[0]}`);
      assert.ok(!/ style=/.test(h), `${k}: CSP satır içi stil`);
      assert.ok(!/<img|<b>kalın|<u>x/.test(h), `${k}: kaçış`);
    }
  }
});

test('en yeni solda: hafta grafiği, ağrı kutuları ve seri şeridi', () => {
  const d = veri();
  assert.equal([...R.sayfa('gelisim', d, { seri: 'kn' }).matchAll(/class="gn[^>]*>(\d\d)</g)].map((m) => m[1])[0], gun(-10).slice(8));
  assert.equal(/data-rp-kutu="([^"]+)"/.exec(R.sayfa('vucut', d))[1], gun(0));
  assert.deepEqual(d.hafta.map(R.haftaTip), ['ara', 'plan', 'bu', 'yuk', 'hafif']);
  assert.ok(R.sayfa('faz', d).includes('21. gün / 40'));
});

test('Sezon: haftalar faza ortasındaki günle bağlanır; ara, bu hafta ve km doğru; hüküm sıradaki yüzmeyi sayar', () => {
  assert.deepEqual([R.kmBandi('5,5 - 6,5 km'), R.kmBandi('4,0 km'), R.kmBandi('')], [[5.5, 6.5], [3.8, 4.2], null]);
  const d = veri(); const h = R.sezonHaftalari(d);
  assert.equal(h.filter((x) => x.durum === 'bu').length, 1);
  assert.deepEqual(h.filter((x) => x.tip === 'ara').map((x) => x.p), [gun(11)], 'aranın dört gününü kapsayan hafta');
  assert.equal(h.find((x) => x.durum === 'bu').faz.faz, 'Faz-2');
  assert.equal(h[0].faz.faz, 'Faz-1');
  assert.ok(Math.abs(h.reduce((a, x) => a + x.km, 0) - d.yuzmeler.filter((x) => x[0] >= h[0].p).reduce((a, x) => a + x[1], 0) / 1000) < 1e-9, 'hiçbir yüzme kaybolmaz');
  assert.match(R.sezonHukum(d), /^Planladığın 2\.100 m ile haftayı \d+,\d km’de, rotanın (altında|içinde|üstünde) kapatırsın\.$/);
  assert.match(R.sezonHukum({ ...d, sirada: [] }), /rotanın (altındasın|içindesin|üstündesin)\.$/);
  assert.equal(R.sezonHukum(veri({})), '');
  assert.match(R.sayfa('sezon', d, { hafta: h.find((x) => x.yuzmeler.length).p }), /data-rp-yuzme=/);
});

test('sezon kıyası: bu sezon önde, bugünde biter; ilk (yarım olabilecek) kayıt sezonu kıyasa girmez', () => {
  const k = R.sezonKiyas(veri());
  assert.equal(k[0].bu, true); assert.equal(k[0].ad, '30-31'); assert.equal(k[1].ad, '29-30');
  assert.ok(k[0].p.at(-1)[0] < 364 && k[1].p.at(-1)[0] === 364);
  assert.ok(!k.some((x) => x.ad === '26-27'));
});

test('Yarış süresi: en uzun kesintisiz aletsiz ve tek tekrar; süre bütçesi yetmeyen fazı bulur', () => {
  const d = veri();
  assert.deepEqual([R.enUzun(d).m, R.enUzun(d).sn], [900, 1500], 'pull buoy ve tekrarlı set sayılmaz');
  const b = R.sureButce(d);
  assert.ok(b.tavan > 0 && b.fazlar.length === 1 && b.fazlar[0].faz === 'Faz-2', 'biten faz listelenmez');
  assert.ok((b.fazlar[0].dk[1] * b.n * b.yog) / 1000 >= 6.5, 'önerilen dakika hedefe yeter');
  assert.equal(R.sureButce(veri({})), null);
  assert.match(R.sayfa('yaris', d, {}), /En uzun kesintisiz yüzmen 25 dk/);
});

test('Rekorlar: pull buoy girmez; bu sezonun rekoru işaretli', () => {
  const r = R.rekorlar(veri());
  assert.deepEqual(r.map((x) => [x.en[1], x.en[2], x.bu && x.bu[2]]), [[2500, 3300, null], [400, 520, 540], [200, 250.5, 250.5]]);
});

test('Yüzme kartı: hedef sonucu, geçmiş; olmayan gün', () => {
  assert.deepEqual([[150, 150], [153, 150], [146, 150], [null, 150]].map(([tempo, hedef]) => (R.hedefSonuc({ tempo, hedef }) || {}).ad), ['tuttu', '3 sn yavaş', '4 sn hızlı', undefined]);
  const h = R.yuzmeKarti(veri(), gun(-8));
  assert.match(h, /Kulaç Verimi: 2×300/); assert.match(h, /Kulaç Verimi geçmişi/); assert.match(h, /şnorkel/);
  assert.match(R.yuzmeKarti(veri(), '2020-01-01'), /kaydı bulunamadı/);
});

test('CSS testi günü takvimden okunur, geçerlilik bitişi test günü sayılmaz; geçmiş test gösterilmez', () => {
  const d = veri();
  assert.equal(R.cssTesti(d).bas, gun(18));
  assert.match(R.sayfa('sezon', d, {}), /aradan dönüşün 2\. gününde/);
  assert.equal(R.cssTesti({ ...d, takvim: [{ bas: gun(-3), son: null, ne: 'CSS testi', tip: 'test' }] }), null);
  assert.ok(!/CSS testi/.test(R.sayfa('sezon', { ...d, takvim: [] }, {})));
});

console.log(`raporlar.js testleri: ${n} test geçti`);
