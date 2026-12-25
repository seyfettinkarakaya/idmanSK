// Raporlar (13.15): "idman Analitik" tablosunun rapor sayfaları (idmanAnalitik.gs getRaporlar) → yedi ekranın HTML'i.
// Saf (DOM yok): model + metin üretir. Hesapların çoğu tabloda yapılır; hüküm cümleleri de oradan gelir. Bu dosyada kişisel
// veri durmaz. Satır içi stil yok (CSP): renkler sınıftan, genişlikler data-w ile (app.js paint).
// Sıra kuralı: grafik ve tablolarda en yeni solda ya da üstte.

export const SEKMELER = [['bugun', 'Bugün'], ['hafta', 'Hafta'], ['faz', 'Faz'], ['sezon', 'Sezon'], ['gelisim', 'Gelişim'], ['vucut', 'Vücut'], ['yaris', 'Yarış']];
export const SORU = {
  bugun: 'Neredeyim, sırada ne var?', hafta: 'Gelecek haftayı nasıl yazmalıyım?', faz: 'Faz amacına ulaştı mı?', sezon: 'Boğaziçi’ne rotamda mıyım?',
  gelisim: 'Aynı işte daha iyi miyim?', vucut: 'Vücudum bu yükü taşıyor mu?', yaris: 'Yarışa yolda mıyım?',
};
const SERILER = [['kn', 'Kontrol Noktası'], ['kv', 'Kulaç Verimi'], ['at', 'Aerobik Taban']];
const EKLEM = [['omuz', 'Sağ omuz', 'Omuz'], ['kalca', 'Kalça', 'Kalça'], ['diz', 'Sağ diz', 'Diz']];
const AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const AY_UZUN = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

// --- biçimler ---------------------------------------------------------------

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const say = (v) => typeof v === 'number' && Number.isFinite(v);
/** 5.2 → "5,2"; tam = en çok bu kadar ondalık, sabit = sondaki sıfır kalsın. */
export function sayiYaz(v, ondalik = 1, sabit = false) {
  if (!say(v)) return '–';
  return v.toLocaleString('tr-TR', { maximumFractionDigits: ondalik, minimumFractionDigits: sabit ? ondalik : 0 });
}
export function tempoYaz(sn) {
  if (!say(sn)) return '–';
  const t = Math.round(sn);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}
export function sureYaz(sn) {
  if (!say(sn)) return '–';
  const t = Math.round(sn);
  return `${Math.floor(t / 3600)}:${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}
const gg = (k) => (k ? `${k.slice(8, 10)}.${k.slice(5, 7)}` : '');
const gunNo = (k) => Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)) / 864e5;
export const gunFark = (a, b) => (a && b ? gunNo(b) - gunNo(a) : null);
const ortanca = (a) => { const s = a.filter(say).sort((x, y) => x - y); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
const yeniden = (rows) => (rows || []).filter((x) => x.tarih).slice().sort((a, b) => (a.tarih < b.tarih ? 1 : -1));

// --- model ------------------------------------------------------------------

/** Durum metni ("✓ iyi", "● izle", "✗ eksik", "○ ölçülmedi") → { kod: ok|warn|bad|wait, ad }. */
export function durum(s) {
  const t = String(s == null ? '' : s).trim();
  const kod = /^✓/.test(t) ? 'ok' : /^●/.test(t) ? 'warn' : /^[✗✕]/.test(t) ? 'bad' : 'wait';
  return { kod, ad: t.replace(/^[✓●✗✕○]\s*/, '') };
}

/** Seri satırları → en yeni önce; ortancadan sapma kadar uzak nabız şüpheli sayılır; hedef tempo değişimi işaretlenir. */
export function seriModel(rows, sapma = 25) {
  const list = yeniden(rows);
  const med = ortanca(list.map((x) => x.nabiz));
  return list.map((x, i) => ({
    ...x,
    supheli: say(x.nabiz) && med != null && Math.abs(x.nabiz - med) > (sapma || 25),
    hedefDegisti: i + 1 < list.length && say(x.hedef) && say(list[i + 1].hedef) && Math.abs(x.hedef - list[i + 1].hedef) >= 1,
  }));
}

/** Bölgede art arda kaç yüzmedir ağrı girilmemiş (en yeniden geriye). */
export function agrisiz(gunler, alan) {
  const l = yeniden(gunler);
  const i = l.findIndex((x) => x[alan] > 0);
  return i < 0 ? l.length : i;
}

/** Yüzmeler ay ay, en yeni önce: [{ ad, gunler }]. */
export function aylar(gunler) {
  const out = [];
  for (const x of yeniden(gunler)) {
    const k = x.tarih.slice(0, 7);
    if (!out.length || out[out.length - 1].k !== k) out.push({ k, ad: AY_UZUN[+k.slice(5, 7) - 1], gunler: [] });
    out[out.length - 1].gunler.push(x);
  }
  return out;
}

/** "28" ve "≥ 30", "40 dk" ve "40 dk" → ilerleme 0–1; üst sınır (≤) ve farklı birimde null (yanlış yüzde göstermektense yok). */
export function hedefOran(gercek, esik) {
  const e = /^(?:≥\s*)?(\d+(?:,\d+)?)\s*([^\d\s]*)$/.exec(String(esik || '').trim());
  const g = /^(\d+(?:,\d+)?)\s*([^\d\s·]*)/.exec(String(gercek || '').trim());
  if (!e || !g || e[2] !== g[2]) return null;
  const a = Number(e[1].replace(',', '.'));
  return a > 0 ? Math.min(1, Number(g[1].replace(',', '.')) / a) : null;
}

/** Ana ekran satırı: ilk hüküm cümlesi + dört ışık. */
export function ozet(D) {
  if (!D || !D.isik.length) return null;
  return { cumle: D.hukum.bugun, isiklar: D.isik.map((x) => ({ ad: x.ad, kod: durum(x.durum).kod, durum: durum(x.durum).ad })) };
}

// --- ortak parçalar -----------------------------------------------------------

const IM = { ok: '✓', warn: '●', bad: '✕', wait: '○' };
const st = (d) => `<span class="rp-st ${d.kod}">${IM[d.kod]} ${esc(d.ad)}</span>`;
const kart = (ad, ic, sag = '', alt = '') => `<section class="rp-c"><h2>${esc(ad)}${sag ? `<small>${esc(sag)}</small>` : ''}</h2>${alt ? `<p class="rp-sub">${esc(alt)}</p>` : ''}${ic}</section>`;
const cubuk = (oran, cls = '') => `<div class="rp-bar"><i class="${cls}" data-w="${Math.round(Math.max(0, Math.min(1, oran || 0)) * 100)}"></i></div>`;
const bos = (t) => `<p class="rp-bos">${esc(t)}</p>`;
const tablo = (bas, rows, cls = '') => `<table class="rp-t ${cls}"><tr>${bas.map((x) => `<th>${esc(x)}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</table>`;
const soluk = (x) => `<i class="d">${esc(x)}</i>`;
const lejant = (l) => `<p class="rp-lg">${l.map(([c, t]) => `<span><i class="${c}"></i>${esc(t)}</span>`).join('')}</p>`;
const svg = (w, h, ad, ic) => `<svg class="rp-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(ad)}">${ic}</svg>`;
const r1 = (v) => Math.round(v * 10) / 10;

/** Hedef bandı ve bugünkü değer. */
function bant(v, alt, ust, etiketli) {
  if (![v, alt, ust].every(say)) return '';
  const a = Math.min(alt, v) - 2; const z = Math.max(ust, v) + 1.5;
  const X = (q) => r1(8 + ((q - a) / (z - a)) * 304);
  const orta = (X(alt) + X(ust)) / 2;
  const yaz = etiketli ? `<text class="ax" x="${orta}" y="36" text-anchor="middle">hedef ${sayiYaz(alt, 1, true)}–${sayiYaz(ust, 1, true)}</text>` : '';
  return svg(320, etiketli ? 42 : 18, `Değer ${sayiYaz(v)}, hedef ${sayiYaz(alt)}–${sayiYaz(ust)}`, `<rect class="trk" x="0" y="5" width="320" height="8" rx="4"/><rect class="hbd" x="${X(alt)}" y="5" width="${r1(Math.max(2, X(ust) - X(alt)))}" height="8"/><circle class="imlec" cx="${X(v)}" cy="9" r="7.5"/>${yaz}`);
}

// --- Bugün ---------------------------------------------------------------------

function bugun(D) {
  const isik = (ad) => { const x = D.isik.find((y) => y.ad === ad); return x ? durum(x.durum) : { kod: 'wait', ad: 'veri yok' }; };
  const neden = (ad) => (D.isik.find((y) => y.ad === ad) || {}).neden || '';
  const s28 = D.donem.find((x) => /^Son 28/.test(x.ad)) || {};
  const l = yeniden(D.gunler);
  const kn = D.seri.find((x) => x.ad === 'Kontrol Noktası') || {};
  const fark = say(kn.t0) && say(kn.t1) ? Math.round(kn.t0 - kn.t1) : null;
  const sm = seriModel(D.kn);
  const kg = (D.etiket.find((x) => /^Kara/.test(x.ad)) || {}).gun;
  const kutu = (ad, buyuk, birim, orta, alt) => `<div class="rp-c"><div class="rp-kh"><b>${ad}</b>${st(isik(ad))}</div><p class="rp-kv"><b>${esc(buyuk)}</b> ${esc(birim)}</p>${orta}<p class="rp-ka">${esc(alt)}</p></div>`;
  const mini = `<div class="rp-kutular">${l.slice(0, 8).map((x) => `<i class="${agriSinif(x.omuz)}"></i>`).join('')}</div>`;
  const kareler = `<div class="rp-g2">${kutu('Yük', sayiYaz(s28.kmhf), 'km/hafta', bant(s28.kmhf, D.ayar.kmAlt, D.ayar.kmUst), say(D.ayar.kmAlt) ? `Hedef ${sayiYaz(D.ayar.kmAlt, 1, true)}–${sayiYaz(D.ayar.kmUst, 1, true)}` : '')}
    ${kutu('Vücut', l.length ? String(agrisiz(l, 'omuz')) : '–', 'yüzme ağrısız', mini, `Omuz, son ${Math.min(8, l.length)} yüzme`)}
    ${kutu('Gelişim', fark == null ? '–' : `${Math.abs(fark)} sn`, fark == null ? '' : `/100 ${fark >= 0 ? 'hızlı' : 'yavaş'}`, kivilcim(sm.map((x) => x.tempo)), 'Kontrol Noktası')}
    ${kutu('Kara', say(kg) ? String(kg) : '–', say(kg) ? 'gün önce' : '', '', neden('Kara').replace(/\s*·\s*son .*$/, ''))}</div>`;
  const son = l[0];
  const [a, b] = [D.anaSet.find((x) => x.ad === 'Son'), D.anaSet.find((x) => x.ad === 'Önceki')];
  const setler = a ? tablo([a.etiket, gg(a.tarih), b ? gg(b.tarih) : ''], [['Set', esc(a.set), soluk(b ? b.set : '')], ['Tempo /100 m', tempoYaz(a.tempo), soluk(b ? tempoYaz(b.tempo) : '')], ['Kulaç /25 m', sayiYaz(a.kulac, 1, true), soluk(b ? sayiYaz(b.kulac, 1, true) : '')], ['Ort. nabız', sayiYaz(a.nabiz, 0), soluk(b ? sayiYaz(b.nabiz, 0) : '')]]) : '';
  const sonKart = son ? kart('Son yüzme', `<div class="rp-uc"><p><b>${sayiYaz(son.m, 0)}</b> m</p><p><b>${sureYaz(son.sn)}</b></p><p>RPE <b>${sayiYaz(son.rpe)}</b></p></div>${setler}${son.not ? `<p class="rp-not">${esc(son.not)}</p>` : ''}`, son.tarih === D.ayar.bugun ? 'bugün' : gg(son.tarih)) : '';
  const siradaki = D.sirada.length ? kart('Sırada', D.sirada.map((x) => `<div class="rp-sr"><i class="${/yüzme yok/i.test(x.ne) ? '' : /CSS|Boğaziçi|yarış/i.test(x.ne) ? 'y' : 'm'}"></i><span>${esc(x.tarih)}</span><b>${esc(x.ne)}</b></div>`).join('')) : '';
  const dn = ['Hafta', 'Ay', 'Faz', 'Sezon'].map((ad) => D.donem.find((x) => x.ad === ad) || {});
  const ky = D.yil.find((x) => x.yil === String(D.ayar.kiyasYil)) || {};
  const donemler = kart('Dönemler', tablo(['', 'Hafta', 'Ay', D.ayar.faz || 'Faz', 'Sezon', D.ayar.kiyasYil || ''], [
    ['km', ...dn.map((x) => sayiYaz(x.km)), soluk(sayiYaz(ky.km, 0))], ['km / hafta', ...dn.map((x) => sayiYaz(x.kmhf)), soluk(sayiYaz(ky.kmhf))], ['Yüzme / hafta', ...dn.map((x) => sayiYaz(x.yuzmehf, 1, true)), soluk(sayiYaz(ky.yuzmehf, 1, true))]]), 'en sağda en iyi yıl');
  return kareler + sonKart + siradaki + donemler;
}

/** Küçük tempo çizgisi: en yeni solda, yukarı = hızlı. */
function kivilcim(v) {
  const a = v.filter(say);
  if (a.length < 2) return '';
  const lo = Math.min(...a); const hi = Math.max(...a);
  const p = a.map((x, i) => `${r1(6 + (i * 134) / (a.length - 1))},${r1(6 + ((x - lo) / (hi - lo || 1)) * 20)}`);
  const [cx, cy] = p[0].split(',');
  return svg(146, 32, 'Kontrol Noktası temposu', `<polyline class="ln s1" points="${p.join(' ')}"/><circle class="dt s1" cx="${cx}" cy="${cy}" r="4.5"/>`);
}

// --- Hafta ---------------------------------------------------------------------

export function haftaTip(x) {
  if (say(x.bu)) return 'bu';
  if (say(x.hafif)) return 'hafif';
  if (say(x.biten)) return 'yuk';
  return x.planli === 'ara' ? 'ara' : 'plan';
}

function haftaGrafik(rows) {
  const l = rows.slice(0, 18);
  const w = 322 / l.length; const bw = Math.min(24, w - 3.5);
  const deg = l.map((x) => [x.bu, x.hafif, x.biten].find(say) ?? null);
  const mx = Math.max(1, ...deg.map((x) => x || 0), ...l.map((x) => x.ust || 0));
  const Y = (v) => r1(150 - (v / mx) * 118);
  const X = (i) => r1(i * w + (w - bw) / 2);
  let o = '';
  l.forEach((x, i) => { if (say(x.alt) && say(x.ust)) o += `<rect class="hbd" x="${r1(i * w)}" y="${Y(x.ust)}" width="${r1(w + 0.3)}" height="${r1(Y(x.alt) - Y(x.ust))}"/>`; });
  l.forEach((x, i) => {
    const t = haftaTip(x);
    if (deg[i] != null) o += `<rect class="hb-${t}" x="${X(i)}" y="${Y(deg[i])}" width="${r1(bw)}" height="${r1(150 - Y(deg[i]))}" rx="3"/><text class="vl" x="${r1(X(i) + bw / 2)}" y="${Y(deg[i]) - 5}" text-anchor="middle">${sayiYaz(deg[i])}</text>`;
    else o += `<rect class="hb-bos" x="${X(i)}" y="${t === 'ara' ? 142 : 122}" width="${r1(bw)}" height="${t === 'ara' ? 7 : 27}" rx="3"/>`;
    if (i % 3 === 2) o += `<text class="ax" x="${r1(X(i) + bw / 2)}" y="168" text-anchor="middle">${esc(x.hafta)}</text>`;
  });
  return svg(322, 174, 'Haftalık km', `${o}<line class="cz" x1="0" x2="322" y1="150.5" y2="150.5"/>`);
}

function hafta(D) {
  const s = D.donem.find((x) => /^Son 28/.test(x.ad)) || {};
  const [bas, ...sat] = D.son28.length ? D.son28 : [[]];
  const km = sat.find((r) => /^km/.test(r[0]));
  const d = km ? durum(km[km.length - 1]) : null;
  const ust = kart('Son 28 gün', `<div class="rp-dev"><p><b>${sayiYaz(s.kmhf)}</b> km/hafta</p>${d ? st(d) : ''}</div>${bant(s.kmhf, D.ayar.kmAlt, D.ayar.kmUst, true)}${D.haftaNot ? `<p class="rp-not">${esc(D.haftaNot)}</p>` : ''}`);
  const gr = D.hafta.length ? kart('Haftalık km', haftaGrafik(D.hafta) + lejant([['hb-bu', 'bu hafta'], ['hb-yuk', 'yük'], ['hb-hafif', 'hafif'], ['hb-bos', 'plan'], ['hbd', 'hedef bandı']]), 'en yeni solda') : '';
  const kiyas = sat.length ? kart('Önceki 28 güne göre', tablo(['', ...bas.slice(1, -1).map((x) => x.replace(/ 28$/, '')), ''], sat.map((r) => [esc(r[0]), esc(r[1]), ...r.slice(2, -1).map(soluk), st(durum(r[r.length - 1]))]), 'rp-t5')) : '';
  const en = Math.max(60, ...D.etiket.map((x) => x.gun || 0));
  // CSS testinin süresi ayrı (geçerlilik günü); diğer işlerde 14 günden uzun ara dikkat, 45 günden uzunu eksik.
  const cls = (x) => (/^CSS/.test(x.ad) ? 's1' : x.gun > 45 ? 'bad' : x.gun > 14 ? 'warn' : 's1');
  const etk = D.etiket.length ? kart('En son ne zaman yaptım?', D.etiket.map((x) => `<div class="rp-hb"><b>${esc(x.ad)}</b>${cubuk(Math.max(0.02, (x.gun || 0) / en), cls(x))}<span>${x.gun ? `${sayiYaz(x.gun, 0)} gün` : 'bugün'}</span></div>`).join('')) : '';
  const smx = Math.max(1, ...D.siddet.flatMap((x) => [x.hedef || 0, x.gercek || 0])) * 1.1;
  const sid = D.siddet.length ? kart('Şiddet dağılımı', D.siddet.map((x) => `<div class="rp-hb sd"><b>${esc(x.ad)}</b>${svg(200, 22, `${x.ad}: gerçek %${x.gercek}, hedef %${x.hedef}`, `<rect class="trk" x="0" y="4" width="200" height="14" rx="4"/><rect class="f1" x="0" y="4" width="${r1((200 * (x.gercek || 0)) / smx)}" height="14" rx="4"/><rect class="imlec" x="${r1((200 * (x.hedef || 0)) / smx - 1.5)}" y="0" width="3" height="22" rx="1.5"/>`)}<span>%${sayiYaz(x.gercek, 0)}</span></div>`).join('') + '<p class="rp-sub">Mavi yüzdüğün pay, dik çizgi hedef.</p>', D.ayar.faz || '') : '';
  return ust + gr + gunluk(D) + kiyas + etk + sid;
}

// --- Faz -----------------------------------------------------------------------

function faz(D) {
  const s = D.secim[0] || {};
  const f = D.fazlar.find((x) => x.faz === s.faz) || {};
  const h = D.olcut.map((x) => ({ ...x, d: durum(x.hukum), oran: hedefOran(x.gercek, x.esik) }));
  const n = (k) => h.filter((x) => x.d.kod === k).length;
  const top = s.bas && s.son ? gunFark(s.bas, s.son) + 1 : null;
  const gun = top ? Math.max(0, Math.min(top, gunFark(s.bas, D.ayar.bugun) + 1)) : null;
  const sayac = [['ok', 'iyi'], ['warn', 'sınırda'], ['bad', 'tutmadı'], ['wait', 'belirsiz']].filter(([k]) => n(k)).map(([k, ad]) => st({ kod: k, ad: `${n(k)} ${ad}` })).join('');
  const sira = ['ok', 'warn', 'bad', 'wait'].flatMap((k) => h.filter((x) => x.d.kod === k));
  const bas = kart([s.faz, f.ad].filter(Boolean).join(' · ') || 'Faz', `${top ? `<div class="rp-ara"><span>${gg(s.bas)}</span><b>${gun}. gün / ${top}</b><span>${gg(s.son)}</span></div>${cubuk(gun / top, 'y')}` : ''}<div class="rp-dilim">${sira.map((x) => `<i class="${x.d.kod}"></i>`).join('')}</div><div class="rp-ara">${sayac}</div>`);
  const hed = h.length ? kart('Hedefler', sira.map((x) => `<div class="rp-hd"><div><b>${esc(x.ad.replace(/, ortanca$/, ''))}</b><span class="n">${esc(x.gercek.replace(/ \(ortanca\)$/, ''))}</span></div><div>${st(x.d)}<small>hedef ${esc(x.esik)}</small></div>${x.oran != null ? cubuk(x.oran, x.d.kod) : ''}</div>`).join('')) : bos('Bu faz için hedef girilmemiş.');
  const fz = D.fazOzet.slice().reverse();
  const yan = fz.length ? kart('Fazlar yan yana', tablo(['', ...fz.map((x) => x.faz)], [['Yüzme', 'yuzme', 0], ['km', 'km', 1], ['Yoğunluk, m/dk', 'mdk', 1], ['Teknik payı', 'teknik', -1], ['Kara idmanı', 'kara', 0]].map(([ad, k, o]) => [ad, ...fz.map((x, i) => { const v = o < 0 ? (say(x[k]) ? `%${Math.round(x[k] * 100)}` : '–') : sayiYaz(x[k], o); return i ? soluk(v) : v; })]))) : '';
  const on = D.fazOneri ? kart('Sonraki faz için öneri', `<div class="rp-on">${['yavaşla', 'aynen devam', 'hızlan'].map((x) => `<b class="${x === D.fazOneri ? 'on' : ''}">${x[0].toLocaleUpperCase('tr')}${x.slice(1)}</b>`).join('')}</div><p class="rp-sub">Son 14 günde ağrı 1 ya da üstüyse yavaşla, dört ışık da yeşilse hızlan, değilse aynen devam. Kararı sen verirsin.</p>`) : '';
  return bas + hed + yan + on;
}

// --- Gelişim ---------------------------------------------------------------------

/** Aynı tarih ekseninde dört şerit: mesafe, tempo, kulaç, nabız. Kolonlara dokunulur. */
function seritler(l, secili) {
  const n = l.length; const L = 58;
  const X = (i) => r1(n === 1 ? L + 20 : L + 14 + (i * (330 - L - 28)) / (n - 1));
  const kol = n === 1 ? 60 : Math.min(60, (330 - L - 28) / (n - 1));
  const mx = Math.max(...l.map((x) => x.m || 0), 1);
  const ayni = l.every((x) => x.m === l[0].m);
  let o = `<rect class="scl" x="${r1(X(secili) - Math.min(16, kol / 2))}" y="0" width="${r1(Math.min(32, kol))}" height="322" rx="8"/>`;
  l.forEach((x, i) => {
    const h = ayni ? 18 : Math.max(4, ((x.m || 0) / mx) * 38);
    o += `<rect class="${i === secili ? 'f1' : 'f1d'}" x="${r1(X(i) - 9)}" y="${r1(64 - h)}" width="18" height="${r1(h)}" rx="3"/><text class="vl" x="${X(i)}" y="${r1(59 - h)}" text-anchor="middle">${esc(x.m ?? '')}</text>`;
  });
  const serit = (y0, al, yaz, cls, ters, enaz) => {
    const v = l.map(al).filter(say);
    o += `<line class="cz" x1="0" x2="330" y1="${y0 - 10}" y2="${y0 - 10}"/>`;
    if (!v.length) return;
    let lo = Math.min(...v); let hi = Math.max(...v);
    if (hi - lo < enaz) { const c = (hi + lo) / 2; lo = c - enaz / 2; hi = c + enaz / 2; }
    const Y = (q) => { const t = (q - lo) / (hi - lo); return r1(y0 + 44 - (ters ? 1 - t : t) * 26); };
    const p = l.map((x, i) => (say(al(x)) ? [X(i), Y(al(x)), yaz(al(x)), i] : null)).filter(Boolean);
    o += `<polyline class="ln ${cls}" points="${p.map((q) => `${q[0]},${q[1]}`).join(' ')}"/>${p.map((q) => `<circle class="dt ${cls}" cx="${q[0]}" cy="${q[1]}" r="${q[3] === secili ? 5.5 : 4}"/><text class="vl" x="${q[0]}" y="${r1(q[1] - 9)}" text-anchor="middle">${q[2]}</text>`).join('')}`;
  };
  serit(86, (x) => x.tempo, tempoYaz, 's1', true, 8);
  serit(160, (x) => x.kulac, (v) => sayiYaz(v, 1, true), 's2', false, 2);
  serit(234, (x) => (x.supheli ? null : x.nabiz), (v) => sayiYaz(v, 0), 's3', false, 30);
  l.forEach((x, i) => {
    if (x.supheli) o += `<text class="vl sup" x="${X(i)}" y="276" text-anchor="middle">${esc(x.nabiz)}?</text>`;
    if (x.hedefDegisti) { const c = r1((X(i) + X(i + 1)) / 2); o += `<line class="kes" x1="${c}" x2="${c}" y1="76" y2="284"/>`; }
    const s = i === secili ? ' on' : '';
    o += `<text class="gn${s}" x="${X(i)}" y="300" text-anchor="middle">${x.tarih.slice(8, 10)}</text><text class="ax" x="${X(i)}" y="314" text-anchor="middle">${AY[+x.tarih.slice(5, 7) - 1]}</text><rect class="dok" data-rp-gun="${i}" x="${r1(X(i) - kol / 2)}" y="0" width="${r1(kol)}" height="322"/>`;
  });
  [['Mesafe', 'm', 50], ['Tempo', '/100 m', 112], ['Kulaç', '/25 m', 186], ['Nabız', 'ortalama', 260]].forEach(([a, b, y]) => { o += `<text class="et" x="0" y="${y}">${a}</text><text class="ax" x="0" y="${y + 14}">${b}</text>`; });
  return svg(330, 324, 'Mesafe, tempo, kulaç ve nabız', o);
}

function gelisim(D, ui) {
  const var_ = SERILER.filter(([k]) => D[k].length);
  const k = var_.some(([x]) => x === ui.seri) ? ui.seri : (var_[0] || [])[0];
  const ok = (a, b) => `${a} → ${b}`;
  const sec = var_.length ? `<div class="rp-sb"><span>Tempo /100</span><span>Kulaç /25</span><span>Nabız</span></div>${var_.map(([id, ad]) => {
    const s = D.seri.find((x) => x.ad === ad) || {};
    return `<button class="rp-ss${id === k ? ' on' : ''}" data-rp-seri="${id}"><b>${ad}</b><span>${ok(tempoYaz(s.t0), tempoYaz(s.t1))}</span><span>${ok(sayiYaz(s.k0, 1, true), sayiYaz(s.k1, 1, true))}</span><span>${ok(sayiYaz(s.n0, 0), sayiYaz(s.n1, 0))}</span></button>`;
  }).join('')}<p class="rp-sub ort">Sezonun ilk 3 kaydı → son 3 kaydı, ortanca.</p>` : bos('Bu sezon düzenli set kaydı yok.');
  let ayr = '';
  if (k) {
    const l = seriModel(D[k], D.ayar.nabizSapma).slice(0, 10);
    const i = Math.min(ui.gun || 0, l.length - 1);
    const [x, y] = [l[i], l[i + 1]];
    const set = (q) => `${q.tekrar}×${q.m}`;
    const hb = (q) => (say(q.nabiz) ? `${sayiYaz(q.nabiz, 0)}${q.supheli ? '?' : ''}` : '–');
    const kt = [['Set', set(x), y && set(y)], ['Tempo', tempoYaz(x.tempo), y && tempoYaz(y.tempo)], ['Kulaç', sayiYaz(x.kulac, 1, true), y && sayiYaz(y.kulac, 1, true)], ['Nabız', hb(x), y && hb(y)]];
    const acik = [l.length > 1 ? 'Bir güne dokun, değerleri yukarıda açılsın.' : '', 'Tempo çizgisi yükselirse hızlanıyorsun.', l.some((q) => q.hedefDegisti) ? 'Kesik çizgide hedef tempo değişti.' : '', l.some((q) => q.supheli) ? 'Soru işaretli nabız şüpheli, çizgiye katılmadı.' : ''].filter(Boolean).join(' ');
    ayr = kart(SERILER.find(([q]) => q === k)[1], `<div class="rp-dk">${kt.map(([a, b, c]) => `<div><span>${a}</span><b>${esc(b)}</b><small>${!c ? '' : c === b ? 'önce aynı' : `önce ${esc(c)}`}</small></div>`).join('')}</div>${seritler(l, i)}<p class="rp-not">${acik}</p>`, gg(x.tarih));
  }
  const css = D.css.length ? kart('CSS testleri', tablo(['Tarih', 'Yöntem', '/100', ''], D.css.map((x, i) => [`${gg(x.tarih)}.${x.tarih.slice(2, 4)}`, soluk(x.yontem), tempoYaz(x.sn), i === 0 && x.kalan > 0 ? st({ kod: 'ok', ad: `${sayiYaz(x.kalan, 0)} gün geçerli` }) : st({ kod: i ? 'wait' : 'warn', ad: i ? 'eski' : 'yeni test gerekli' })])), '', 'Yalnız aynı yöntemler kıyaslanır.') : '';
  return verim(D) + sec + ayr + rekorKart(D) + css;
}

// --- Vücut ---------------------------------------------------------------------

const agriSinif = (v) => (v >= 1 ? 'a2' : v > 0 ? 'a1' : 'a0');

function vucut(D, ui) {
  const l = yeniden(D.gunler);
  if (!l.length) return bos('Bu sezon yüzme kaydı yok.');
  const ust = `<div class="rp-g3">${EKLEM.map(([k, ad]) => `<div class="rp-c"><b>${ad}</b><p class="rp-kv"><b>${agrisiz(l, k)}</b></p><p class="rp-ka">yüzmedir ağrısız</p></div>`).join('')}</div>`;
  const sec = ui.kutu ? l.find((x) => x.tarih === ui.kutu) : null;
  const not = sec ? `<div class="rp-not"><b>${gg(sec.tarih)}</b> · ${EKLEM.map(([k, , ad]) => `${ad} ${sayiYaz(sec[k] || 0)}`).join(' · ')}<br>${esc(sec.not || 'Not yazılmamış.')}</div>` : '';
  const har = aylar(l).map((a) => `<div class="rp-ay"><div class="rp-ayh"><b>${a.ad}</b><small>${a.gunler.length} yüzme</small></div>${EKLEM.map(([k, , ad]) => `<div class="rp-ays"><span>${ad}</span><div>${a.gunler.map((x) => `<button class="${agriSinif(x[k])}${x.tarih === ui.kutu ? ' on' : ''}" data-rp-kutu="${x.tarih}" aria-label="${gg(x.tarih)} ${ad} ${sayiYaz(x[k] || 0)}"></button>`).join('')}</div><b>${a.gunler.filter((x) => x[k] > 0).length}</b></div>`).join('')}</div>`).join('');
  const agri = kart('Ağrı haritası', `${not}${har}${lejant([['a1', 'hafif (0,5)'], ['a2', '1 ve üstü'], ['a0', 'ağrı girilmedi']])}`, 'en yeni solda', 'Her kutu bir yüzme, sağdaki sayı ağrılı yüzmeler. Dokununca o günün notu açılır.');
  const [, ...sat] = D.koruyan.length ? D.koruyan : [[]];
  const kor = sat.length ? kart('Omzu koruyan işler', tablo(['', 'Gerçek', 'Hedef', ''], sat.map((r) => [esc(r[0]), esc(r[1]), soluk(r[2] || ''), r[3] ? st(durum(r[3])) : '']))) : '';
  const nt = l.filter((x) => x.not).slice(0, 3);
  const notlar = nt.length ? kart('Son notların', nt.map((x) => `<div class="rp-nt"><b>${gg(x.tarih)}</b><p>${esc(x.not)}</p></div>`).join('')) : '';
  return ust + agri + kor + notlar;
}

// --- Yarış ---------------------------------------------------------------------

const yuzde = (s) => { const m = /(\d+(?:,\d+)?)/.exec(String(s || '')); return m ? Number(m[1].replace(',', '.')) : null; };

function yarisGrafik(sat, ay) {
  const p = sat.map((r) => ({ yil: r[0], v: yuzde(r[5]) })).filter((x) => x.v != null).slice(0, 12);
  if (p.length < 2) return '';
  const hd = [ay.genelIyi, ay.genelNormal, ay.genelZayif].filter(say);
  const lo = Math.min(...p.map((x) => x.v), ...hd) - 2; const hi = Math.max(...p.map((x) => x.v));
  const X = (i) => r1(16 + (i * 290) / (p.length - 1)); const Y = (v) => r1(24 + ((v - lo) / (hi - lo || 1)) * 128);
  return svg(322, 186, 'Genel sıralama yüzdesi', hd.map((v) => `<line class="hdf" x1="0" x2="322" y1="${Y(v)}" y2="${Y(v)}"/>`).join('') + p.map((x, i) => `<circle class="dt ${i ? 's1' : 'sy'}" cx="${X(i)}" cy="${Y(x.v)}" r="${i ? 5 : 7}"/><text class="vl" x="${X(i)}" y="${r1(Y(x.v) + (hd.length && x.v >= hd[0] && x.v < 60 ? 20 : -10))}" text-anchor="middle">%${sayiYaz(x.v, 0)}</text><text class="ax" x="${X(i)}" y="182" text-anchor="middle">’${esc(x.yil.slice(-2))}</text>`).join(''));
}

function yaris(D, ui) {
  const kalan = D.ayar.yaris && D.ayar.bugun ? Math.max(0, Math.round(gunFark(D.ayar.bugun, D.ayar.yaris) / 7)) : null;
  const by = D.yil[0] || {};
  const ust = `<div class="rp-g2"><div class="rp-c"><b>Yarışa kalan</b><p class="rp-kv"><b>${kalan ?? '–'}</b> hafta</p><p class="rp-ka">${D.ayar.yaris ? `yaklaşık ${gg(D.ayar.yaris)}` : ''}</p></div><div class="rp-c"><b>Bu yıl</b><p class="rp-kv"><b>${sayiYaz(by.km, 0)}</b> km</p><p class="rp-ka">${sayiYaz(by.yuzme, 0)} yüzme, ${sayiYaz(by.saat, 0)} saat</p></div></div>`;
  // Başlıklar tablodan: Yıl, Süre, Kaz. oranı, Kategori sırası, Kat%, Gen%, Akıntı
  const [, ...bg] = D.bogaz.length ? D.bogaz : [[]];
  const ay = D.ayar;
  const bog = bg.length ? kart(`Boğaziçi · ${bg.length} yarış`, `${yarisGrafik(bg, ay)}${tablo(['Yıl', 'Süre', 'Sıra', 'Kat.', 'Genel', 'Akıntı'], bg.map((r) => [esc(r[0]), esc(r[1]), soluk(r[3].replace(/\s/g, '')), soluk(r[4]), esc(r[5]), `<small>${esc(r[6])}</small>`]), 'rp-t6')}`, 'en yeni solda', `Genel sıralama yüzdesi, yukarısı daha iyi.${say(ay.genelIyi) ? ` Yeşil çizgiler hedef: iyi akıntı %${ay.genelIyi}, normal %${ay.genelNormal}, zayıf %${ay.genelZayif}.` : ''}`) : '';
  const [, ...dg] = D.digerYaris.length ? D.digerYaris : [[]];
  const dig = dg.length ? kart('Diğer açık su yarışları', tablo(['Yarış', 'Süre', 'Kat.', 'Genel'], dg.map((r) => [`${esc(r[1].split(' · ')[0])}<small>${esc([r[0], r[1].split(' · ')[1]].filter(Boolean).join(' · '))}</small>`, esc(r[2]), soluk(r[3]), esc(r[4])]))) : '';
  const yl = D.yil.filter((x) => /^\d{4}$/.test(x.yil));
  const mx = Math.max(1, ...yl.map((x) => x.km || 0));
  const top = (k) => yl.reduce((a, x) => a + (x[k] || 0), 0);
  const yil = yl.length ? kart('Yıllık toplamlar', `${yl.map((x, i) => `<button class="rp-yl${x.yil === ui.yil ? ' on' : ''}" data-rp-yil="${esc(x.yil)}"><b>${esc(x.yil)}</b>${cubuk((x.km || 0) / mx, i ? 's1' : 'y')}<span>${sayiYaz(x.km, 0)} km</span><small>${sayiYaz(x.yuzme, 0)} yüzme · ${sayiYaz(x.kmhf)} km/hf${x.t800 ? ` · 800 m ${tempoYaz(x.t800)}` : ''}</small>${x.yil === ui.yil ? `<small>En uzun ${sayiYaz(x.enuzun, 0)} m · ortalama ${sayiYaz(x.ortm, 0)} m · ${say(x.saat) ? `${sayiYaz(x.saat, 0)} saat · ` : ''}14 günden uzun ara ${sayiYaz(x.ara14, 0)}</small>` : ''}</button>`).join('')}<div class="rp-top"><b>Toplam</b><span>${sayiYaz(top('yuzme'), 0)} yüzme · ${sayiYaz(top('km'), 0)} km</span></div>`, 'takvim yılı', 'Bir yıla dokununca ayrıntısı açılır.') : '';
  const [ah, ...as] = D.aylik.length ? D.aylik : [[]];
  const amx = Math.max(1, ...as.flatMap((r) => r.slice(1).map((x) => yuzde(x) || 0)));
  const hucre = (x) => { const v = yuzde(x); return `<i class="h${v ? Math.min(4, 1 + Math.floor((v / amx) * 4)) : 0}">${v ? sayiYaz(v, 0) : '·'}</i>`; };
  const ayk = as.length ? kart('Aylık km', `<table class="rp-isi"><tr><th></th>${ah.slice(1).map((x) => `<th>’${esc(x.slice(-2))}</th>`).join('')}</tr>${as.map((r) => `<tr><th>${esc(r[0])}</th>${r.slice(1).map((x) => `<td>${hucre(x)}</td>`).join('')}</tr>`).join('')}</table>`, 'renk belirginleştikçe artar') : '';
  return ust + yarisSuresi(D) + bog + dig + yil + ayk;
}

// --- Sezon -----------------------------------------------------------------------

const gunEkle = (k, n) => new Date((gunNo(k) + n) * 864e5).toISOString().slice(0, 10);
const pzt = (k) => gunEkle(k, -((gunNo(k) + 3) % 7));
/** "5,7 - 7,0 km" → [5.7, 7]; "4,0 km" → [3.8, 4.2]; okunamazsa null. */
export function kmBandi(s) {
  const a = (String(s || '').match(/\d+(?:,\d+)?/g) || []).map((x) => Number(x.replace(',', '.')));
  return a.length > 1 ? [Math.min(a[0], a[1]), Math.max(a[0], a[1])] : a.length ? [a[0] - 0.2, a[0] + 0.2] : null;
}

/** Sezon haftaları, eskiden yeniye: { p, faz, km, bant, tip: yuk|hafif|ara, durum: gecmis|bu|gelecek, yuzmeler }. */
export function sezonHaftalari(D) {
  const fz = D.fazlar.filter((x) => x.bas && x.son);
  if (!fz.length || !D.ayar.bugun) return [];
  const bu = pzt(D.ayar.bugun);
  const hafifler = new Set(D.hafta.filter((x) => say(x.hafif)).map((x) => x.hafta));
  const kapsar = (p, tip) => D.takvim.some((t) => t.tip === tip && t.bas && t.son && Math.min(gunNo(t.son), gunNo(p) + 6) - Math.max(gunNo(t.bas), gunNo(p)) >= 3);
  const out = [];
  for (let p = pzt(fz[0].bas); p <= fz[fz.length - 1].son && out.length < 60; p = gunEkle(p, 7)) {
    const son = gunEkle(p, 6);
    const orta = gunEkle(p, 3);
    const faz = fz.find((x) => orta >= x.bas && orta <= x.son) || fz.find((x) => son >= x.bas && p <= x.son) || null;
    const km = D.yuzmeler.filter((x) => x[0] >= p && x[0] <= son).reduce((a, x) => a + x[1], 0) / 1000;
    out.push({ p, faz, km, bant: faz && kmBandi(faz.haftalik), durum: p < bu ? 'gecmis' : p === bu ? 'bu' : 'gelecek',
      tip: kapsar(p, 'ara') ? 'ara' : kapsar(p, 'hafif') || (p <= bu && hafifler.has(gg(p))) ? 'hafif' : 'yuk', yuzmeler: D.gunler.filter((x) => x.tarih >= p && x.tarih <= son) });
  }
  return out;
}

/** Bu hafta daha planlı yüzme varsa haftanın biteceği km; yoksa null. */
function haftaPlani(D, h) {
  const son = gunEkle(h.p, 6);
  const m = D.sirada.filter((x) => x.m > 0 && x.bas > D.ayar.bugun && x.bas <= son).reduce((a, x) => a + x.m, 0);
  return m ? { m, km: h.km + m / 1000 } : null;
}

const hedefYeri = (km, [a, u]) => (km < a - 0.05 ? 'altında' : km > u + 0.05 ? 'üstünde' : 'içinde');

export function sezonHukum(D) {
  const h = sezonHaftalari(D).find((x) => x.durum === 'bu');
  if (!h || !h.bant) return '';
  if (h.tip === 'ara') return 'Bu hafta planlı ara. Rotan dönüşte devam ediyor.';
  const p = haftaPlani(D, h);
  if (p) return `Planladığın ${sayiYaz(p.m, 0)} m ile haftayı ${sayiYaz(p.km)} km’de, rotanın ${hedefYeri(p.km, h.bant)} kapatırsın.`;
  return `Bu hafta ${sayiYaz(h.km)} km yüzdün, rotanın ${{ altında: 'altındasın', üstünde: 'üstündesin', içinde: 'içindesin' }[hedefYeri(h.km, h.bant)]}.`;
}

// Yarıştan kaç hafta önce kaç dakika kesintisiz: antrenör önerisi, tablodan gelmez.
const BASAMAK = [[21, 50], [9, 60], [4, 75]];

/** Takvimdeki sıradaki "CSS testi". Eski testin geçerlilik bitişi (Sırada satırı) test günü değildir. */
export const cssTesti = (D) => D.takvim.filter((x) => /^CSS testi/.test(x.ne) && x.bas && x.bas >= D.ayar.bugun).sort((a, b) => (a.bas < b.bas ? -1 : 1))[0] || null;

/** Boğaz rotası: su = haftalık km hedefi, nokta = yüzülen hafta; yarış üstte, sezon başı altta. */
function rota(D, H) {
  const n = H.length;
  const rh = Math.max(8, Math.min(14, 490 / n));
  const ust = 22; const boy = r1(n * rh);
  const Y = (i) => r1(ust + (n - 0.5 - i) * rh);
  const plan = haftaPlani(D, H.find((x) => x.durum === 'bu') || H[0]);
  const v = H.flatMap((x) => [...(x.bant || []), ...(x.durum !== 'gelecek' && x.km ? [x.km] : [])]).concat(plan ? [plan.km] : []);
  if (!v.length) return '';
  const lo = Math.min(...v) - 0.8; const hi = Math.max(...v) + 0.9;
  const X = (k) => r1(58 + ((k - lo) / (hi - lo)) * 220);
  let son = [lo, lo];
  const bant = H.map((x) => (son = x.bant || son));
  const kenar = (k) => Array.from({ length: n + 1 }, (_, q) => {
    const w = q >= n - 1 ? [n - 1] : [q - 2, q - 1, q, q + 1].map((z) => Math.max(0, Math.min(n - 1, z)));
    return [X(w.reduce((a, z) => a + bant[z][k], 0) / w.length), r1(ust + (n - q) * rh)];
  });
  const yol = (a) => `M${a[0].join(' ')}${a.slice(1, -1).map((p, i) => ` Q${p.join(' ')} ${r1((p[0] + a[i + 2][0]) / 2)} ${r1((p[1] + a[i + 2][1]) / 2)}`).join('')} L${a[a.length - 1].join(' ')}`;
  const [a, b] = [kenar(0), kenar(1)];
  let o = `<rect class="kara" x="58" y="${ust}" width="220" height="${boy}" rx="10"/><path class="su" d="${yol(a)} L${yol(b.slice().reverse()).slice(1)}Z"/><path class="kiyi" d="${yol(a)}"/><path class="kiyi" d="${yol(b)}"/>`;
  for (let k = Math.ceil(lo); k <= hi; k++) if (k % 2 === 0) o += `<line class="iz" x1="${X(k)}" x2="${X(k)}" y1="${ust}" y2="${ust + boy}"/><text class="ax" x="${X(k)}" y="${ust + boy + 17}" text-anchor="middle">${k} km</text>`;
  D.fazlar.forEach((f, z) => {
    const ix = H.map((x, i) => (x.faz === f ? i : -1)).filter((i) => i >= 0);
    if (!ix.length) return;
    if (z) o += `<line class="fzc" x1="0" x2="278" y1="${r1(Y(ix[0]) + rh / 2)}" y2="${r1(Y(ix[0]) + rh / 2)}"/>`;
    o += `<text class="et${f.faz === D.ayar.faz ? ' on' : ''}" x="0" y="${r1((Y(ix[0]) + Y(ix[ix.length - 1])) / 2 + 4)}">${esc(f.faz)}</text>`;
  });
  H.forEach((x, i) => { if (x.tip === 'ara') o += `<rect class="arb" x="58" y="${r1(Y(i) - rh / 2 + 1)}" width="220" height="${r1(rh - 2)}"/>${H[i + 1] && H[i + 1].tip === 'ara' ? '' : `<text class="ax" x="273" y="${r1(Y(i) + 4)}" text-anchor="end">ara</text>`}`; });
  // yol işaretleri: kesintisiz yüzme basamakları ve CSS testi (yalnız gelecekte)
  const css = cssTesti(D);
  const isaret = [];
  if (D.ayar.yaris) BASAMAK.forEach(([w, dk]) => isaret.push([gunEkle(D.ayar.yaris, -7 * w), `${dk} dk kesintisiz`, 'sm']));
  if (css) isaret.push([css.bas, 'CSS testi', 'smc']);
  isaret.forEach(([t, ad, c]) => {
    const i = H.findIndex((x) => x.p === pzt(t));
    if (i < 0 || H[i].durum === 'gecmis') return;
    const cx = r1((a[i][0] + b[i][0]) / 2);
    const sagda = c === 'smc' && Math.max(b[i][0], b[i + 1][0]) + 70 <= 278; // yan haftadaki basamağın yazısına binmesin
    o += `<circle class="${c}" cx="${cx}" cy="${Y(i)}" r="6"/><text class="smt" x="${r1(sagda ? Math.max(b[i][0], b[i + 1][0]) + 8 : Math.min(a[i][0], a[i + 1][0]) - 9)}" y="${r1(Y(i) + 4.5)}"${sagda ? '' : ' text-anchor="end"'}>${ad}</text>`;
  });
  const g = H.map((x, i) => [x, i]).filter(([x]) => x.durum !== 'gelecek' && (x.km > 0 || x.durum === 'bu'));
  o += `<polyline class="iz2" points="${g.map(([x, i]) => `${X(Math.max(lo, x.km))},${Y(i)}`).join(' ')}"/>`;
  g.forEach(([x, i]) => {
    const c = x.durum === 'bu' ? 'kb' : x.tip === 'hafif' ? 'kh' : x.bant && x.km < x.bant[0] - 0.05 ? 'kd' : 'ki';
    o += `<circle class="${c}" cx="${X(Math.max(lo, x.km))}" cy="${Y(i)}" r="${c === 'kb' ? 7 : 4.6}"/>`;
    if (c === 'kb') {
      o += `<text class="vl" x="${X(Math.max(lo, x.km)) - 11}" y="${Y(i) + 5}" text-anchor="end">${sayiYaz(x.km)}</text>`;
      if (plan) o += `<path class="yarin" d="M${X(x.km) + 8} ${Y(i)}H${X(plan.km) - 7}"/><circle class="yk" cx="${X(plan.km)}" cy="${Y(i)}" r="5.5"/><text class="vl" x="${X(plan.km) + 9}" y="${Y(i) + 5}">${sayiYaz(plan.km)}</text>`;
    }
    x.yuzmeler.slice(0, 4).forEach((y, t) => { o += `<rect class="${EKLEM.some(([k]) => y[k] > 0) ? 'agv' : 'agy'}" x="${288 + t * 9}" y="${r1(Y(i) - 3.7)}" width="7.4" height="7.4" rx="2"/>`; });
  });
  const ilk = g.length ? Y(g[g.length - 1][1]) : ust + boy;
  if (g.length) o += `<text class="ax" x="322" y="${r1(ilk - 13)}" text-anchor="end">yüzme</text>`;
  const bx = r1((a[n][0] + b[n][0]) / 2);
  const sag = bx > 190;
  o += `<path class="bay" d="M${bx} 25V2"/><path class="bayf" d="M${bx} 2l15 5.5-15 5.5z"/><text class="vl" x="${sag ? bx - 8 : bx + 21}" y="13"${sag ? ' text-anchor="end"' : ''}>Boğaziçi${D.ayar.yaris ? ` · ${gg(D.ayar.yaris)}` : ''}</text>`;
  return svg(322, r1(ust + boy + 24), 'Haftalık km ve hedef bandı, yarış üstte', o);
}

const yuzmeSatiri = (D, x) => {
  const s = anahtarSet(D, x.tarih);
  return `<button class="rp-ys" data-rp-yuzme="${x.tarih}"><b>${gg(x.tarih)}</b><span>${sayiYaz(x.m, 0)} m${s ? ` · ${esc(s.ad)}` : ''}</span><i aria-hidden="true">›</i></button>`;
};

/** Eylül–Ağustos sezonları: bu sezon, bir önceki ve ondan önceki en çok yüzülen iki sezon; haftalık biriken km. */
export function sezonKiyas(D) {
  if (!D.ayar.bugun) return [];
  const yil = (k) => Number(k.slice(0, 4)) - (k.slice(5, 7) < '09' ? 1 : 0);
  const top = new Map();
  D.yuzmeler.forEach(([t, m]) => { const y = yil(t); if (!top.has(y)) top.set(y, []); top.get(y).push([gunNo(t) - gunNo(`${y}-09-01`), m / 1000]); });
  const bu = yil(D.ayar.bugun);
  const km = (y) => (top.get(y) || []).reduce((a, x) => a + x[1], 0);
  const ilk = Math.min(...top.keys()); // ilk sezon yarım olabilir: kayıt o sezonun ortasında başlamış
  const eski = [...top.keys()].filter((y) => y < bu - 1 && y > ilk).sort((a, b) => km(b) - km(a)).slice(0, 2);
  return [bu, ...(top.has(bu - 1) ? [bu - 1] : []), ...eski].map((y) => {
    const g = top.get(y) || [];
    const son = y === bu ? gunNo(D.ayar.bugun) - gunNo(`${bu}-09-01`) : 364;
    const p = [];
    for (let d = 0; d < son; d += 7) p.push([d, g.filter((x) => x[0] <= d).reduce((a, x) => a + x[1], 0)]);
    p.push([son, g.filter((x) => x[0] <= son).reduce((a, x) => a + x[1], 0)]);
    return { ad: `${String(y).slice(2)}-${String(y + 1).slice(2)}`, bu: y === bu, p };
  });
}

function kiyasGrafik(l) {
  const mx = Math.max(50, ...l.flatMap((s) => s.p.map((q) => q[1])));
  const X = (d) => r1(294 - (d / 364) * 254); const Y = (v) => r1(150 - (v / mx) * 134);
  const adim = mx > 300 ? 200 : mx > 120 ? 100 : 50;
  let o = '';
  for (let v = 0; v <= mx; v += adim) o += `<line class="cz" x1="40" x2="294" y1="${Y(v)}" y2="${Y(v)}"/><text class="ax" x="322" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
  const uc = l.filter((s) => !s.bu).map((s, i) => ({ s, i, y: Y(s.p[s.p.length - 1][1]) + 4 })).sort((a, b) => a.y - b.y);
  uc.forEach((u, i) => { if (i && u.y - uc[i - 1].y < 15) u.y = uc[i - 1].y + 15; });
  uc.forEach((u) => { o += `<polyline class="ln e${u.i}" points="${u.s.p.map((q) => `${X(q[0])},${Y(q[1])}`).join(' ')}"/><text class="ax" x="0" y="${r1(u.y)}">${u.s.ad}</text>`; });
  const b = l.find((s) => s.bu);
  if (b) {
    const [d, v] = b.p[b.p.length - 1];
    const saga = X(d) < 130;
    o += `<polyline class="ln sy" points="${b.p.map((q) => `${X(q[0])},${Y(q[1])}`).join(' ')}"/><circle class="dt sy" cx="${X(d)}" cy="${Y(v)}" r="6"/><text class="vl" x="${saga ? X(d) + 10 : X(d) - 9}" y="${saga ? Y(v) + 18 : Y(v) - 7}"${saga ? '' : ' text-anchor="end"'}>${b.ad} · ${sayiYaz(v, 0)} km</text>`;
  }
  [['Ağu', 349], ['May', 257], ['Şub', 167], ['Kas', 75], ['Eyl', 14]].forEach(([m, d]) => { o += `<text class="ax" x="${X(d)}" y="168" text-anchor="middle">${m}</text>`; });
  return svg(322, 172, 'Sezonların biriken km karşılaştırması', o);
}

function sezon(D, ui) {
  const H = sezonHaftalari(D);
  if (!H.length) return bos('Sezonun fazları tabloda bulunamadı.');
  const ilk = kart('Boğaz rotası', rota(D, H) + lejant([['l-ki', 'hedefte'], ['l-kd', 'altında'], ['l-kh', 'hafif hafta'], ['a1', 'ağrı girildi']]), 'yarış üstte', 'Su, haftalık km hedefin. Noktalar yüzdüğün haftalar, beyaz halkalar önerilen yol işaretleri.');
  const kalan = H.filter((x) => x.durum === 'gelecek').reverse();
  const tur = (x) => (x.tip === 'ara' ? 'ar' : x.faz && /taper/i.test(`${x.faz.faz} ${x.faz.ad}`) ? 'tp' : x.tip === 'hafif' ? 'hf' : 'dl');
  const say_ = (t) => kalan.filter((x) => tur(x) === t).length;
  const css = cssTesti(D);
  const ara = css && D.takvim.filter((t) => t.tip === 'ara' && t.son && t.son < css.bas).sort((x, y) => (x.son < y.son ? -1 : 1)).pop();
  const donus = ara ? gunFark(ara.son, css.bas) : null;
  const uyari = donus != null && donus <= 21 ? `<p class="rp-not">CSS testi ${gg(css.bas)} tarihinde, aradan dönüşün ${donus}. gününde görünüyor. Dönüşün ilk haftalarında yapılan test yavaş çıkabilir.</p>` : '';
  const dolu = kalan.length ? kart('Kaç dolu haftam var?', `<div class="rp-kut">${kalan.map((x) => `<i class="${tur(x)}"></i>`).join('')}</div>${lejant([['dl', `${say_('dl')} dolu`], ['hf', `${say_('hf')} hafif`], ['ar', `${say_('ar')} ara`], ['tp', `${say_('tp')} taper`]].filter(([k]) => say_(k)))}${uyari}`, `${kalan.length} hafta kaldı`) : '';
  const fazlar = D.fazlar.slice().reverse().map((f) => {
    const h = H.filter((x) => x.faz === f);
    if (!h.length) return '';
    const km = h.reduce((a, x) => a + x.km, 0); const b = h[0].bant;
    const kutu = h.slice().reverse().map((x) => {
      const c = x.durum === 'bu' ? 'bu' : x.tip === 'ara' ? 'ar' : x.durum === 'gelecek' ? 'gel' : x.tip === 'hafif' ? 'hf' : x.bant && x.km < x.bant[0] - 0.05 ? 'alt' : 'dl';
      return x.yuzmeler.length ? `<button class="${c}${ui.hafta === x.p ? ' on' : ''}" data-rp-hf="${x.p}" aria-label="${gg(x.p)} haftası, ${sayiYaz(x.km)} km">${sayiYaz(x.km)}</button>` : `<i class="${c}">${c === 'ar' ? 'ara' : ''}</i>`;
    }).join('');
    const acik = h.find((x) => x.p === ui.hafta);
    return `<div class="rp-fz${f.faz === D.ayar.faz ? ' on' : ''}"><div><b>${esc([f.faz, f.ad !== f.faz && f.ad].filter(Boolean).join(' · '))}</b><span>${km ? `${sayiYaz(km)} km` : ''}</span></div><div><small>${gg(f.bas)} – ${gg(f.son)}</small><small>${b ? `hedef ${esc(String(f.haftalik).replace(/\s*-\s*/, '–').replace(/\s*km.*$/, ''))} km/hafta` : ''}</small></div><div class="rp-hk">${kutu}</div>${acik ? acik.yuzmeler.slice().reverse().map((x) => yuzmeSatiri(D, x)).join('') : ''}</div>`;
  }).join('');
  const fk = kart('Fazlar ve haftalar', fazlar + lejant([['bu', 'bu hafta'], ['dl', 'hedefte'], ['hf', 'hafif'], ['alt', 'hedefin altında']]), 'en yeni solda', 'Her kutu bir hafta, içinde km. Dokununca o haftanın yüzmeleri açılır.');
  const ks = sezonKiyas(D);
  const kc = ks.length > 1 ? kart('Önceki sezonlara göre', kiyasGrafik(ks), 'biriken km', 'Eylül sağda başlar, Ağustos solda biter.') : '';
  const enaz = (l, al) => l.filter((x) => say(al(x))).reduce((m, x) => (!m || al(x) < al(m) ? x : m), null);
  const kn = enaz(D.kn, (x) => x.tempo); const kv = enaz(D.kv, (x) => -x.m); const uz = enUzun(D);
  const cs = D.css.find((x) => x.tarih >= H[0].p);
  const en = [kn && ['En hızlı Kontrol Noktası', `${tempoYaz(kn.tempo)} /100`, kn.tarih], kv && ['En uzun Kulaç Verimi tekrarı', `${sayiYaz(kv.m, 0)} m`, kv.tarih], uz && ['En uzun kesintisiz', `${sayiYaz(uz.m, 0)} m`, uz.tarih], cs && ['CSS', `${tempoYaz(cs.sn)} /100`, cs.tarih]].filter(Boolean);
  const ek = en.length ? kart('Sezonun en iyileri', en.map(([a, b, t]) => `<div class="rp-en"><b>${a}<small>${gg(t)}</small></b><span>${b}</span></div>`).join('')) : '';
  return ilk + dolu + fk + kc + ek;
}

// --- Yarış süresi ve süre bütçesi ---------------------------------------------------

/** Bu sezonun en uzun kesintisiz (aletsiz, tek tekrar) yüzmesi: { tarih, m, sn }. */
export function enUzun(D) {
  const l = D.setler.filter((x) => x.tur === 'Swim' && !x.alet && x.m >= 400 && say(x.sn));
  return l.reduce((m, x) => (!m || x.sn > m.sn ? x : m), null);
}

const saniye = (s) => { const m = /^(\d+):(\d{2}):(\d{2})/.exec(String(s || '')); return m ? m[1] * 3600 + m[2] * 60 + Number(m[3]) : null; };

/** Süre bütçesi: son yüzmelerin ortanca yoğunluğu ve süresiyle haftada en çok kaç km; hangi fazlar sığmıyor. */
export function sureButce(D) {
  const g = D.gunler.filter((x) => x.sn > 0 && x.m > 0);
  if (g.length < 6) return null;
  const yog = ortanca(g.map((x) => (x.m / x.sn) * 60)); const dk = Math.round(ortanca(g.map((x) => x.sn / 60)));
  const hs = sezonHaftalari(D);
  const n = Math.max(1, Math.round(ortanca(hs.filter((x) => x.durum === 'gecmis' && x.tip === 'yuk' && x.yuzmeler.length).map((x) => x.yuzmeler.length)) || 3));
  const tavan = (n * dk * yog) / 1000;
  const gerek = (km, k) => Math.ceil((km * 1000) / yog / k);
  const fazlar = D.fazlar.filter((f) => f.son >= D.ayar.bugun && !/taper/i.test(`${f.faz} ${f.ad}`) && kmBandi(f.haftalik)).map((f) => { const b = kmBandi(f.haftalik); return { faz: f.faz, ad: f.ad, bant: b, dk: [gerek(b[0], n), gerek(b[1], n)], yeter: b[0] <= tavan + 0.05 }; });
  const mx = Math.max(0, ...fazlar.map((f) => f.bant[1]));
  return { yog, dk, n, tavan, fazlar, secenek: [[n + 1, gerek(mx, n + 1)], [n, gerek(mx, n)]] };
}

function yarisSuresi(D) {
  const sn = D.bogaz.slice(1, 5).map((r) => saniye(r[1])).filter(say);
  const uz = enUzun(D);
  let ust = '';
  if (sn.length && uz) {
    const [a, b] = [Math.floor(Math.min(...sn) / 60), Math.ceil(Math.max(...sn) / 60)]; const bg = Math.round(uz.sn / 60);
    const kutu = [['Yarış', b, `${a}–${b}`, 'yr']];
    if (D.ayar.yaris) BASAMAK.slice().reverse().forEach(([w, dk]) => { const t = gunEkle(D.ayar.yaris, -7 * w); if (t > D.ayar.bugun && dk > bg) kutu.push([gg(t), dk, dk, 'mg']); });
    kutu.push(['Bu sezon', bg, bg, 'mn']);
    const mx = Math.max(b, bg, 75) * 1.03; const Y = (v) => r1(190 - (v / mx) * 162); const w = 322 / kutu.length; const kw = Math.min(56, w - 12);
    const g = `<rect class="hbd2" x="0" y="${Y(b)}" width="322" height="${r1(Math.max(2, Y(a) - Y(b)))}"/>${kutu.map(([ad, v, t, c], i) => { const x = r1(i * w + (w - kw) / 2); const ic = c === 'mg' && Y(v) < Y(b) + 26; return `<rect class="${c}" x="${x}" y="${Y(v)}" width="${kw}" height="${r1(190 - Y(v))}" rx="7"/><text class="bg" x="${r1(x + kw / 2)}" y="${c === 'mg' ? Y(v) + (ic ? 32 : 24) : Y(v) - 7}" text-anchor="middle">${t}</text><text class="gn${c === 'mn' ? ' on' : ''}" x="${r1(x + kw / 2)}" y="208" text-anchor="middle">${ad}</text>`; }).join('')}`;
    const h = bg >= a ? `En uzun kesintisiz yüzmen ${bg} dk. Yarış süresine ulaştın.` : `En uzun kesintisiz yüzmen ${bg} dk, son ${sn.length} yarışın ${a}–${b} dk sürdü. Bu, en kısa yarışının yüzde ${Math.round((uz.sn / Math.min(...sn)) * 100)} kadarı.`;
    const gec = D.yarislar.map((y) => { const l = D.dereceler.filter((x) => { const f = gunFark(x[0], y.tarih); return x[0] < y.tarih && f <= 84 && x[2] >= 1800; }); const e = l.reduce((m, x) => (!m || x[2] > m[2] ? x : m), null); return e && [y.tarih.slice(0, 4), `${Math.round(e[2] / 60)} dk${e[3] ? '<small> pull buoy</small>' : ''}`, soluk(`${sayiYaz(e[1], 0)} m`), `${gunFark(e[0], y.tarih)} gün`]; }).filter(Boolean).slice(0, 4);
    ust = kart('Yarış kadar uzun yüzebiliyor muyum?', `<p class="rp-ort">${h}</p>${svg(322, 214, `Kesintisiz yüzme süresi ${bg} dakika, yarış ${a}–${b} dakika`, g)}<p class="rp-sub">Dakika. Kesik çizgili basamaklar öneri, programından gelmez.</p>${gec.length ? tablo(['Önceki yıllar', 'En uzunu', 'Mesafe', 'Yarıştan önce'], gec, 'rp-t4') : ''}`);
  }
  const s = sureButce(D);
  if (!s || !s.fazlar.length) return ust;
  const t = s.fazlar.flatMap((f) => f.bant).concat(s.tavan); const lo = Math.min(...t) - 0.6; const hi = Math.max(...t) + 0.4;
  const X = (v) => r1(((v - lo) / (hi - lo)) * 322);
  const sig = s.fazlar.filter((f) => !f.yeter);
  const sat = s.fazlar.slice().reverse().map((f) => `<div class="rp-bt"><div><b>${esc(f.faz)}<small>${esc(f.ad !== f.faz ? f.ad : '')}</small></b><span>${s.n} × ${f.dk[0] === f.dk[1] ? f.dk[0] : f.dk.join('–')} dk</span></div>${svg(322, 16, `Hedef ${sayiYaz(f.bant[0])}–${sayiYaz(f.bant[1])} km, tavan ${sayiYaz(s.tavan)} km`, `<rect class="trk" x="0" y="4" width="322" height="8" rx="4"/><rect class="${f.yeter ? 'fo' : 'fw'}" x="${X(f.bant[0])}" y="2" width="${r1(Math.max(4, X(f.bant[1]) - X(f.bant[0])))}" height="12" rx="4"/><rect class="imlec" x="${r1(X(s.tavan) - 1.5)}" y="0" width="3" height="16"/>`)}</div>`).join('');
  const son = sig.length ? `<p class="rp-ort">Bugünkü sürenle ${sig.map((f) => esc(f.faz)).join(', ')} hedefine ulaşamazsın. İki yol var:</p><div class="rp-iki"><div><b>${s.secenek[0].join(' × ')} dk</b><span>bir yüzme daha</span></div><div><b>${s.secenek[1].join(' × ')} dk</b><span>daha uzun yüzme</span></div></div>` : '<p class="rp-ort">Bugünkü süren bütün fazların hedefine yetiyor.</p>';
  return ust + kart('Sürem planıma yetiyor mu?', `${sat}${lejant([['l-im', `${s.n} × ${s.dk} dk ile en çok ${sayiYaz(s.tavan)} km`]])}${son}`, 'haftalık km', 'Sağdaki süre, o fazın hedefi için yüzme başına gereken dakika.');
}

// --- Verim haritası ve rekorlar -------------------------------------------------------

function verim(D) {
  const l = SERILER.map(([k, ad], i) => ({ k, ad, c: `s${[1, 2, 4][i]}`, s: D.seri.find((x) => x.ad === ad) || {}, p: seriModel(D[k], D.ayar.nabizSapma).filter((x) => say(x.tempo) && say(x.nabiz) && !x.supheli) })).filter((x) => x.p.length);
  const p = l.flatMap((x) => x.p);
  if (p.length < 4) return '';
  const [t0, t1] = [Math.min(...p.map((x) => x.tempo)) - 1.5, Math.max(...p.map((x) => x.tempo)) + 1.5]; const [n0, n1] = [Math.min(...p.map((x) => x.nabiz)) - 4, Math.max(...p.map((x) => x.nabiz)) + 4];
  const X = (t) => r1(38 + ((t - t0) / (t1 - t0)) * 280); const Y = (v) => r1(16 + ((n1 - v) / (n1 - n0)) * 220);
  let o = '<rect class="iyi" x="36" y="14" width="286" height="224" rx="8"/>';
  for (let v = Math.ceil(n0 / 10) * 10; v <= n1; v += 10) o += `<line class="cz" x1="36" x2="322" y1="${Y(v)}" y2="${Y(v)}"/><text class="ax" x="0" y="${Y(v) + 4}">${v}</text>`;
  const ad = Math.max(2, Math.ceil((t1 - t0) / 8) * 2);
  for (let v = Math.ceil(t0 / ad) * ad; v <= t1; v += ad) if (X(v) > 48 && X(v) < 308) o += `<text class="ax" x="${X(v)}" y="256" text-anchor="middle">${tempoYaz(v)}</text>`;
  l.forEach((x) => x.p.forEach((q) => { o += `<circle class="nk ${x.c}" cx="${X(q.tempo)}" cy="${Y(q.nabiz)}" r="${r1(3.5 + Math.sqrt(q.m) / 7)}"/>`; }));
  l.forEach((x) => {
    const s = x.s;
    if (x.p.length < 6 || ![s.t0, s.t1, s.n0, s.n1].every(say)) return;
    const [x0, y0, x1, y1] = [X(s.t0), Y(s.n0), X(s.t1), Y(s.n1)]; const b = Math.hypot(x1 - x0, y1 - y0);
    if (b < 12) return;
    const [ux, uy] = [(x1 - x0) / b, (y1 - y0) / b];
    o += `<line class="ok ${x.c}" x1="${x0}" y1="${y0}" x2="${r1(x1 - ux * 9)}" y2="${r1(y1 - uy * 9)}"/><polygon class="oku ${x.c}" points="${x1},${y1} ${r1(x1 - ux * 15 - uy * 8)},${r1(y1 - uy * 15 + ux * 8)} ${r1(x1 - ux * 15 + uy * 8)},${r1(y1 - uy * 15 - ux * 8)}"/>`;
  });
  o += '<text class="vl iyit" x="44" y="231">daha iyi</text>';
  const f = l.filter((x) => say(x.s.t0) && say(x.s.t1)).map((x) => `<div class="rp-vr ${x.c}"><i></i><b>${x.ad}</b><span>${tempoYaz(x.s.t0)} → ${tempoYaz(x.s.t1)}</span><small>nabız ${sayiYaz(x.s.n0, 0)} → ${sayiYaz(x.s.n1, 0)}${x.s.m0 !== x.s.m1 ? `, tekrar ${sayiYaz(x.s.m0, 0)} → ${sayiYaz(x.s.m1, 0)} m` : ''}</small></div>`).join('');
  return kart('Verim haritası', `${svg(322, 262, 'Nabız ve tempo', o)}${f}<p class="rp-not">Her nokta bir set, büyüklüğü tekrar mesafesi. Ok, sezonun ilk üç kaydından son üç kaydına gider. Tek tek nabızlar oynaktır, okun yönüne bak.</p>`, 'nabız, 100 m temposu', 'Sola giden ok hızlandığını, aşağı giden ok daha az yorulduğunu gösterir.');
}

const REKOR_ARALIK = [[100, 100], [200, 200], [400, 400], [800, 800], [1400, 1700], [1900, 2200], [2300, 2700], [2800, 3300]];
/** Aletsiz serbest testler: mesafe aralığında en iyi tempo ve bu sezonun en iyisi, uzun mesafe üstte. */
export function rekorlar(D) {
  const H = sezonHaftalari(D); const bas = H.length ? H[0].p : null;
  const iyi = (l) => l.reduce((m, x) => (!m || x[2] / x[1] < m[2] / m[1] ? x : m), null);
  return REKOR_ARALIK.map(([a, b]) => { const l = D.dereceler.filter((x) => !x[3] && x[1] >= a && x[1] <= b); return { en: iyi(l), bu: bas ? iyi(l.filter((x) => x[0] >= bas)) : null }; }).filter((x) => x.en).reverse();
}

const dereceYaz = (x) => (x[2] >= 3600 ? sureYaz(x[2]) : tempoYaz(x[2]));

function rekorKart(D) {
  const l = rekorlar(D);
  return l.length ? kart('Rekorların', tablo(['Mesafe', 'En iyi', '/100', 'Tarih', 'Bu sezon'], l.map(({ en, bu }) => [`${sayiYaz(en[1], 0)} m`, dereceYaz(en), soluk(tempoYaz((en[2] / en[1]) * 100)), soluk(`${en[0].slice(5, 7)}.${en[0].slice(0, 4)}`), bu === en ? st({ kod: 'ok', ad: 'rekor' }) : bu ? dereceYaz(bu) : soluk('–')]), 'rp-t5'), '', 'Kayıtlı aletsiz serbest testler.') : '';
}

// --- Günlük ve yüzme kartı -------------------------------------------------------------

/** O günün anahtar seti: { ad, kod, x (kayıt), onceki }. */
export function anahtarSet(D, tarih) {
  for (const [k, ad] of SERILER) {
    const l = yeniden(D[k]); const i = l.findIndex((x) => x.tarih === tarih);
    if (i >= 0) return { ad, kod: k, x: l[i], onceki: l[i + 1] || null, liste: l };
  }
  return null;
}

function gunluk(D) {
  const l = yeniden(D.gunler);
  if (!l.length) return '';
  const haft = [];
  for (let p = pzt(D.ayar.bugun || l[0].tarih); haft.length < 12 && p >= pzt(l[l.length - 1].tarih); p = gunEkle(p, -7)) haft.push(p);
  const mx = Math.max(...l.map((x) => x.m), 1);
  const sat = haft.map((p) => {
    const g = Array.from({ length: 7 }, (_, i) => l.find((x) => x.tarih === gunEkle(p, i)));
    const c = g.map((x) => { if (!x) return '<i class="z"></i>'; const s = anahtarSet(D, x.tarih); return `<button class="g-${s ? s.kod : 'dg'}" data-rp-yuzme="${x.tarih}" aria-label="${gg(x.tarih)}, ${sayiYaz(x.m, 0)} metre"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="${r1(10 + 9 * (x.m / mx) ** 2)}"/>${EKLEM.some(([k]) => x[k] > 0) ? '<circle class="ag" cx="34" cy="7" r="4.5"/>' : ''}<text x="20" y="24.5" text-anchor="middle">${sayiYaz(x.m / 1000)}</text></svg></button>`; }).join('');
    return `<div class="rp-gw"><span>${gg(p)}</span>${c}<b>${sayiYaz(g.reduce((a, x) => a + (x ? x.m : 0), 0) / 1000)}</b></div>`;
  }).join('');
  return kart('Günlük', `<div class="rp-gw bas"><span></span>${['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map((x) => `<span>${x}</span>`).join('')}<span>km</span></div>${sat}${lejant([['g-kn', 'Kontrol Noktası'], ['g-kv', 'Kulaç Verimi'], ['g-at', 'Aerobik Taban'], ['g-dg', 'diğer'], ['a1', 'ağrı girildi']])}`, 'en yeni üstte', 'Daire büyüdükçe mesafe artar. Dokununca yüzmenin kartı açılır.');
}

const BLOK_AD = { WU: 'Isınma', PS: 'Ön set', MS: 'Ana set', AS: 'Ek set', CD: 'Soğuma' };
const TUR_AD = { Drill: 'teknik', Kick: 'ayak', Pull: 'kol', Mix: 'karışık' };
const ALET_AD = { PB: 'pull buoy', Snorkel: 'şnorkel', Finn: 'palet', Paddle: 'el paleti', FP: 'parmak paleti', Board: 'tahta' };
const GRUP = { Kolay: 'z1', Orta: 'z2', Eşik: 'z3', Hız: 'z4', TEC: 'z0' };
const GUN_AD = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

/** Hedef tempoya göre sonuç: 1,5 sn içinde tuttu. */
export function hedefSonuc(x) {
  if (!x || !say(x.tempo) || !say(x.hedef)) return null;
  const f = Math.round(x.tempo - x.hedef);
  return x.tempo - x.hedef > 1.5 ? { kod: 'warn', ad: `${f} sn yavaş` } : x.tempo - x.hedef < -1.5 ? { kod: 'ok', ad: `${-f} sn hızlı` } : { kod: 'ok', ad: 'tuttu' };
}

/** Bir yüzmenin kartı (Günlük, Sezon ve hafta listesinden açılır). */
export function yuzmeKarti(D, tarih) {
  const g = D.gunler.find((x) => x.tarih === tarih);
  if (!g) return bos('Bu yüzmenin kaydı bulunamadı.');
  const s = anahtarSet(D, tarih); const son = s && hedefSonuc(s.x);
  const h = s ? `${s.ad}: ${s.x.tekrar}×${sayiYaz(s.x.m, 0)}, 100 m’de ${tempoYaz(s.x.tempo)}.${son ? ` ${son.ad === 'tuttu' ? 'Hedef tuttu.' : `Hedeften ${son.ad}.`}` : ''}` : `${sayiYaz(g.m, 0)} m yüzdün.`;
  const st_ = D.setler.filter((x) => x.tarih === tarih);
  const dag = st_.length ? `<div class="rp-blk">${st_.map((x) => `<i class="${GRUP[x.grup] || 'z0'}" data-grow="${x.top || 1}"></i>`).join('')}</div>${st_.map((x) => `<div class="rp-sl${x.blok === 'MS' ? ' ms' : ''}"><i class="${GRUP[x.grup] || 'z0'}"></i><b>${esc(BLOK_AD[x.blok] || x.blok)}</b><span>${x.tekrar}×${sayiYaz(x.m)}<small>${esc([x.stil !== 'FR' && x.stil, TUR_AD[x.tur], ...String(x.alet || '').split(/,\s*/).filter(Boolean).map((a) => ALET_AD[a] || a)].filter(Boolean).join(', '))}</small></span><em>${say(x.sn) && x.m ? tempoYaz((x.sn / x.m) * 100) : '–'}</em></div>`).join('')}<p class="rp-sub">Sağdaki süreler 100 m temposu.</p>${lejant([['z1', 'kolay'], ['z2', 'orta'], ['z3', 'eşik'], ['z4', 'hız'], ['z0', 'teknik']])}` : bos('Setleri tabloda yok.');
  const ust = `<section class="rp-c"><div class="rp-uc"><p><b>${sayiYaz(g.m, 0)}</b> m</p><p><b>${sureYaz(g.sn)}</b></p><p>RPE <b>${sayiYaz(g.rpe)}</b></p></div>${dag}</section>`;
  const o = s && s.onceki;
  const hb = (q) => (say(q.nabiz) ? sayiYaz(q.nabiz, 0) : '–');
  const ana = s ? kart('Ana set hedefi tuttu mu?', `<div class="rp-dk">${[['Hedef', tempoYaz(s.x.hedef), '/100 m'], ['Yüzdüğün', tempoYaz(s.x.tempo), son ? st(son) : ''], ['Kulaç', sayiYaz(s.x.kulac, 1, true), o ? `önce ${sayiYaz(o.kulac, 1, true)}` : ''], ['Nabız', hb(s.x), o ? `önce ${hb(o)}` : '']].map(([a, b, c]) => `<div><span>${a}</span><b>${b}</b><small>${c}</small></div>`).join('')}</div>`) : '';
  const gec = s && s.liste.length > 1 ? kart(`${s.ad} geçmişi`, tablo(['Tarih', 'Set', 'Tempo', 'Kulaç', 'Nabız'], s.liste.slice(0, 10).map((x) => { const w = x.tarih === tarih ? (q) => esc(q) : soluk; return [w(gg(x.tarih)), w(`${x.tekrar}×${sayiYaz(x.m, 0)}`), w(tempoYaz(x.tempo)), w(sayiYaz(x.kulac, 1, true)), w(hb(x))]; }))) : '';
  const ag = EKLEM.filter(([k]) => g[k] > 0).map(([k, , ad]) => `${ad} ${sayiYaz(g[k])}`).join(' · ');
  const not = g.not || ag ? kart('Notun', `<p class="rp-not">${ag ? `<b>Ağrı: ${ag}</b>${g.not ? '<br>' : ''}` : ''}${esc(g.not)}</p>`) : '';
  return `<p class="rp-q">${Number(tarih.slice(8))} ${AY_UZUN[+tarih.slice(5, 7) - 1]} ${GUN_AD[(gunNo(tarih) + 4) % 7]}</p><p class="rp-v">${esc(h)}</p>${ust}${ana}${gec}${not}`;
}

const GOVDE = { bugun, hafta, faz, sezon, gelisim, vucut, yaris };

/** Sekmenin tamamı: soru, hüküm cümlesi, kartlar. ui: { seri, gun, kutu, yil } (dokunuşla değişen seçimler). */
export function sayfa(sekme, D, ui = {}) {
  const h = sekme === 'sezon' ? sezonHukum(D) : D.hukum[sekme];
  return `<p class="rp-q">${SORU[sekme]}</p>${h ? `<p class="rp-v">${esc(h)}</p>` : ''}${GOVDE[sekme](D, ui)}`;
}
