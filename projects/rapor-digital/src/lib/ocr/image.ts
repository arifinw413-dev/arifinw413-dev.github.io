// Pemeriksaan dan ukuran foto. Fungsi murni.
export const MAX_UPLOAD_BYTES = 1_800_000; // batas isi permintaan server action 2 MB, sisakan ruang
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type ImageType = (typeof ALLOWED)[number];

export function validateImage(type: string, size: number): { ok: true; type: ImageType } | { ok: false; error: string } {
  if (/hei[cf]/i.test(type)) return { ok: false, error: 'Format HEIC/HEIF dari iPhone belum didukung. Pilih foto dari Kamera dengan format “Paling Kompatibel”, atau ambil tangkapan layar.' };
  if (!(ALLOWED as readonly string[]).includes(type)) return { ok: false, error: 'Gunakan foto berformat JPG, PNG, atau WebP.' };
  if (size <= 0) return { ok: false, error: 'Berkas foto kosong.' };
  if (size > MAX_UPLOAD_BYTES) return { ok: false, error: 'Foto terlalu besar. Perkecil atau ambil ulang dengan resolusi lebih rendah.' };
  return { ok: true, type: type as ImageType };
}

/** Ukuran baru dengan sisi terpanjang <= maxEdge; tidak pernah memperbesar. */
export function fitWithin(width: number, height: number, maxEdge: number): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= maxEdge) return { width, height };
  const k = maxEdge / longest;
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) };
}
