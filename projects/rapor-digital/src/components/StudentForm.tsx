'use client';

import { useActionState } from 'react';
import { AGAMA } from '@/lib/students/normalize.ts';
import type { FormState } from '@/app/(app)/siswa/actions';

type Field = { name: string; label: string; type?: string; inputMode?: 'numeric' | 'tel' };

const SECTIONS: { title: string; open?: boolean; fields: Field[] }[] = [
  { title: 'Data utama', open: true, fields: [
    { name: 'nama', label: 'Nama lengkap' },
    { name: 'nisn', label: 'NISN', inputMode: 'numeric' },
    { name: 'nis', label: 'NIS', inputMode: 'numeric' },
    { name: 'tempat_lahir', label: 'Tempat lahir' },
    { name: 'tanggal_lahir', label: 'Tanggal lahir (hh-bb-tttt)' },
    { name: 'pendidikan_sebelumnya', label: 'Pendidikan sebelumnya' },
    { name: 'alamat', label: 'Alamat siswa' },
    { name: 'telepon', label: 'Telepon', inputMode: 'tel' },
  ] },
  { title: 'Orang tua', fields: [
    { name: 'ayah_nama', label: 'Nama ayah' }, { name: 'ibu_nama', label: 'Nama ibu' },
    { name: 'ayah_pekerjaan', label: 'Pekerjaan ayah' }, { name: 'ibu_pekerjaan', label: 'Pekerjaan ibu' },
    { name: 'ortu_jalan', label: 'Jalan' }, { name: 'ortu_desa', label: 'Kelurahan/Desa' },
    { name: 'ortu_kecamatan', label: 'Kecamatan' }, { name: 'ortu_kabupaten', label: 'Kabupaten/Kota' },
    { name: 'ortu_provinsi', label: 'Provinsi' },
  ] },
  { title: 'Wali (bila ada)', fields: [
    { name: 'wali_nama', label: 'Nama wali' }, { name: 'wali_pekerjaan', label: 'Pekerjaan wali' },
    { name: 'wali_alamat', label: 'Alamat wali' },
  ] },
];

const input = 'min-h-12 w-full rounded-xl border bg-white px-3 text-base';

export default function StudentForm({
  action, initial, id,
}: { action: (p: FormState, fd: FormData) => Promise<FormState>; initial: Record<string, string>; id?: string }) {
  const [state, formAction, pending] = useActionState(action, {} as FormState);
  const v = (n: string) => state.values?.[n] ?? initial[n] ?? '';
  const err = (n: string) => state.errors?.[n];

  return (
    <form action={formAction} className="flex flex-col gap-4 p-4">
      {id && <input type="hidden" name="id" value={id} />}
      {state.message && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{state.message}</p>}

      {SECTIONS.map((sec) => (
        <details key={sec.title} open={sec.open} className="rounded-2xl border border-stone-200 bg-white">
          <summary className="min-h-12 cursor-pointer list-none px-4 py-3 font-semibold">{sec.title}</summary>
          <div className="flex flex-col gap-3 px-4 pb-4">
            {sec.title === 'Data utama' && (
              <>
                <label className="flex flex-col gap-1 text-sm">Jenis kelamin
                  <select name="jenis_kelamin" defaultValue={v('jenis_kelamin')} className={`${input} ${err('jenis_kelamin') ? 'border-red-600' : 'border-stone-300'}`}>
                    <option value="">Belum dipilih</option><option value="L">Laki-laki</option><option value="P">Perempuan</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-sm">Agama
                  <select name="agama" defaultValue={v('agama')} className={`${input} ${err('agama') ? 'border-red-600' : 'border-stone-300'}`}>
                    <option value="">Belum dipilih</option>
                    {AGAMA.map((a) => <option key={a} value={a}>{a}</option>)}
                  </select>
                </label>
              </>
            )}
            {sec.fields.map((f) => (
              <label key={f.name} className="flex flex-col gap-1 text-sm">
                {f.label}
                <input name={f.name} defaultValue={v(f.name)} inputMode={f.inputMode} aria-invalid={!!err(f.name)}
                  className={`${input} ${err(f.name) ? 'border-red-600' : 'border-stone-300'}`} />
                {err(f.name) && <span className="text-red-700">{err(f.name)}</span>}
              </label>
            ))}
          </div>
        </details>
      ))}

      <button disabled={pending} className="min-h-12 rounded-xl bg-teal-700 font-semibold text-white disabled:opacity-60">
        {pending ? 'Menyimpan…' : 'Simpan'}
      </button>
    </form>
  );
}
