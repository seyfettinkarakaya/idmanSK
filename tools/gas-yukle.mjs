#!/usr/bin/env node
// idmanSK — Apps Script yükleme ve kontrol aracı (Apps Script API, ek paket gerektirmez).
//
// Kimlik bilgisi ve betik kimlikleri REPOYA YAZILMAZ. Okunan yerler:
//   GAS_CLASPRC  : clasp girişinin ~/.clasprc.json içeriği (ya da dosya yolu). Yoksa ~/.clasprc.json.
//   GAS_IDS      : {"idman":"<scriptId>","idmanRef":"…","idmanKutuphane":"…","idmanAnalitik":"…"}
//                  (JSON ya da dosya yolu). Yoksa repo kökündeki .gas-ids.json (gitignore'da).
// Kullanım:
//   node tools/gas-yukle.mjs kontrol [ad…]    canlı kod ile repodaki .gs aynı mı; dağıtımlar
//   node tools/gas-yukle.mjs yukle ad… [--not "açıklama"]
//        kodu yükler, yeni sürüm oluşturur, mevcut web uygulaması dağıtımlarını o sürüme çeker
//        (/exec adresi değişmez). --dagitma: yalnız kodu yükle.
//   node tools/gas-yukle.mjs indir ad…        canlı dosyaları tmp/gas/<ad>/ altına yazar
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ADLAR = ['idman', 'idmanRef', 'idmanKutuphane', 'idmanAnalitik'];
const API = 'https://script.googleapis.com/v1';

function jsonOku(deger, yedekYol) {
  let metin = deger;
  if (metin && !metin.trim().startsWith('{')) metin = fs.readFileSync(metin, 'utf8');
  if (!metin && yedekYol && fs.existsSync(yedekYol)) metin = fs.readFileSync(yedekYol, 'utf8');
  return metin ? JSON.parse(metin) : null;
}

function kimlik() {
  const rc = jsonOku(process.env.GAS_CLASPRC, path.join(os.homedir(), '.clasprc.json'));
  if (!rc) throw new Error('Giriş bilgisi yok (GAS_CLASPRC ya da ~/.clasprc.json).');
  // clasp 3: { tokens: { default: { client_id, client_secret, refresh_token } } }
  const t3 = rc.tokens && (rc.tokens.default || Object.values(rc.tokens)[0]);
  if (t3 && t3.refresh_token) return { id: t3.client_id, secret: t3.client_secret, refresh: t3.refresh_token };
  // clasp 2: { token: { refresh_token }, oauth2ClientSettings: { clientId, clientSecret } }
  if (rc.token && rc.oauth2ClientSettings) {
    return { id: rc.oauth2ClientSettings.clientId, secret: rc.oauth2ClientSettings.clientSecret, refresh: rc.token.refresh_token };
  }
  throw new Error('clasprc biçimi tanınmadı.');
}

let erisim = null;
async function jeton() {
  if (erisim) return erisim;
  const k = kimlik();
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: k.id, client_secret: k.secret, refresh_token: k.refresh, grant_type: 'refresh_token' }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error('Jeton alınamadı: ' + (j.error_description || j.error || r.status));
  return (erisim = j.access_token);
}

async function api(yontem, yol, govde) {
  const r = await fetch(API + yol, {
    method: yontem,
    headers: { Authorization: 'Bearer ' + (await jeton()), 'Content-Type': 'application/json' },
    body: govde ? JSON.stringify(govde) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const m = (j.error && j.error.message) || r.status;
    if (String(m).includes('has not been used') || String(m).includes('not enabled') || String(m).includes('User has not enabled')) {
      throw new Error('Apps Script API kapalı: script.google.com/home/usersettings → Açık. (' + m + ')');
    }
    throw new Error(`${yontem} ${yol}: ${m}`);
  }
  return j;
}

function kimlikler() {
  const ids = jsonOku(process.env.GAS_IDS, path.join(KOK, '.gas-ids.json'));
  if (!ids) throw new Error('Betik kimlikleri yok (GAS_IDS ya da .gas-ids.json).');
  return ids;
}

// Canlı projede repodaki .gs'in karşılığı: adı eşleşen sunucu dosyası, yoksa tek sunucu dosyası.
function hedefDosya(dosyalar, ad) {
  const js = dosyalar.filter((d) => d.type === 'SERVER_JS');
  return js.find((d) => d.name === ad) || (js.length === 1 ? js[0] : null);
}

const norm = (s) => String(s || '').replace(/\r\n/g, '\n').trimEnd();
const surumBul = (s) => (norm(s).match(/\b1\d\.\d+\.\d+\b/g) || [])
  .sort((a, b) => a.split('.').map(Number).reduce((r, x, i) => r || x - b.split('.').map(Number)[i], 0)).pop() || '?';

async function webDagitimlari(id) {
  const j = await api('GET', `/projects/${id}/deployments?pageSize=50`);
  return (j.deployments || []).filter((d) => d.deploymentConfig && d.deploymentConfig.versionNumber);
}

async function kontrol(adlar) {
  const ids = kimlikler();
  let fark = 0;
  for (const ad of adlar) {
    if (!ids[ad]) { console.log(`${ad}: kimlik yok, atlandı`); continue; }
    const icerik = await api('GET', `/projects/${ids[ad]}/content`);
    const d = hedefDosya(icerik.files || [], ad);
    const yerel = fs.readFileSync(path.join(KOK, ad + '.gs'), 'utf8');
    const ayni = d && norm(d.source) === norm(yerel);
    if (!ayni) fark++;
    console.log(`${ad}: canlı dosya "${d ? d.name : '-'}" → ${ayni ? 'repo ile AYNI' : 'FARKLI'}`
      + ` (canlıda en yüksek sürüm izi ${d ? surumBul(d.source) : '-'}, repoda ${surumBul(yerel)})`);
    for (const dp of await webDagitimlari(ids[ad])) {
      console.log(`   dağıtım ${dp.deploymentId.slice(0, 12)}…  sürüm ${dp.deploymentConfig.versionNumber}`
        + `  "${dp.deploymentConfig.description || ''}"  ${dp.updateTime || ''}`);
    }
    // Canlıdaki son sürüm (dağıtılan) içeriği HEAD ile aynı mı?
    const dps = await webDagitimlari(ids[ad]);
    if (dps.length) {
      const v = Math.max(...dps.map((x) => x.deploymentConfig.versionNumber));
      const vi = await api('GET', `/projects/${ids[ad]}/content?versionNumber=${v}`);
      const vd = hedefDosya(vi.files || [], ad);
      console.log(`   yayındaki sürüm ${v}: repo ile ${vd && norm(vd.source) === norm(yerel) ? 'AYNI' : 'FARKLI'}`
        + ` (sürüm izi ${vd ? surumBul(vd.source) : '-'})`);
    } else {
      console.log('   web uygulaması dağıtımı yok');
    }
  }
  return fark;
}

async function yukle(adlar, not, dagit) {
  const ids = kimlikler();
  for (const ad of adlar) {
    if (!ids[ad]) throw new Error(`${ad}: kimlik yok`);
    const id = ids[ad];
    const icerik = await api('GET', `/projects/${id}/content`);
    const dosyalar = icerik.files || [];
    const d = hedefDosya(dosyalar, ad);
    if (!d) throw new Error(`${ad}: hangi dosyanın değişeceği belirsiz (${dosyalar.map((x) => x.name).join(', ')})`);
    d.source = fs.readFileSync(path.join(KOK, ad + '.gs'), 'utf8');
    // 13.14: <ad>.manifest.json varsa oauthScopes ve dependencies canlı manifeste işlenir (diğer alanlar korunur).
    const mYol = path.join(KOK, ad + '.manifest.json');
    if (fs.existsSync(mYol)) {
      const m = dosyalar.find((x) => x.type === 'JSON' && x.name === 'appsscript');
      if (!m) throw new Error(`${ad}: canlı appsscript.json bulunamadı`);
      const canli = JSON.parse(m.source);
      const yeni = JSON.parse(fs.readFileSync(mYol, 'utf8'));
      if (Array.isArray(yeni.oauthScopes)) canli.oauthScopes = yeni.oauthScopes;
      if (yeni.dependencies) canli.dependencies = yeni.dependencies;
      m.source = JSON.stringify(canli, null, 2);
      console.log(`${ad}: manifest kapsamları → ${canli.oauthScopes.map((x) => x.split('/').pop()).join(', ')}`);
    }
    await api('PUT', `/projects/${id}/content`, {
      files: dosyalar.map(({ name, type, source }) => ({ name, type, source })),
    });
    console.log(`${ad}: kod yüklendi (${d.name})`);
    if (!dagit) continue;
    const v = await api('POST', `/projects/${id}/versions`, { description: not });
    console.log(`${ad}: sürüm ${v.versionNumber} oluşturuldu`);
    const dps = await webDagitimlari(id);
    if (!dps.length) console.log(`${ad}: web uygulaması dağıtımı yok; yeni dağıtım açılmadı`);
    for (const dp of dps) {
      await api('PUT', `/projects/${id}/deployments/${dp.deploymentId}`, {
        deploymentConfig: { scriptId: id, versionNumber: v.versionNumber, manifestFileName: 'appsscript', description: not },
      });
      console.log(`${ad}: dağıtım ${dp.deploymentId.slice(0, 12)}… → sürüm ${v.versionNumber}`);
    }
  }
}

async function indir(adlar) {
  const ids = kimlikler();
  for (const ad of adlar) {
    const icerik = await api('GET', `/projects/${ids[ad]}/content`);
    const klasor = path.join(KOK, 'tmp', 'gas', ad);
    fs.mkdirSync(klasor, { recursive: true });
    for (const f of icerik.files || []) {
      const uz = f.type === 'JSON' ? '.json' : f.type === 'HTML' ? '.html' : '.gs';
      fs.writeFileSync(path.join(klasor, f.name + uz), f.source);
    }
    console.log(`${ad}: ${klasor}`);
  }
}

const [komut, ...arg] = process.argv.slice(2);
const notIdx = arg.indexOf('--not');
const not = notIdx >= 0 ? arg.splice(notIdx, 2)[1] : 'idmanSK ' + new Date().toISOString().slice(0, 10);
const dagit = !arg.includes('--dagitma');
const adlar = arg.filter((a) => !a.startsWith('--'));
for (const a of adlar) if (!ADLAR.includes(a)) { console.error('Bilinmeyen ad: ' + a); process.exit(2); }

try {
  if (komut === 'kontrol') process.exitCode = (await kontrol(adlar.length ? adlar : ADLAR)) ? 1 : 0;
  else if (komut === 'yukle' && adlar.length) await yukle(adlar, not, dagit);
  else if (komut === 'indir') await indir(adlar.length ? adlar : ADLAR);
  else { console.error('Kullanım: kontrol [ad…] | yukle ad… [--not "…"] [--dagitma] | indir [ad…]'); process.exit(2); }
} catch (e) {
  console.error('HATA: ' + e.message);
  process.exit(1);
}
