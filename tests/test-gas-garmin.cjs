// 13.14: idman.gs Garmin otomatik çekme (sahte SpreadsheetApp, UrlFetchApp, ScriptApp; sentetik FIT).
//   node tests/test-gas-garmin.cjs
const assert = require('assert');
const { Sheet, makeEnv, D, ESKI_H, SEANS_H } = require('./fakegas.cjs');

const PH = ['Tarih', 'Sıra', 'Blok', 'Tekrar', 'Mesafe', 'Stil', 'Tür', 'Açıklama', 'Hedef', 'Dinlen', 'Alet', 'Gerçek', 'Kulaç', 'Nabız', 'RPE', 'MSI', 'Not'];
const prow = (t, s, b, tk, m, tur = 'Swim') => {
  const o = { Tarih: D(t), 'Sıra': s, Blok: b, Tekrar: tk, Mesafe: m, Stil: 'FR', 'Tür': tur };
  return PH.map((k) => (k in o ? o[k] : ''));
};
let n = 0;
const eq = (a, b, m) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b, m); // vm bağlamı dizileri
const test = (name, fn) => { try { fn(); n++; } catch (e) { console.error('BAŞARISIZ:', name); throw e; } };

// --- Sentetik FIT -----------------------------------------------------------------------------
const FIT_EPOCH = Date.UTC(1989, 11, 31);
const fs_ = (ms) => Math.round((ms - FIT_EPOCH) / 1000);
function fitYap({ basMs, uzunluklar, nabiz, sikistirilmis = true }) {
  const out = [];
  const u8 = (v) => out.push(v & 0xFF);
  const u16 = (v) => { u8(v); u8(v >> 8); };
  const u32 = (v) => { u16(v & 0xFFFF); u16(Math.floor(v / 65536)); };
  const def = (local, glob, fields) => { u8(0x40 | local); u8(0); u8(0); u16(glob); u8(fields.length); for (const [num, size, bt] of fields) { u8(num); u8(size); u8(bt); } };
  def(0, 18, [[253, 4, 0x86], [2, 4, 0x86], [44, 2, 0x84]]);
  u8(0); u32(fs_(basMs)); u32(fs_(basMs)); u16(2500);
  def(1, 101, [[253, 4, 0x86], [2, 4, 0x86], [4, 4, 0x86], [5, 2, 0x84], [12, 1, 0x00]]);
  for (const l of uzunluklar) { u8(1); u32(fs_(l.bas + l.sure * 1000)); u32(fs_(l.bas)); u32(l.sure * 1000); u16(l.kulac == null ? 0xFFFF : l.kulac); u8(l.aktif === false ? 0 : 1); }
  def(2, 20, [[253, 4, 0x86], [3, 1, 0x02]]);
  def(3, 20, [[3, 1, 0x02]]); // sıkıştırılmış başlıklı kayıtların tanımında zaman damgası alanı olmaz
  nabiz.forEach(([t, hr], i) => {
    if (sikistirilmis && i % 2 === 1) { // sıkıştırılmış zaman damgalı başlık: yerel 3, ofset 5 bit
      u8(0x80 | (3 << 5) | (fs_(t) & 0x1F)); u8(hr);
    } else { u8(2); u32(fs_(t)); u8(hr); }
  });
  const hdr = [14, 0x20, 0, 0, 0, 0, 0, 0, 46, 70, 73, 84, 0, 0];
  const size = out.length;
  hdr[4] = size & 0xFF; hdr[5] = (size >> 8) & 0xFF; hdr[6] = (size >> 16) & 0xFF; hdr[7] = (size >> 24) & 0xFF;
  return [...hdr, ...out, 0, 0].map((x) => (x > 127 ? x - 256 : x)); // Apps Script gibi işaretli bayt
}

// --- Ortam ----------------------------------------------------------------------------------------
const T0 = Date.UTC(2026, 11, 10, 9, 25, 0);
function ortam({ anahtar = 'gizli-garmin', aktiviteler, fit, plan, garminHttp = 200 } = {}) {
  const sheets = {
    Plan: new Sheet('Plan', PH, plan || [prow('2026-12-10', 1, 'WU', 1, 100), prow('2026-12-10', 2, 'PS', 2, 50, 'Kick'), prow('2026-12-10', 3, 'MS', 2, 100)]),
    eski: new Sheet('eski', ESKI_H),
    seans: new Sheet('seans', SEANS_H),
  };
  const e = makeEnv(sheets);
  const props = { TOKEN: 'secret' };
  if (anahtar) props.GARMIN_KEY = anahtar;
  const triggers = [];
  const istekler = [];
  e.props = props; e.triggers = triggers; e.istekler = istekler;
  e.simdi = T0 + 15 * 60000; // sahte saat: testler takvimden bağımsız
  e.CDate.now = () => e.simdi;
  e.ctx.PropertiesService = { getScriptProperties: () => ({ getProperty: (k) => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = v; }, deleteProperty: (k) => { delete props[k]; } }) };
  const builder = (fn) => { const t = { fn, opts: {} }; const b = { timeBased: () => b, after: (ms) => { t.opts.after = ms; return b; }, everyDays: () => b, atHour: (h) => { t.opts.atHour = h; return b; }, nearMinute: () => b, inTimezone: () => b, create: () => { triggers.push(t); return t; } }; return b; };
  e.ctx.ScriptApp = {
    newTrigger: builder,
    getProjectTriggers: () => triggers.map((t) => ({ getHandlerFunction: () => t.fn, _t: t })),
    deleteTrigger: (x) => { const i = triggers.indexOf(x._t); if (i >= 0) triggers.splice(i, 1); },
    getOAuthToken: () => 'oauth',
  };
  const yanit = (code, body) => ({ getResponseCode: () => code, getContentText: () => (typeof body === 'string' ? body : JSON.stringify(body)), getBlob: () => ({ setName() {}, getName: () => 'a.zip', getBytes: () => [1, 2, 3], _fit: fit }) });
  e.ctx.UrlFetchApp = {
    fetch: (url, o = {}) => {
      istekler.push({ url, o });
      if (url.includes('/personal-api-key/token')) return o.headers.Authorization === 'ApiKey ' + (props.GARMIN_KEY || anahtar) || o.headers.Authorization === 'ApiKey yeni-anahtar' ? yanit(garminHttp, 'eyJjeton') : yanit(401, '');
      if (url.includes('/activitylist-service/')) return yanit(200, aktiviteler || []);
      if (url.includes('/download-service/')) return yanit(200, '');
      if (url.includes('googleapis.com/drive/v3/files/')) return yanit(404, {});
      if (url.includes('googleapis.com/drive/v3/files')) return yanit(200, { id: 'klasor1' });
      if (url.includes('googleapis.com/upload/drive')) return yanit(200, { id: 'dosya1' });
      throw new Error('beklenmeyen istek ' + url);
    },
  };
  e.drive = { files: {}, n: 0, hata: null };
  e.ctx.Drive = { Files: {
    get: (id) => { if (!e.drive.files[id]) throw new Error('File not found: ' + id); return { id, trashed: false }; },
    create: (meta, blob) => {
      if (e.drive.hata) throw new Error(e.drive.hata);
      const id = (blob ? 'dosya' : 'klasor') + (++e.drive.n);
      e.drive.files[id] = { ...meta, blob: Boolean(blob) };
      return { id };
    },
  } };
  e.ctx.Utilities.unzip = (blob) => [{ getName: () => '1_ACTIVITY.fit', getBytes: () => blob._fit }];
  e.ctx.Utilities.newBlob = (s) => ({ getBytes: () => Array.from(Buffer.from(s, 'utf8')) });
  e.ctx.Utilities.formatDate = (d, tz, f) => (f === 'yyyy-MM-dd' ? d.toISOString().slice(0, 10) : d.toISOString());
  e.ctx.LockService = { getDocumentLock: () => ({ tryLock: () => true, releaseLock() {} }), getScriptLock: () => null };
  return e;
}

// Seans: WU 1×100 (T0+60s..+160s), Kick 2×50, MS 2×100 (sıçramalı nabız ikinci tekrarda).
const rep = (a, b) => [T0 + a * 1000, T0 + b * 1000];
const SETLER = [
  { sira: 1, tamamlandi: true, gercek: '0:01:40.0', kulac: '', nabiz: '', not: 'Tekrarlar: 1:40', zamanlar: [rep(60, 160)] },
  { sira: 2, tamamlandi: true, gercek: '0:01:00.0', kulac: '', nabiz: '', not: '', zamanlar: [rep(200, 260), rep(280, 340)] },
  { sira: 3, tamamlandi: true, gercek: '0:01:30.0', kulac: '', nabiz: 150, not: 'Tekrarlar: 1:30, 1:30', zamanlar: [rep(400, 490), rep(520, 610)] },
];
const fin = (setler = SETLER) => ({ action: 'finishSession', tarih: '2026-12-10', baslangic: T0 + 60000, seans: { sure: '0:10:00', mesafe: 400, havuz: 25, rpe: 7, msi: '', aciklama: '' }, setler });
const uz = (a, sure, kulac, aktif) => ({ bas: T0 + a * 1000, sure, kulac, aktif });
const FIT_U = [
  uz(61, 24, 14), uz(86, 24, 14), uz(111, 24, 13), uz(136, 23, 14), // WU: 55/4 = 13.8
  uz(161, 30, null, false),                                          // boşta
  uz(201, 29, 10), uz(231, 28, 10), uz(281, 29, 10), uz(311, 28, 10), // kick (yazılmaz)
  uz(401, 22, 13), uz(424, 22, 13), uz(447, 22, 13), uz(469, 20, 12), // MS 1
  uz(521, 22, 13), uz(544, 22, 14), uz(567, 22, 13), uz(589, 20, 13), // MS 2 → 104/8 = 13.0
];
const NABIZ = [];
for (let s = 0; s <= 700; s++) {
  let hr = 120 + Math.min(40, Math.floor(s / 15));
  if (s >= 540 && s < 560) hr = 199;          // 540'ta +>=6 sıçrama, 20 sn yüksek kalıyor → atılır
  NABIZ.push([T0 + s * 1000, hr]);
}
const FIT = fitYap({ basMs: T0 + 55000, uzunluklar: FIT_U, nabiz: NABIZ });
const AKT = [{ activityId: 999, activityType: { typeKey: 'lap_swimming' }, startTimeGMT: '2026-12-10 09:25:55', elapsedDuration: 700 },
  { activityId: 111, activityType: { typeKey: 'running' }, startTimeGMT: '2026-12-10 09:25:00', elapsedDuration: 3000 }];

// --- Testler --------------------------------------------------------------------------------------
test('FIT okuyucu: session, uzunluk (boşta dahil), nabız (sıkıştırılmış zaman damgası dahil)', () => {
  const e = ortam();
  const f = e.ctx.garminFitOku_(FIT);
  assert.strictEqual(f.session.havuz, 25);
  assert.strictEqual(f.session.bas, T0 + 55000);
  assert.strictEqual(f.lengths.length, FIT_U.length);
  assert.strictEqual(f.lengths.filter((l) => l.aktif).length, FIT_U.length - 1);
  assert.strictEqual(f.lengths[0].kulac, 14);
  assert.strictEqual(f.lengths[4].kulac, null, 'geçersiz değer (0xFFFF) okunmaz');
  assert.strictEqual(f.records.length, NABIZ.length);
  eq(f.records.slice(0, 4), NABIZ.slice(0, 4), 'sıkıştırılmış başlıklı kayıtların zamanı doğru');
  assert.throws(() => e.ctx.garminFitOku_([14, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 4]), /FIT değil/);
});

test('sıçrama ayıklama: 1 sn içinde >= 6 atım artış ve yüksek kalan bölüm atılır', () => {
  const e = ortam();
  const r = e.ctx.garminSicramaAyikla_([[0, 150], [1000, 151], [2000, 170], [3000, 172], [4000, 152], [5000, 153]]);
  eq(r.temiz.map((x) => x[1]), [150, 151, 152, 153]);
  assert.strictEqual(r.atilan, 2);
  const yavas = e.ctx.garminSicramaAyikla_([[0, 150], [1000, 154], [2000, 158], [3000, 162]]);
  assert.strictEqual(yavas.atilan, 0, 'kademeli artış gerçek nabızdır');
});

test('sıçrama ayıklama (13.15.2): dönmeyen, uzun süren ya da yavaş inen yükseliş gerçek nabızdır, silinmez', () => {
  const ayikla = ortam().ctx.garminSicramaAyikla_;
  const dizi = (...parca) => parca.flatMap(([n, a, b = a]) => Array.from({ length: n }, (_, i) => Math.round(a + ((b - a) * i) / Math.max(1, n - 1)))).map((v, i) => [i * 1000, v]);
  assert.strictEqual(ayikla(dizi([30, 110], [2000, 125, 160])).atilan, 0, 'uzun set: saat nabzı geç yakalar, bir daha inmez');
  assert.strictEqual(ayikla(dizi([30, 110], [900, 150], [30, 110])).atilan, 0, 'uzun süren yükseklik');
  assert.strictEqual(ayikla(dizi([30, 130], [20, 140, 150], [15, 149, 130])).atilan, 0, 'tekrar sonrası dinlenmede yavaş iniş');
  assert.strictEqual(ayikla(dizi([30, 130], [20, 170], [30, 131])).atilan, 20, 'iki yanı keskin kısa tepe');
  assert.strictEqual(ayikla(dizi([30, 130], [20, 170])).atilan, 0, 'set tepede biterse karar verilemez, silinmez');
  assert.strictEqual(ayikla([]).atilan, 0);
});

test('aktivite seçimi: yalnız yüzme, en çok örtüşen; GMT zamanı', () => {
  const e = ortam();
  assert.strictEqual(e.ctx.garminAktiviteSec_(AKT, T0 + 60000, T0 + 610000), 999);
  assert.strictEqual(e.ctx.garminAktiviteSec_(AKT, T0 + 86400000, T0 + 86500000), null, 'başka günün yüzmesi seçilmez');
  assert.strictEqual(e.ctx.garminAktiviteSec_([], T0, T0 + 1), null);
});

test('finishSession: tekrar zamanları garmin sayfasına iş olarak yazılır, 1 dk sonrası için tetik kurulur', () => {
  const e = ortam({ aktiviteler: AKT, fit: FIT });
  const r = e.call(fin());
  assert.ok(r.ok, JSON.stringify(r));
  assert.strictEqual(r.data.garmin, true);
  const g = e.sheets.garmin;
  assert.ok(g, 'garmin sayfası açıldı');
  eq(g.data[0], ['Seans', 'Durum', 'Deneme', 'Aktivite', 'Dosya', 'Sonuç', 'Güncellendi', 'Veri']);
  assert.strictEqual(g.data[1][1], 'BEKLIYOR');
  const is = JSON.parse(g.data[1][7]);
  assert.strictEqual(is.setler.length, 3);
  eq(is.setler[2].z, SETLER[2].zamanlar);
  assert.strictEqual(is.setler[1].tur, 'Kick');
  assert.strictEqual(e.triggers.length, 1);
  assert.strictEqual(e.triggers[0].fn, 'garminTetik');
  assert.strictEqual(e.triggers[0].opts.after, 60000);
  assert.strictEqual(e.istekler.length, 0, 'kayıt sırasında Garmin\'e istek atılmaz');
});

test('anahtar yoksa ya da tekrar zamanı yoksa iş açılmaz; seans yine kaydedilir', () => {
  const e = ortam({ anahtar: null });
  assert.ok(e.call(fin()).ok);
  assert.ok(!e.sheets.garmin);
  const e2 = ortam();
  const r = e2.call(fin(SETLER.map(({ zamanlar, ...s }) => s)));
  assert.ok(r.ok); assert.ok(!r.data.garmin); assert.ok(!e2.sheets.garmin); assert.strictEqual(e2.triggers.length, 0);
});

test('tetik: Garmin\'den çeker, Drive\'a koyar, boş Kulaç/Nabız yazar; Kick ve dolu hücre korunur', () => {
  const e = ortam({ aktiviteler: AKT, fit: FIT });
  e.call(fin());
  assert.strictEqual(e.ctx.garminTetik(), undefined);
  const g = e.sheets.garmin.data[1];
  assert.strictEqual(g[1], 'TAMAM', g[5]);
  assert.strictEqual(g[2], 1);
  assert.strictEqual(g[3], 999);
  assert.strictEqual(g[4], 'dosya2');
  assert.strictEqual(e.props.GARMIN_KLASOR, 'klasor1');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(e.drive.files.dosya2.parents)), ['klasor1'], 'ZIP betiğin klasörüne');
  assert.strictEqual(e.drive.files.klasor1.name, 'Garmin (idmanSK)');
  const eski = e.sheets.eski.data;
  const H = eski[0];
  const c = (r, h) => eski[r][H.indexOf(h)];
  // satırlar: 1 WU, 2 Kick, 3 MS (en yeni üstte, done sırasıyla)
  assert.strictEqual(c(1, 'Kulaç'), 13.8);
  assert.ok(c(1, 'Nabız') >= 123 && c(1, 'Nabız') <= 131, 'WU nabzı set aralığının en yükseği: ' + c(1, 'Nabız'));
  assert.match(c(1, 'Not'), /^Tekrarlar: 1:40 \| Garmin$/);
  assert.strictEqual(c(2, 'Kulaç'), '', 'Kick setine kulaç yazılmaz');
  assert.strictEqual(c(2, 'Nabız'), '');
  assert.strictEqual(c(3, 'Kulaç'), 13);
  assert.strictEqual(c(3, 'Nabız'), 150, 'elle girilen nabız ezilmez');
  assert.match(c(3, 'Not'), /^ORT_NABIZ: \d+ \| Tekrarlar: 1:30, 1:30 \| nabız sıçraması ayıklandı \(\d+ sn\) \| Garmin$/);
  const ort = Number(c(3, 'Not').match(/ORT_NABIZ: (\d+)/)[1]);
  assert.ok(ort < 160, 'sıçrama ortalamaya girmez: ' + ort);
  // Anahtar hiçbir hücreye ya da yanıta yazılmaz
  assert.ok(!JSON.stringify([e.sheets.garmin.data, eski]).includes('gizli-garmin'));
  assert.ok(e.istekler.some((x) => x.url.includes('/download-service/files/activity/999')));
  assert.ok(e.istekler.every((x) => !x.url.includes('gizli-garmin')), 'anahtar adrese girmez');
});

test('Garmin\'de henüz yoksa BEKLIYOR kalır ve 2 dk sonra yeniden dener; ikinci denemede bulur', () => {
  const e = ortam({ aktiviteler: [], fit: FIT });
  e.call(fin());
  e.ctx.garminTetik();
  let g = e.sheets.garmin.data[1];
  assert.strictEqual(g[1], 'BEKLIYOR');
  assert.strictEqual(g[2], 1);
  assert.match(g[5], /henüz yok/);
  assert.strictEqual(e.triggers.filter((t) => t.fn === 'garminTetik').length, 1, 'tek bekleyen tetik');
  assert.strictEqual(e.triggers[0].opts.after, 2 * 60000);
  e.ctx.UrlFetchApp.fetch = ((f) => (url, o) => (url.includes('/activitylist-service/') ? { getResponseCode: () => 200, getContentText: () => JSON.stringify(AKT) } : f(url, o)))(e.ctx.UrlFetchApp.fetch);
  e.ctx.garminGunluk();
  g = e.sheets.garmin.data[1];
  assert.strictEqual(g[1], 'TAMAM');
  assert.strictEqual(g[2], 2);
});

test('yeniden deneme sırası 1, 2, 5, 15, 30 dk; sonra 23:00 taramasına kalır; 3 gün sonra BULUNAMADI', () => {
  const e = ortam({ aktiviteler: [], fit: FIT });
  e.call(fin());
  const bekle = [];
  for (let i = 0; i < 6; i++) { e.triggers.length = 0; e.ctx.garminTetik(); bekle.push(e.triggers.length ? e.triggers[0].opts.after / 60000 : null); }
  assert.deepStrictEqual(bekle, [2, 5, 15, 30, null, null]);
  assert.strictEqual(e.sheets.garmin.data[1][1], 'BEKLIYOR');
  // 4 gün sonra
  e.simdi = T0 + 4 * 86400000;
  e.ctx.garminGunluk();
  assert.strictEqual(e.sheets.garmin.data[1][1], 'BULUNAMADI');
  e.ctx.garminGunluk();
  assert.strictEqual(e.sheets.garmin.data[1][2], 7, 'BULUNAMADI tekrar işlenmez');
});

test('yuzmeVeri satırları değiştiyse (mesafe farklı) yazmaz, HATA yazar', () => {
  const e = ortam({ aktiviteler: AKT, fit: FIT });
  e.call(fin());
  const H = e.sheets.eski.data[0];
  e.sheets.eski.data[3][H.indexOf('Mesafe')] = 200;
  e.ctx.garminTetik();
  assert.strictEqual(e.sheets.garmin.data[1][1], 'HATA');
  assert.match(e.sheets.garmin.data[1][5], /eşlenemedi/);
  assert.strictEqual(e.sheets.eski.data[1][H.indexOf('Kulaç')], '');
});

test('aynı gün ikinci seans: doğru satır bloğu bulunur', () => {
  const e = ortam({ aktiviteler: AKT, fit: FIT, plan: [prow('2026-12-10', 1, 'WU', 1, 100), prow('2026-12-10', 2, 'PS', 2, 50, 'Kick'), prow('2026-12-10', 3, 'MS', 2, 100), prow('2026-12-10', 4, 'CD', 1, 300)] });
  e.call({ ...fin(), birak: [4] });
  // Sonra (Garmin çalışmadan) aynı gün ikinci seans kaydedilir; zaman damgasız
  e.call({ action: 'finishSession', tarih: '2026-12-10', ikinci: true, baslangic: T0 + 3600000, seans: { sure: '0:05:00', mesafe: 300, havuz: 25, rpe: 5, msi: '', aciklama: '' }, setler: [{ sira: 4, tamamlandi: true, gercek: '0:05:00.0', kulac: '', nabiz: '', not: '' }] });
  e.ctx.garminTetik();
  const H = e.sheets.eski.data[0];
  assert.strictEqual(e.sheets.garmin.data[1][1], 'TAMAM', e.sheets.garmin.data[1][5]);
  assert.strictEqual(e.sheets.eski.data[1][H.indexOf('Mesafe')], 300);
  assert.strictEqual(e.sheets.eski.data[1][H.indexOf('Kulaç')], '', 'ikinci seansa dokunulmaz');
  assert.strictEqual(e.sheets.eski.data[2][H.indexOf('Kulaç')], 13.8);
});

test('garminAnahtar: dener, kaydeder, günlük 23:00 tetiğini kurar; yanlış anahtar kaydedilmez; anahtar yanıtta yok', () => {
  const e = ortam({ anahtar: null });
  const kotu = e.call({ action: 'garminAnahtar', anahtar: 'yanlis-anahtar' });
  assert.strictEqual(kotu.error, 'GARMIN');
  assert.ok(!JSON.stringify(kotu).includes('yanlis-anahtar'));
  assert.ok(!('GARMIN_KEY' in e.props));
  assert.strictEqual(e.call({ action: 'garminAnahtar', anahtar: '' }).error, 'BAD_REQUEST');
  const iyi = e.call({ action: 'garminAnahtar', anahtar: ' yeni-anahtar ' });
  assert.ok(iyi.ok); assert.ok(!JSON.stringify(iyi).includes('yeni-anahtar'));
  assert.strictEqual(e.props.GARMIN_KEY, 'yeni-anahtar');
  assert.deepStrictEqual(e.triggers.map((t) => [t.fn, t.opts.atHour]), [['garminGunluk', 23]]);
  e.call({ action: 'garminAnahtar', anahtar: 'yeni-anahtar' });
  assert.strictEqual(e.triggers.length, 1, 'günlük tetik bir kez');
  const d = e.call({ action: 'garminDurum' });
  eq(d.data, { kayitli: true, son: [] });
  const yetkisiz = JSON.parse(e.ctx.doPost({ postData: { contents: JSON.stringify({ action: 'garminAnahtar', token: 'yanlis', anahtar: 'x' }) } }).s);
  assert.strictEqual(yetkisiz.error, 'AUTH');
});

test('garminAnahtar hata nedenleri: 401, 403, izin yok; anahtar mesajda yok', () => {
  const e = ortam({ anahtar: null });
  assert.match(e.call({ action: 'garminAnahtar', anahtar: 'yanlis-anahtar' }).message, /kabul etmedi \(HTTP 401\)/);
  const e2 = ortam({ anahtar: null, garminHttp: 403 });
  const r2 = e2.call({ action: 'garminAnahtar', anahtar: 'yeni-anahtar' });
  assert.match(r2.message, /reddetti \(HTTP 403\)/);
  const e3 = ortam({ anahtar: null });
  e3.ctx.UrlFetchApp.fetch = () => { throw new Error('You do not have permission to call UrlFetchApp.fetch. Authorization: ApiKey yeni-anahtar'); };
  const r3 = e3.call({ action: 'garminAnahtar', anahtar: 'yeni-anahtar' });
  assert.match(r3.message, /izni yok/);
  const e4 = ortam({ anahtar: null });
  e4.ctx.UrlFetchApp.fetch = () => { throw new Error('DNS hatası Authorization: ApiKey yeni-anahtar'); };
  const r4 = e4.call({ action: 'garminAnahtar', anahtar: 'yeni-anahtar' });
  assert.ok(!r4.message.includes('yeni-anahtar'), r4.message);
  assert.ok(!('GARMIN_KEY' in e4.props));
});

test('13.14.2: Pull seti de yazılır (MS ise ORT_NABIZ); Drive hatası Sonuç\'a yazılır, kulaç/nabız yine yazılır', () => {
  const e = ortam({ aktiviteler: AKT, fit: FIT, plan: [prow('2026-12-10', 1, 'WU', 1, 100), prow('2026-12-10', 2, 'PS', 2, 50, 'Kick'), prow('2026-12-10', 3, 'MS', 2, 100, 'Pull')] });
  e.drive.hata = 'Drive API has not been used';
  e.call(fin(SETLER.map((x, i) => (i === 2 ? { ...x, nabiz: '' } : x))));
  e.ctx.garminTetik();
  const g = e.sheets.garmin.data[1];
  assert.strictEqual(g[1], 'TAMAM');
  assert.strictEqual(g[4], '', 'dosya yok');
  assert.match(g[5], /\| Drive: Drive API has not been used$/);
  const eski = e.sheets.eski.data; const H = eski[0];
  assert.strictEqual(eski[3][H.indexOf('Kulaç')], 13);
  assert.ok(eski[3][H.indexOf('Nabız')] > 0);
  assert.match(eski[3][H.indexOf('Not')], /^ORT_NABIZ: \d+ \|/);
  assert.strictEqual(eski[2][H.indexOf('Kulaç')], '', 'Kick yine yazılmaz');
  // Yeniden işleme (Durum elle BEKLIYOR): dolu hücreler değişmez, Drive yeniden denenir
  e.drive.hata = null;
  e.sheets.garmin.data[1][1] = 'BEKLIYOR';
  const notOnce = eski[3][H.indexOf('Not')];
  e.ctx.garminSimdi();
  assert.strictEqual(e.sheets.garmin.data[1][4], 'dosya2');
  assert.strictEqual(eski[3][H.indexOf('Not')], notOnce, 'Not iki kez eklenmez');
});

console.log(`test-gas-garmin: ${n} test geçti`);
