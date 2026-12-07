// Membaca konfigurasi Supabase dan memberi pesan yang jelas bila salah. Fungsi murni (teruji).
// Penting: pemanggil harus menulis process.env.NEXT_PUBLIC_... secara harfiah (Next.js hanya
// menyisipkan nilai pada penulisan seperti itu, terutama di middleware).

export type SupabaseEnv = { url: string; key: string };

export function readSupabaseEnv(raw: { url?: string; key?: string }): SupabaseEnv {
  const url = (raw.url ?? '').trim();
  const key = (raw.key ?? '').trim();
  const problems: string[] = [];

  if (!url) problems.push('NEXT_PUBLIC_SUPABASE_URL belum terisi');
  else if (/[<>]/.test(url) || /project-ref|xxxx/i.test(url)) problems.push('NEXT_PUBLIC_SUPABASE_URL masih berisi contoh dari .env.example');
  else if (!/^https?:\/\/\S+$/.test(url)) problems.push('NEXT_PUBLIC_SUPABASE_URL harus berupa alamat lengkap, mis. https://abcdefgh.supabase.co');

  if (!key) problems.push('NEXT_PUBLIC_SUPABASE_ANON_KEY belum terisi');
  else if (/[<>]/.test(key) || /anon public key/i.test(key)) problems.push('NEXT_PUBLIC_SUPABASE_ANON_KEY masih berisi contoh dari .env.example');
  else if (/\s/.test(key)) problems.push('NEXT_PUBLIC_SUPABASE_ANON_KEY tidak boleh mengandung spasi atau baris baru');

  if (problems.length > 0) {
    throw new Error(
      `Konfigurasi Supabase belum benar:\n- ${problems.join('\n- ')}\n\n` +
      'Perbaikan: buat berkas bernama .env.local (diawali titik) di folder yang sama dengan package.json, ' +
      'isi dua baris tanpa tanda kutip, simpan, lalu hentikan (Ctrl+C) dan jalankan ulang "npm run dev". ' +
      'Nilainya ada di Supabase Dashboard > Project Settings > API.',
    );
  }
  return { url, key };
}
