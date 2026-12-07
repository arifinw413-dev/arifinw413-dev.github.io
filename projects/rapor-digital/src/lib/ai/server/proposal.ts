// Validasi ulang dan eksekusi konfirmasi proposal perubahan nilai di server.
// Dipisahkan ke modul murni ber-injeksi dependensi agar mudah diuji dan tetap aman.

import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { isUuid, parseScoreInput } from '../../scores/parse.ts';
import type { AiProposalPayload, ProposalItem } from '../engine.ts';

export type SignedFallbackRecord = {
  proposalId: string;
  userId: string;
  exp: number;
  payload: AiProposalPayload;
};

const globalKeyStore = globalThis as typeof globalThis & { __aiProposalFallbackKey?: Buffer };

function getFallbackSecret(): Buffer {
  const envSecret = process.env.AI_PROPOSAL_SECRET?.trim();
  if (envSecret) return Buffer.from(envSecret, 'utf8');
  if (!globalKeyStore.__aiProposalFallbackKey) {
    globalKeyStore.__aiProposalFallbackKey = randomBytes(32);
  }
  return globalKeyStore.__aiProposalFallbackKey;
}

const usedFallbackIds = new Set<string>();

export function signFallbackProposal(record: SignedFallbackRecord): string {
  const json = Buffer.from(JSON.stringify(record), 'utf8').toString('base64url');
  const sig = createHmac('sha256', getFallbackSecret()).update(json).digest('base64url');
  return `${json}.${sig}`;
}

export function verifyFallbackProposal(
  token: string,
  expectedUserId: string,
  expectedProposalId: string,
): { ok: true; record: SignedFallbackRecord } | { ok: false; error: string } {
  const parts = token.split('.');
  if (parts.length !== 2) return { ok: false, error: 'Token konfirmasi tidak valid.' };
  const [jsonB64, sigB64] = parts;
  const expectedSig = createHmac('sha256', getFallbackSecret()).update(jsonB64).digest('base64url');
  const a = Buffer.from(sigB64, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { ok: false, error: 'Tanda tangan pratinjau tidak sah.' };
  }
  let parsed: SignedFallbackRecord;
  try {
    parsed = JSON.parse(Buffer.from(jsonB64, 'base64url').toString('utf8')) as SignedFallbackRecord;
  } catch {
    return { ok: false, error: 'Isi token konfirmasi rusak.' };
  }
  if (parsed.userId !== expectedUserId || parsed.proposalId !== expectedProposalId) {
    return { ok: false, error: 'Proposal bukan milik pengguna ini.' };
  }
  if (Date.now() > parsed.exp) {
    return { ok: false, error: 'Pratinjau perubahan sudah kedaluwarsa. Ulangi perintah Anda.' };
  }
  if (usedFallbackIds.has(parsed.proposalId)) {
    return { ok: false, error: 'Perubahan ini sudah pernah diproses sebelumnya.' };
  }
  return { ok: true, record: parsed };
}

export function markFallbackUsed(proposalId: string) {
  usedFallbackIds.add(proposalId);
  if (usedFallbackIds.size > 1000) {
    const first = usedFallbackIds.values().next().value;
    if (first) usedFallbackIds.delete(first);
  }
}

export type ConfirmAction = 'apply' | 'cancel';

export type StoredProposal = {
  id: string;
  userId: string;
  conversationId: string | null;
  status: 'pending' | 'applied' | 'cancelled' | 'failed' | 'expired';
  createdAt: string;
  payload: AiProposalPayload;
};

export type AuditEntryInput = {
  proposalId: string | null;
  enrollmentId: string;
  studentName: string;
  classSubjectId: string;
  subjectName: string;
  learningGoalId: string;
  tpUrutan: number;
  oldScore: number | null;
  newScore: number | null;
};

export type ConfirmDeps = {
  isAdmin: boolean;
  userId: string;
  action: ConfirmAction;
  proposal: StoredProposal;
  verifyGoalScope: (goalId: string, classSubjectId: string, termId: string, classId: string) => Promise<boolean>;
  fetchActiveClassEnrollments: (classId: string) => Promise<Set<string>>;
  fetchCurrentScores: (goalId: string, enrollmentIds: string[]) => Promise<Record<string, number>>;
  saveScore: (enrollmentId: string, goalId: string, raw: string) => Promise<{ ok: true; value: number | null } | { ok: false; error: string }>;
  writeAudits: (entries: AuditEntryInput[]) => Promise<void>;
  updateProposalStatus: (status: 'applied' | 'cancelled' | 'failed', errorMsg?: string) => Promise<void>;
};

export type ConfirmResult =
  | { ok: true; status: 'applied' | 'cancelled'; appliedCount: number; message: string; items?: ProposalItem[] }
  | { ok: false; statusCode: number; error: string };

const PROPOSAL_TTL_MS = 30 * 60 * 1000;

export async function executeProposalConfirmation(deps: ConfirmDeps): Promise<ConfirmResult> {
  if (!deps.isAdmin) {
    return { ok: false, statusCode: 403, error: 'Akses ditolak: hanya admin yang boleh mengubah nilai.' };
  }

  const { proposal } = deps;
  if (proposal.userId !== deps.userId) {
    return { ok: false, statusCode: 403, error: 'Anda tidak berhak memproses pratinjau milik pengguna lain.' };
  }
  if (proposal.status !== 'pending') {
    return { ok: false, statusCode: 409, error: `Pratinjau ini sudah berstatus "${proposal.status}".` };
  }

  const createdMs = Date.parse(proposal.createdAt);
  if (Number.isFinite(createdMs) && Date.now() - createdMs > PROPOSAL_TTL_MS) {
    await deps.updateProposalStatus('failed', 'Kedaluwarsa');
    return { ok: false, statusCode: 410, error: 'Pratinjau perubahan sudah kedaluwarsa. Ulangi perintah Anda.' };
  }

  if (deps.action === 'cancel') {
    await deps.updateProposalStatus('cancelled');
    return {
      ok: true,
      status: 'cancelled',
      appliedCount: 0,
      message: 'Perubahan nilai dibatalkan. Tidak ada data yang diubah.',
    };
  }

  const p = proposal.payload;
  if (![p.classId, p.termId, p.classSubjectId, p.goalId].every(isUuid) || !Array.isArray(p.items) || p.items.length === 0) {
    await deps.updateProposalStatus('failed', 'Struktur proposal tidak valid');
    return { ok: false, statusCode: 400, error: 'Data pratinjau tidak valid.' };
  }

  // Validasi ulang di server: pastikan TP masih cocok dengan mapel, semester, dan kelas
  const goalValid = await deps.verifyGoalScope(p.goalId, p.classSubjectId, p.termId, p.classId);
  if (!goalValid) {
    await deps.updateProposalStatus('failed', 'TP/mapel/semester tidak valid');
    return { ok: false, statusCode: 400, error: 'TP, mata pelajaran, atau semester sudah tidak valid untuk kelas ini.' };
  }

  // Validasi ulang di server: pastikan seluruh siswa aktif dan terdaftar di kelas aktif
  const activeSet = await deps.fetchActiveClassEnrollments(p.classId);
  for (const item of p.items) {
    if (!isUuid(item.enrollmentId) || !activeSet.has(item.enrollmentId)) {
      await deps.updateProposalStatus('failed', `Siswa ${item.studentName} tidak terdaftar aktif di kelas`);
      return {
        ok: false,
        statusCode: 400,
        error: `Validasi gagal: siswa "${item.studentName}" tidak terdaftar aktif di kelas ${p.classLabel}.`,
      };
    }
    if (item.newScore === null) {
      if (p.operation !== 'clear') {
        await deps.updateProposalStatus('failed', 'Nilai baru kosong tanpa perintah hapus');
        return { ok: false, statusCode: 400, error: 'Nilai baru tidak boleh kosong.' };
      }
    } else {
      const parsed = parseScoreInput(String(item.newScore));
      if (parsed.kind !== 'value') {
        await deps.updateProposalStatus('failed', 'Nilai di luar rentang 0-100');
        return { ok: false, statusCode: 400, error: `Nilai untuk ${item.studentName} tidak valid (harus 0–100).` };
      }
    }
  }

  // Ambil nilai terkini di DB untuk catatan audit sebelum perubahan
  const enrollmentIds = p.items.map((i) => i.enrollmentId);
  const currentScores = await deps.fetchCurrentScores(p.goalId, enrollmentIds);

  const appliedItems: ProposalItem[] = [];
  const audits: AuditEntryInput[] = [];

  // Simpan dalam kelompok kecil memakai fungsi saveScore yang sudah ada (sekaligus hitung ulang nilai akhir)
  for (let i = 0; i < p.items.length; i += 5) {
    const batch = p.items.slice(i, i + 5);
    const results = await Promise.all(
      batch.map(async (item) => {
        const rawText = item.newScore === null ? '' : String(item.newScore);
        const res = await deps.saveScore(item.enrollmentId, p.goalId, rawText);
        return { item, res };
      }),
    );

    for (const { item, res } of results) {
      if (!res.ok) {
        if (audits.length > 0) await deps.writeAudits(audits);
        await deps.updateProposalStatus('failed', res.error);
        return { ok: false, statusCode: 400, error: `Gagal menyimpan nilai ${item.studentName}: ${res.error}` };
      }
      const oldScore = typeof currentScores[item.enrollmentId] === 'number' ? currentScores[item.enrollmentId] : null;
      appliedItems.push({ ...item, oldScore, newScore: res.value });
      audits.push({
        proposalId: isUuid(proposal.id) ? proposal.id : null,
        enrollmentId: item.enrollmentId,
        studentName: item.studentName,
        classSubjectId: p.classSubjectId,
        subjectName: p.subjectName,
        learningGoalId: p.goalId,
        tpUrutan: p.tpUrutan,
        oldScore,
        newScore: res.value,
      });
    }
  }

  await deps.writeAudits(audits);
  await deps.updateProposalStatus('applied');

  return {
    ok: true,
    status: 'applied',
    appliedCount: appliedItems.length,
    items: appliedItems,
    message: `Berhasil menyimpan ${appliedItems.length} perubahan nilai pada ${p.subjectName} — TP ${p.tpUrutan}. Nilai akhir siswa sudah dihitung ulang otomatis.`,
  };
}
