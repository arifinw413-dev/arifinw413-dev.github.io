import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { handleAiConfirm, requireAdminUser } from '@/lib/ai/server/service';

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const guard = await requireAdminUser(supabase);
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  let body: {
    proposalId?: unknown;
    action?: unknown;
    fallbackToken?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Format permintaan tidak valid.' }, { status: 400 });
  }

  const proposalId = typeof body.proposalId === 'string' ? body.proposalId.trim() : '';
  const action = body.action === 'apply' || body.action === 'cancel' ? body.action : null;
  const fallbackToken = typeof body.fallbackToken === 'string' ? body.fallbackToken : undefined;

  if (!proposalId || !action) {
    return NextResponse.json({ error: 'Data konfirmasi tidak lengkap.' }, { status: 400 });
  }

  const result = await handleAiConfirm({
    supabase,
    user: guard.user,
    proposalId,
    action,
    fallbackToken,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.statusCode });
  }

  return NextResponse.json(result);
}
