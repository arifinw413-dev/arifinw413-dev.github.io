import Link from 'next/link';
import StudentForm from '@/components/StudentForm';
import { saveStudent } from '../actions';

export default function NewStudentPage() {
  return (
    <main>
      <header className="flex items-center gap-3 border-b border-stone-200 bg-white p-4">
        <Link href="/siswa" aria-label="Kembali" className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-stone-300">‹</Link>
        <h1 className="text-xl font-bold">Siswa baru</h1>
      </header>
      <StudentForm action={saveStudent} initial={{}} />
    </main>
  );
}
