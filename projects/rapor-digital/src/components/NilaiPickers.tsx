'use client';

import { useRouter } from 'next/navigation';

type Opt = { id: string; label: string };
type Props = {
  classes: Opt[]; terms: Opt[]; subjects: Opt[];
  classId?: string; termId?: string; subjectId?: string;
};

const sel = 'min-h-12 w-full rounded-xl border border-stone-300 bg-white px-3 text-base';

export default function NilaiPickers({ classes, terms, subjects, classId, termId, subjectId }: Props) {
  const router = useRouter();
  const go = (p: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(p)) if (v) q.set(k, v);
    router.push(`/nilai?${q.toString()}`);
  };
  return (
    <div className="grid grid-cols-2 gap-2">
      <label className="col-span-2 flex flex-col gap-1 text-xs text-stone-600">Kelas
        <select className={sel} value={classId} onChange={(e) => go({ kelas: e.target.value })}>
          {classes.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs text-stone-600">Mata pelajaran
        <select className={sel} value={subjectId} onChange={(e) => go({ kelas: classId, smt: termId, mapel: e.target.value })}>
          {subjects.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs text-stone-600">Semester
        <select className={sel} value={termId} onChange={(e) => go({ kelas: classId, smt: e.target.value, mapel: subjectId })}>
          {terms.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
      </label>
    </div>
  );
}
