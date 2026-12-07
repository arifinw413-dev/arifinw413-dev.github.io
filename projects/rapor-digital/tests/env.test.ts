import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readSupabaseEnv } from '../src/lib/supabase/env.ts';

const ok = { url: 'https://abcdefgh.supabase.co', key: 'eyJhbGciOi.payload.sig' };

test('konfigurasi benar diterima (spasi di ujung dirapikan)', () => {
  assert.deepEqual(readSupabaseEnv({ url: ` ${ok.url} `, key: ` ${ok.key}\n` }), ok);
});

test('kosong: pesan menyebut variabel yang kurang dan cara memperbaiki', () => {
  assert.throws(() => readSupabaseEnv({}), (e: Error) =>
    e.message.includes('NEXT_PUBLIC_SUPABASE_URL belum terisi') && e.message.includes('NEXT_PUBLIC_SUPABASE_ANON_KEY belum terisi')
    && e.message.includes('.env.local') && e.message.includes('npm run dev'));
  assert.throws(() => readSupabaseEnv({ url: ok.url }), /ANON_KEY belum terisi/);
});

test('contoh dari .env.example tidak lolos', () => {
  assert.throws(() => readSupabaseEnv({ url: 'https://<project-ref>.supabase.co', key: ok.key }), /masih berisi contoh/);
  assert.throws(() => readSupabaseEnv({ url: ok.url, key: '<anon public key>' }), /masih berisi contoh/);
});

test('alamat salah bentuk dan kunci bercampur spasi ditolak', () => {
  assert.throws(() => readSupabaseEnv({ url: 'abcdefgh.supabase.co', key: ok.key }), /alamat lengkap/);
  assert.throws(() => readSupabaseEnv({ url: ok.url, key: 'abc def' }), /spasi/);
});
