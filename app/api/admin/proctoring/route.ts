import { NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { requireAdmin } from '@/lib/supabase/admin';

export async function GET() {
  const { supabase, error } = await requireAdmin();
  if (error || !supabase) return error;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const db =
    url && serviceKey
      ? createSupabaseAdmin(url, serviceKey, {
          auth: { autoRefreshToken: false, persistSession: false },
        })
      : supabase;

  const { data, error: dbErr } = await db
    .from('quiz_attempts')
    .select(
      'id, user_id, title, scheduled_test_id, score, max_score, violation_count, is_flagged, auto_submitted_reason, submitted_at, profiles(full_name, email)'
    )
    .eq('is_flagged', true)
    .order('submitted_at', { ascending: false })
    .limit(50);

  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 400 });
  }

  return NextResponse.json({ flaggedAttempts: data ?? [] });
}
