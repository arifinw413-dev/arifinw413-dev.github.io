// Mengambil semua angka dari kalimat (digit dan kata bilangan Indonesia sampai 100).
// Dipakai sebagai pagar: angka yang diklaim model harus benar-benar ada di kalimat pengguna.

const UNIT: Record<string, number> = { nol: 0, satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9 };
const isUnit = (t: string | undefined): t is string => t !== undefined && Object.hasOwn(UNIT, t);

export function extractNumbers(text: string): number[] {
  const out: number[] = [];
  const lower = text.toLowerCase();
  for (const m of lower.matchAll(/\d+(?:[.,]\d+)?/g)) out.push(Number(m[0].replace(',', '.')));
  const tokens = lower.replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean);
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === 'seratus') { out.push(100); continue; }
    if (t === 'sepuluh') { out.push(10); continue; }
    if (t === 'sebelas') { out.push(11); continue; }
    if (!isUnit(t)) continue;
    const next = tokens[i + 1];
    if (next === 'belas') { out.push(10 + UNIT[t]); i++; continue; }
    if (next === 'puluh') {
      let n = UNIT[t] * 10;
      i++;
      const u = tokens[i + 1];
      if (isUnit(u) && UNIT[u] > 0) { n += UNIT[u]; i++; }
      out.push(n);
      continue;
    }
    out.push(UNIT[t]);
  }
  return out;
}

export const numberAppears = (n: number, nums: readonly number[]): boolean => nums.some((x) => Math.abs(x - n) < 1e-9);
