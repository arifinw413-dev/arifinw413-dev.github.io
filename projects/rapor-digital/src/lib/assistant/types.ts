// Tipe bersama modul AI Assistant. Modul ini sengaja terpisah dari OCR (src/lib/ocr): tidak saling impor.

export type RosterStudent = { id: string; nomor: number; nama: string }; // id = enrollment id
export type GoalInfo = { id: string; urutan: number; teks: string };
export type ScoreIndex = Record<string, Record<string, number>>; // enrollmentId -> goalId -> nilai

export type ContextIds = { classId?: string; termId?: string; classSubjectId?: string; goalId?: string };

export const QUERY_KINDS = ['below', 'above', 'highest', 'lowest', 'average', 'student', 'recap_tp'] as const;
export type QueryKind = (typeof QUERY_KINDS)[number];

export type SetIntent = {
  action: 'set_scores'; tp: number | null; subject: string | null;
  allStudents: boolean; value: number | null; assignments: { name: string; value: number }[];
};
export type AdjustIntent = {
  action: 'adjust_scores'; tp: number | null; subject: string | null;
  allStudents: boolean; names: string[]; delta: number;
};
export type QueryIntent = {
  action: 'query'; query: QueryKind; tp: number | null; subject: string | null; threshold: number | null; names: string[];
};
export type UnsupportedIntent = { action: 'unsupported' };
export type WriteIntent = SetIntent | AdjustIntent;
export type Intent = SetIntent | AdjustIntent | QueryIntent | UnsupportedIntent;

export type PlanItem = {
  enrollmentId: string; nomor: number; nama: string; goalId: string; tpUrutan: number;
  oldValue: number | null; newValue: number;
};

/** Jawaban pengguna atas pertanyaan klarifikasi; diterapkan pada draf lalu diproses ulang secara deterministik. */
export type ChoicePatch = { tp: number } | { subjectId: string } | { name: string; studentId: string };
export type ClarifyOption = { label: string; patch: ChoicePatch };

export type Resolutions = { names: Record<string, string>; tp?: number; subjectId?: string };
/** Draf menyimpan keluaran mentah model (rawIntent) agar divalidasi ulang setiap kali; tidak ada yang dipercaya begitu saja. */
export type Draft = { message: string; rawIntent: unknown; context: ContextIds; resolutions: Resolutions };

export type AssistantReply =
  | { kind: 'text'; text: string; suggestions?: string[] }
  | { kind: 'table'; text: string; title: string; columns: string[]; rows: (string | number)[][]; note?: string }
  | { kind: 'clarify'; text: string; options: ClarifyOption[]; draft: Draft }
  | { kind: 'preview'; text: string; planId: string; summary: string; items: PlanItem[]; notes: string[]; expiresAt: string }
  | { kind: 'error'; text: string };

export type ResolvedContext = {
  classId: string; className: string; yearLabel: string;
  termId: string; semester: number;
  subjects: { id: string; nama: string }[];
};
