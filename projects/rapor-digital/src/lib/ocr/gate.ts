// Gerbang konfirmasi OCR. Aturan yang sama dipakai di layar (untuk tombol) dan di server (otoritatif);
// database menegakkan lagi di confirm_ocr_upload (migrasi 0003).
import { parseScoreInput } from '../scores/parse.ts';

export type GateRow = {
  skipped: boolean;
  enrollmentId: string | null;
  nilaiText: string;       // isian nilai saat ini
  needsCheck: boolean;     // ditandai perlu dicek oleh sistem
  userEdited: boolean;     // pengguna sudah menyentuh/menyetujui baris ini
};
export type GateResult = { canConfirm: boolean; willSave: number; willSkip: number; unresolved: number };

export function isRowResolved(r: GateRow): boolean {
  if (r.skipped) return true;
  if (!r.enrollmentId) return false;
  if (parseScoreInput(r.nilaiText).kind !== 'value') return false;
  return !r.needsCheck || r.userEdited;
}

export function gateOf(rows: readonly GateRow[]): GateResult {
  const unresolved = rows.filter((r) => !isRowResolved(r)).length;
  const willSkip = rows.filter((r) => r.skipped).length;
  const willSave = rows.length - willSkip - unresolved;
  return { canConfirm: unresolved === 0 && willSave > 0, willSave, willSkip, unresolved };
}
