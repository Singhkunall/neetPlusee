import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function requireAdmin() {
  const supabase = await createClient();
  if (!supabase) {
    return {
      supabase: null,
      user: null,
      error: NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 }),
    };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      supabase: null,
      user: null,
      error: NextResponse.json({ error: 'Authentication required.' }, { status: 401 }),
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError || profile?.role !== 'admin') {
    return {
      supabase: null,
      user: null,
      error: NextResponse.json({ error: 'Admin access required.' }, { status: 403 }),
    };
  }

  return { supabase, user, error: null };
}
