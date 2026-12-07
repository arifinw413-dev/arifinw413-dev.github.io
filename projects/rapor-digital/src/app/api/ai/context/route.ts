import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { loadInitialAiState, requireAdminUser } from '@/lib/ai/server/service';

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const guard = await requireAdminUser(supabase);
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const sp = request.nextUrl.searchParams;
  const data = await loadInitialAiState(supabase, guard.user.id, {
    pathname: sp.get('pathname') ?? '/',
    kelas: sp.get('kelas'),
    smt: sp.get('smt'),
    mapel: sp.get('mapel'),
    tp: sp.get('tp'),
  });

  return NextResponse.json(data);
}
