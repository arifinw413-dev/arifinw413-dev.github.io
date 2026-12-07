// Mencocokkan ketikan pengguna dengan pilihan klarifikasi (supaya mengetik "TP 3" sama dengan menekan tombolnya).
import type { ChoicePatch, ClarifyOption } from './types.ts';

const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

export function matchChoiceFromText(text: string, options: readonly ClarifyOption[]): ChoicePatch | null {
  const t = plain(text);
  if (t === '' || options.length === 0) return null;

  const exact = options.filter((o) => plain(o.label) === t);
  if (exact.length === 1) return exact[0].patch;

  const num = /^(?:tp|no|nomor)?\s*(\d{1,3})$/.exec(t);
  if (num) {
    const n = Number(num[1]);
    const byTp = options.filter((o) => 'tp' in o.patch && o.patch.tp === n);
    if (byTp.length === 1) return byTp[0].patch;
    const byNomor = options.filter((o) => 'studentId' in o.patch && new RegExp(`^${n}\\b`).test(o.label.trim()));
    if (byNomor.length === 1) return byNomor[0].patch;
    return null;
  }
  // nama tanpa nomor: "Siti Aminah" untuk label "7. SITI AMINAH"
  const byName = options.filter((o) => 'studentId' in o.patch && plain(o.label.replace(/^\s*\d+\s*[.)-]?\s*/, '')) === t);
  return byName.length === 1 ? byName[0].patch : null;
}
