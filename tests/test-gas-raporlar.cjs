// idmanAnalitik.gs getRaporlar (13.15): blokları başlıkla bulma, tarih/sayı düzeltmesi, eksik sayfa, salt okuma, gizlilik.
//   node tests/test-gas-raporlar.cjs
const assert = require('assert');
const { makeEnv } = require('./fakegas.cjs');
const { raporSheets, hesap, bloklar, BUGUN, gun } = require('./rapor-ornek.cjs');

const env = (sheets = raporSheets()) => makeEnv(sheets, 'secret', 'idmanAnalitik.gs', { alias: false });
let n = 0;
const test = (name, fn) => { try { fn(); n++; } catch (e) { console.error('BAŞARISIZ:', name); throw e; } };

test('anahtarsız istek veri almaz', () => {
  const e = env();
  for (const token of ['yanlis', '', undefined]) {
    const r = JSON.parse(e.ctx.doPost({ postData: { contents: JSON.stringify({ action: 'getRaporlar', token }) } }).s);
    assert.deepStrictEqual([r.ok, r.error, r.data], [false, 'AUTH', undefined]);
  }
  assert.ok(!/hesap|hukum/.test(e.ctx.doGet().s), 'doGet yalnız uygulama adını söyler');
});

test('bloklar: tarih ve sayılar doğru türde; tekrar eden başlıklar karışmaz; salt okuma', () => {
  const e = env();
  const once = JSON.stringify(Object.values(e.sheets).map((x) => x.data));
  const r = e.call({ action: 'getRaporlar' });
  assert.ok(r.ok, JSON.stringify(r));
  const d = r.data;
  assert.deepStrictEqual([d.ayar.bugun, d.ayar.faz, d.ayar.kmAlt, d.ayar.fazBas, d.ayar.kiyasYil], [BUGUN, 'Faz-2', 5.5, gun(-20), '2029']);
  assert.strictEqual(d.gunler.length, 12);
  assert.deepStrictEqual([d.gunler[11].tarih, d.gunler[11].diz, d.gunler[0].diz], [gun(0), 0.5, null], 'boş hücre null');
  assert.deepStrictEqual(d.kn[3], { tarih: gun(-10), tekrar: 4, m: 100, tempo: 145, kulac: 14.8, nabiz: 141, hedef: 145 });
  assert.deepStrictEqual(d.etiket[0], { ad: 'Kontrol Noktası', tarih: gun(-10), gun: 10 }, 'tarih biçimli gün sayısı');
  assert.deepStrictEqual(d.css[0], { tarih: gun(-50), yontem: '400 / 200', sn: 141, kalan: 40 }, 'süre biçimli saniye');
  assert.strictEqual(d.yil[0].t800, 1100, 'gün kesri → saniye');
  assert.strictEqual(d.yil[1].t800, null);
  assert.deepStrictEqual(d.fazOzet[1], { faz: 'Faz-2', yuzme: 5, km: 12.5, mdk: 36.5, teknik: 0.2, kara: 0 });
  assert.deepStrictEqual(d.fazlar.map((x) => x.ad), ['İlk faz', 'Örnek faz']);
  assert.deepStrictEqual(d.siddet.map((x) => x.ad), ['Kolay', 'Orta', 'Eşik', 'Hız', 'Teknik']);
  assert.strictEqual(d.hafta[0].planli, 'ara');
  assert.strictEqual(JSON.stringify(Object.values(e.sheets).map((x) => x.data)), once, 'hiçbir sayfa değişmedi');
  assert.ok(!/GİZLİ-HAM-VERİ/.test(JSON.stringify(d)));
});

test('rapor sayfaları: hüküm cümleleri ve tablolar; tablonun altındaki açıklama satırı tabloya girmez', () => {
  const d = env().call({ action: 'getRaporlar' }).data;
  assert.strictEqual(d.hukum.bugun, 'Örnek hüküm: yük bandın altında.');
  assert.deepStrictEqual(d.son28.map((x) => x[0]), ['', 'km / hafta', 'Kara / hafta']);
  assert.match(d.haftaNot, /^Sıradaki 2\.100 m/);
  assert.strictEqual(d.fazOneri, 'aynen devam');
  assert.deepStrictEqual(d.bogaz[1], ['2030', '1:23:45', '1,90', '50 / 100', '%50', '%55', 'zayıf']);
  assert.strictEqual(d.bogaz.length, 3); assert.strictEqual(d.digerYaris.length, 2); assert.strictEqual(d.aylik.length, 3);
});

test('eksik sayfa ya da blok hata vermez, o alan boş kalır; sütun sırası değişse de okunur', () => {
  const sh = raporSheets();
  delete sh.Vücut; delete sh['Yarış ve yıllar'];
  sh.hesap = hesap(bloklar().filter(([b]) => b[0] !== 'KV Tarih').reverse());
  const d = env(sh).call({ action: 'getRaporlar' }).data;
  assert.deepStrictEqual([d.kv, d.koruyan, d.bogaz, d.hukum.vucut], [[], [], [], '']);
  assert.strictEqual(d.kn.length, 4); assert.strictEqual(d.ayar.bugun, BUGUN);
  const bos = env({}).call({ action: 'getRaporlar' });
  assert.ok(bos.ok); assert.deepStrictEqual([bos.data.gunler, bos.data.ayar.bugun, bos.data.hukum.faz], [[], null, '']);
});

test('yeni sayfaların verisi: yarışlar, günlük metre, sezon setleri, dereceler; süzgeçler', () => {
  const d = env().call({ action: 'getRaporlar' }).data;
  assert.deepStrictEqual(d.yarislar, [{ tarih: gun(-210), genel: '55%' }, { tarih: gun(-575), genel: '45%' }], 'yalnız ilk blok');
  assert.strictEqual(d.yuzmeler.length, 102, 'kara satırı girmez');
  assert.deepStrictEqual(d.yuzmeler[101], [gun(0), 2550], 'eskiden yeniye');
  assert.strictEqual(d.setler.length, 6, 'yalnız bu sezon');
  assert.ok(!('sezon' in d.setler[0]));
  assert.deepStrictEqual(d.setler[2], { tarih: gun(-8), blok: 'MS', tekrar: 2, m: 300, stil: 'FR', tur: 'Swim', alet: '', sn: 450, etiket: '', top: 600, grup: 'Orta' });
  assert.deepStrictEqual(d.dereceler, [[gun(-50), 200, 250.5, ''], [gun(-50), 400, 540, ''], [gun(-600), 400, 520, ''], [gun(-600), 2500, 3300, ''], [gun(-230), 2600, 3660, 'PB']], 'palet, sırt ve olanaksız süre girmez');
  const sh = raporSheets(); delete sh.seans; delete sh.set; delete sh.derece;
  const b = env(sh).call({ action: 'getRaporlar' });
  assert.ok(b.ok); assert.deepStrictEqual([b.data.yuzmeler, b.data.setler, b.data.dereceler], [[], [], []]);
});

console.log(`idmanAnalitik.gs getRaporlar testleri: ${n} test geçti`);
