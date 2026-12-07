import { login } from './actions';

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-5 p-6">
      <h1 className="text-2xl font-bold">Rapor Digital SD</h1>
      <form action={login} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Email
          <input name="email" type="email" required autoComplete="username" className="min-h-12 rounded-xl border border-stone-300 bg-white px-3 text-base" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Kata sandi
          <input name="password" type="password" required autoComplete="current-password" className="min-h-12 rounded-xl border border-stone-300 bg-white px-3 text-base" />
        </label>
        {error && <p role="alert" className="text-sm text-red-700">Email atau kata sandi salah.</p>}
        <button className="min-h-12 rounded-xl bg-teal-700 font-semibold text-white">Masuk</button>
      </form>
      <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-sm text-stone-700">
        <p className="font-semibold text-stone-900">Akun Demo (Public Review)</p>
        <p className="mt-1">Email: <code className="rounded bg-stone-200 px-1 py-0.5 text-xs">admin@example.com</code></p>
        <p className="mt-0.5">Kata sandi: <code className="rounded bg-stone-200 px-1 py-0.5 text-xs">123456</code></p>
      </div>
    </main>
  );
}
