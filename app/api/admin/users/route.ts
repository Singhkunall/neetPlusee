import { NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { requireAdmin } from '@/lib/supabase/admin';

function todayIst(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export async function GET(request: Request) {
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

  const adminClient = createSupabaseAdmin(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { searchParams } = new URL(request.url);
  const search = (searchParams.get('search') || '').trim().toLowerCase();
  const filter = (searchParams.get('filter') || 'all').toLowerCase();
  const page = Math.max(1, Number(searchParams.get('page') || '1') || 1);
  const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit') || '50') || 50));

  const [profilesRes, attemptsRes] = await Promise.all([
    adminClient
      .from('profiles')
      .select(
        'id, email, full_name, student_class, target_year, target_score, focus_subject, role, current_streak, longest_streak, last_study_date, onboarding_completed, created_at'
      )
      .order('created_at', { ascending: false }),
    adminClient
      .from('quiz_attempts')
      .select('user_id, accuracy, violation_count, is_flagged, submitted_at')
      .not('submitted_at', 'is', null),
  ]);

  if (profilesRes.error) {
    return NextResponse.json({ error: profilesRes.error.message }, { status: 400 });
  }

  // Optional enrichment from GoTrue auth.users (silently skipped if key is sb_secret_...)
  const authMetaMap = new Map<string, { last_sign_in_at: string | null; created_at: string }>();
  try {
    const { data: authData } = await adminClient.auth.admin.listUsers({ page: 1, perPage: 1000 });
    for (const u of authData?.users ?? []) {
      authMetaMap.set(u.id, {
        last_sign_in_at: u.last_sign_in_at ?? null,
        created_at: u.created_at,
      });
    }
  } catch {
    // Ignore when sb_secret_ key is used
  }

  const attemptStats = new Map<
    string,
    { total: number; accuracySum: number; violations: number; flagged: number }
  >();
  let totalTestsTaken = 0;
  let totalFlaggedAttempts = 0;

  for (const a of attemptsRes.data ?? []) {
    totalTestsTaken += 1;
    if (a.is_flagged) totalFlaggedAttempts += 1;
    const cur = attemptStats.get(a.user_id) ?? {
      total: 0,
      accuracySum: 0,
      violations: 0,
      flagged: 0,
    };
    cur.total += 1;
    cur.accuracySum += Number(a.accuracy ?? 0);
    cur.violations += Number(a.violation_count ?? 0);
    if (a.is_flagged) cur.flagged += 1;
    attemptStats.set(a.user_id, cur);
  }

  const today = todayIst();
  const allUsers = (profilesRes.data ?? []).map((p) => {
    const stats = attemptStats.get(p.id) ?? {
      total: 0,
      accuracySum: 0,
      violations: 0,
      flagged: 0,
    };
    const authMeta = authMetaMap.get(p.id);
    const avgAccuracy = stats.total > 0 ? Math.round(stats.accuracySum / stats.total) : 0;
    return {
      id: p.id,
      email: p.email,
      fullName: p.full_name || 'NEET Aspirant',
      studentClass: p.student_class || 'Class 11',
      targetYear: p.target_year || 'NEET 2027',
      targetScore: p.target_score || '650+',
      focusSubject: p.focus_subject || 'biology',
      role: p.role || 'student',
      currentStreak: p.current_streak ?? 0,
      longestStreak: p.longest_streak ?? 0,
      lastStudyDate: p.last_study_date ?? null,
      studiedToday: p.last_study_date === today,
      onboardingCompleted: Boolean(p.onboarding_completed),
      totalAttempts: stats.total,
      avgAccuracy,
      totalViolations: stats.violations,
      flaggedAttempts: stats.flagged,
      createdAt: authMeta?.created_at ?? p.created_at,
      lastSignInAt: authMeta?.last_sign_in_at ?? null,
    };
  });

  const activeTodayCount = allUsers.filter((u) => u.studiedToday).length;
  const adminCount = allUsers.filter((u) => u.role === 'admin').length;

  let filtered = allUsers;
  if (filter === 'flagged') {
    filtered = filtered.filter((u) => u.flaggedAttempts > 0 || u.totalViolations > 0);
  } else if (filter === 'active_today') {
    filtered = filtered.filter((u) => u.studiedToday);
  }

  if (search) {
    filtered = filtered.filter(
      (u) =>
        u.fullName.toLowerCase().includes(search) || u.email.toLowerCase().includes(search)
    );
  }

  const totalCount = filtered.length;
  const start = (page - 1) * limit;
  const paged = filtered.slice(start, start + limit);

  return NextResponse.json({
    summary: {
      totalStudents: allUsers.length,
      activeToday: activeTodayCount,
      totalTestsTaken,
      totalFlaggedAttempts,
    },
    users: paged,
    totalCount,
    totalRegistered: allUsers.length,
    activeTodayCount,
    adminCount,
    page,
    totalPages: Math.max(1, Math.ceil(totalCount / limit)),
  });
}
