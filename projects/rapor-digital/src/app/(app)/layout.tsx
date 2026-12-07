import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import AssistantWidget from '@/components/assistant/AssistantWidget';
import BottomNav from '@/components/BottomNav';
import { createClient } from '@/lib/supabase/server';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const [
    { data: authData, error: authError },
    { data: adminData, error: adminError },
  ] = await Promise.all([
    supabase.auth.getUser(),
    supabase.rpc('is_admin'),
  ]);
  const user = authData?.user;
  if (authError || !user) redirect('/login');
  if (adminError || adminData !== true) redirect('/login');
  return (
    <div className="mx-auto min-h-dvh max-w-2xl pb-32">
      {children}
      <BottomNav />
      <Suspense fallback={null}><AssistantWidget /></Suspense>
    </div>
  );
}
