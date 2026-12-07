import Link from 'next/link';
import { logout } from '@/app/login/actions';
import { createClient } from '@/lib/supabase/server';

const MENU_ITEMS = [
  {
    href: '/siswa/impor',
    title: 'Impor siswa dari CSV',
    desc: 'Unggah daftar siswa sekaligus ke kelas aktif',
  },
  {
    href: '/siswa/baru',
    title: 'Tambah siswa baru',
    desc: 'Masukkan data satu siswa secara manual',
  },
  {
    href: '/audit-ai',
    title: 'Riwayat perubahan AI',
    desc: 'Catatan audit semua perubahan nilai oleh AI Assistant',
  },
  {
    href: '/diagnosa',
    title: 'Diagnosa data',
    desc: 'Periksa koneksi Supabase, izin tabel, dan jumlah data',
  },
] as const;

export default async function LainnyaPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  return (
    <main>
      <header className="sticky top-0 z-10 border-b border-stone-200 bg-white p-4">
        <h1 className="text-xl font-bold">Lainnya</h1>
      </header>

      <div className="flex flex-col gap-4 p-4">
        <section className="rounded-2xl border border-stone-200 bg-white p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-stone-500">Akun masuk</p>
              <p className="truncate text-sm font-semibold">{user?.email ?? 'Pengguna'}</p>
            </div>
            <form action={logout}>
              <button
                type="submit"
                className="min-h-11 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-800 hover:bg-red-100"
              >
                Keluar
              </button>
            </form>
          </div>
        </section>

        <section aria-label="Menu tambahan">
          <ul className="flex flex-col gap-2">
            {MENU_ITEMS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white px-4 py-3 hover:border-teal-600"
                >
                  <div>
                    <p className="text-sm font-semibold">{item.title}</p>
                    <p className="text-xs text-stone-600">{item.desc}</p>
                  </div>
                  <span aria-hidden="true" className="text-lg text-stone-400">›</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
