'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const items = [
  { href: '/', label: 'Beranda' },
  { href: '/nilai', label: 'Nilai' },
  { href: '/rekap', label: 'Rekap' },
  { href: '/siswa', label: 'Siswa' },
  { href: '/lainnya', label: 'Lainnya' },
];

export default function BottomNav() {
  const path = usePathname();
  return (
    <nav aria-label="Menu utama" className="fixed inset-x-0 bottom-0 z-10 flex border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)] print:hidden">
      {items.map((it) => {
        const on = it.href === '/' ? path === '/' : path.startsWith(it.href);
        return (
          <Link key={it.href} href={it.href} aria-current={on ? 'page' : undefined}
            className={`flex min-h-14 flex-1 items-center justify-center text-xs ${on ? 'font-bold text-teal-700' : 'text-stone-600'}`}>
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}
