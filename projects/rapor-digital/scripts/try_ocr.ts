// Mencoba pembacaan foto melalui Ollama lokal tanpa aplikasi dan tanpa database. Berguna untuk memeriksa model,
// nama model, dan mutu hasil baca pada foto daftar nilai Anda sendiri.
//
//   node --env-file=.env.local --experimental-strip-types scripts/try_ocr.ts foto.jpg [siswa.csv]
//
// siswa.csv (opsional, dari scripts/excel_to_students_csv.py) dipakai untuk menunjukkan pencocokan nama.
// Tidak ada yang disimpan ke mana pun.
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { visionUserMessage } from '../src/lib/ocr/vision.ts';
import { readQwenEnv, readScoreSheet } from '../src/lib/ocr/qwen.ts';
import { buildReview } from '../src/lib/ocr/review.ts';
import { parseCsv } from '../src/lib/students/csv.ts';
import { validateImage } from '../src/lib/ocr/image.ts';

const [file, csv] = process.argv.slice(2);
if (!file) { console.error('Pemakaian: node --env-file=.env.local --experimental-strip-types scripts/try_ocr.ts foto.jpg [siswa.csv]'); process.exit(1); }
let qwen;
try {
  qwen = readQwenEnv({
    baseUrl: process.env.NINE_ROUTER_BASE_URL,
    apiKey: process.env.NINE_ROUTER_API_KEY,
    model: process.env.NINE_ROUTER_OCR_MODEL,
  });
}
catch (e) { console.error(visionUserMessage(e)); process.exit(1); }

const mime = ({ '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' } as Record<string, string>)[extname(file).toLowerCase()] ?? 'application/octet-stream';
const bytes = readFileSync(file);
const v = validateImage(mime, bytes.length);
if (!v.ok) { console.error(v.error); process.exit(1); }

console.log(`Membaca ${file} (${Math.round(bytes.length / 1024)} KB) dengan model ${qwen.model} di ${new URL(qwen.baseUrl).host} ...`);
try {
  const vision = await readScoreSheet({ ...qwen, mediaType: v.type, base64: bytes.toString('base64') });
  console.log(`\nTerbaca ${vision.rows.length} baris, ${vision.scoreColumns} kolom nilai.${vision.tujuanPembelajaran ? ' TP di foto: ' + vision.tujuanPembelajaran : ''}\n`);
  if (csv) {
    const t = parseCsv(readFileSync(csv, 'utf8'));
    const ni = t[0].indexOf('nama');
    const roster = t.slice(1).map((r, i) => ({ id: `s${i + 1}`, nama: r[ni] }));
    const review = buildReview(vision, roster, {});
    for (const r of review.rows) {
      const match = roster.find((x) => x.id === r.studentId)?.nama ?? '(tidak cocok)';
      console.log(`${String(r.rowNo).padStart(2)}  ${r.status === 'ready' ? 'SIAP ' : 'CEK  '} ${r.rawName.padEnd(26)} -> ${match.padEnd(26)} nilai=${r.nilai ?? '-'}${r.reasons.length ? '   [' + r.reasons.join('; ') + ']' : ''}`);
    }
    review.warnings.forEach((w) => console.log('\nPERINGATAN:', w));
    if (review.missingStudents.length) console.log(`\nSiswa tidak muncul di foto: ${review.missingStudents.map((m) => m.nama).join(', ')}`);
  } else {
    for (const r of vision.rows) console.log(`${r.name.padEnd(28)} ${r.scoreText.padEnd(8)} ${r.legible ? '' : '(sulit dibaca)'}`);
  }
} catch (e) {
  console.error('\nGagal:', visionUserMessage(e));
  process.exit(2);
}
