import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { handleAiChatTurn, requireAdminUser } from '@/lib/ai/server/service';

export const maxDuration = 120;

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const guard = await requireAdminUser(supabase);
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  let body: {
    message?: unknown;
    conversationId?: unknown;
    page?: {
      pathname?: string;
      kelas?: string | null;
      smt?: string | null;
      mapel?: string | null;
      tp?: string | null;
    };
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Format permintaan tidak valid.' }, { status: 400 });
  }

  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (!message) {
    return NextResponse.json({ error: 'Ketik pertanyaan atau perintah terlebih dahulu.' }, { status: 400 });
  }
  if (message.length > 800) {
    return NextResponse.json({ error: 'Pesan terlalu panjang (maksimal 800 karakter).' }, { status: 400 });
  }

  const conversationId = typeof body.conversationId === 'string' ? body.conversationId : null;
  const page = body.page ?? {};

  const result = await handleAiChatTurn({
    supabase,
    user: guard.user,
    message,
    conversationId,
    pageParams: {
      pathname: typeof page.pathname === 'string' ? page.pathname : '/',
      kelas: page.kelas ?? null,
      smt: page.smt ?? null,
      mapel: page.mapel ?? null,
      tp: page.tp ?? null,
    },
  });

  return NextResponse.json(result);
}
