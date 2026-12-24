// Gizlilik (13.15): depo herkese açık. Kişisel belge, sağlık bilgisi, tablo kimliği, e-posta ve anahtar girmesin.
// Sözcükler burada açık yazılmaz: karşılaştırma, sözcük başlarının özetiyle (SHA-256) yapılır.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OZET = new Map([['cbc5e7c6e94d55c6', 7], ['f8afc24a1d0d24cd', 6], ['fca6b9cb80dccafb', 6], ['e926283f04888634', 9], ['d5a9aa5a41f9eca4', 10], ['f54b2060b189393f', 6], ['e59d41dd5072cf17', 12]]);
const BOY = [...new Set([...OZET.values()])];
const ozet = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
const YASAK_YOL = /^(reports|research_notes|pano|analiz)\/|REHBERI\.md$|\.(fit|tcx|gpx|xlsx|pdf)$|clasprc|gas-ids/i;
const METIN = /\.(m?js|cjs|gs|json|md|html|css|csv|py|sh|svg|txt|tsv)$/;
const DESEN = [
  ['tablo ya da betik kimliği', /(?<![\w-])1[\w-]{43}(?![\w-])|AKfy[\w-]{20,}|spreadsheets\/d\/[\w-]{20,}/],
  ['e-posta', /[\w.+-]+@(gmail|hotmail|outlook|icloud|yahoo)\.com/i],
  ['Google anahtarı', /AIza[\w-]{30,}|ya29\.[\w-]{20,}|GOCSPX-[\w-]{10,}/],
];

const dosyalar = execFileSync('git', ['-c', 'core.quotepath=off', 'ls-files', '-co', '--exclude-standard', '-z'], { cwd: ROOT }).toString().split('\0').filter((f) => f && fs.existsSync(path.join(ROOT, f)));
assert.ok(dosyalar.length > 50, 'dosya listesi okunamadı');
const bulgu = [];
for (const f of dosyalar) {
  if (YASAK_YOL.test(f)) bulgu.push(`${f}: bu tür dosya depoya konmaz`);
  if (!METIN.test(f)) continue;
  const metin = fs.readFileSync(path.join(ROOT, f), 'utf8');
  for (const [ad, re] of DESEN) if (re.test(metin)) bulgu.push(`${f}: ${ad}`);
  for (const w of new Set(metin.toLocaleLowerCase('tr').match(/\p{L}{6,}/gu) || [])) {
    if (BOY.some((n) => w.length >= n && OZET.get(ozet(w.slice(0, n))) === n)) { bulgu.push(`${f}: sağlık terimi`); break; }
  }
}
assert.deepEqual(bulgu, [], `Depoya girmemesi gereken içerik:\n${bulgu.join('\n')}`);
// Denetimin kendisi çalışıyor mu (uydurma örnek)
assert.ok(DESEN[0][1].test(`"1${'a'.repeat(43)}"`) && YASAK_YOL.test('reports/x.md'));
console.log(`gizlilik testi: TAMAM (${dosyalar.length} dosya)`);
