import { NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { z } from 'zod';
import { requireAdmin } from '@/lib/supabase/admin';

const FlagSchema = z.object({
  is_flagged: z.boolean(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ attemptId: string }> }
) {
  const { supabase, error } = await requireAdmin();
  if (error || !supabase) return error;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return NextResponse.json(
      { error: 'SUPABASE_SERVICE_ROLE_KEY is required on the server.' },
      { status: 503 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = FlagSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid is_flagged payload.' }, { status: 400 });
  }

  const { attemptId } = await context.params;
  const adminClient = createSupabaseAdmin(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data, error: dbErr } = await adminClient
    .from('quiz_attempts')
    .update({ is_flagged: parsed.data.is_flagged })
    .eq('id', attemptId)
    .select('id, is_flagged')
    .single();

  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 400 });
  }

  return NextResponse.json({ attempt: data }, { status: 200 });
}
