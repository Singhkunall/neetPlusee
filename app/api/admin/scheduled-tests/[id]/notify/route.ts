import { NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { Resend } from 'resend';
import { requireAdmin } from '@/lib/supabase/admin';
import {
  buildTestEmailHtml,
  getResendConfig,
} from '@/lib/notifications/testAnnouncement';

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { supabase, error } = await requireAdmin();
  if (error || !supabase) return error;

  const { apiKey, fromEmail } = getResendConfig();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'RESEND_API_KEY is not configured in .env.local.' },
      { status: 503 }
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return NextResponse.json(
      { error: 'SUPABASE_SERVICE_ROLE_KEY is required on the server to list registered users.' },
      { status: 503 }
    );
  }

  const { id } = await context.params;

  const { data: test, error: testErr } = await supabase
    .from('scheduled_tests')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (testErr || !test) {
    return NextResponse.json({ error: 'Scheduled test not found.' }, { status: 404 });
  }

  if (!test.is_published) {
    return NextResponse.json(
      { error: 'Publish this test before emailing students.' },
      { status: 400 }
    );
  }

  let chapterTitle: string | null = null;
  if (test.chapter_id) {
    const { data: ch } = await supabase
      .from('chapters')
      .select('title')
      .eq('id', test.chapter_id)
      .maybeSingle();
    chapterTitle = ch?.title ?? null;
  }

  // Paginate all registered user emails via Service Role client
  const adminClient = createSupabaseAdmin(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const emails: string[] = [];
  let page = 1;
  const perPage = 1000;
  while (true) {
    const { data: usersPage, error: listErr } = await adminClient.auth.admin.listUsers({
      page,
      perPage,
    });
    if (listErr) {
      return NextResponse.json(
        { error: `Failed to list registered students: ${listErr.message}` },
        { status: 500 }
      );
    }
    const batchUsers = usersPage?.users ?? [];
    for (const u of batchUsers) {
      if (u.email) emails.push(u.email);
    }
    if (batchUsers.length < perPage) break;
    page += 1;
  }

  const uniqueEmails = Array.from(new Set(emails));
  if (uniqueEmails.length === 0) {
    return NextResponse.json({ sentCount: 0, failedCount: 0 }, { status: 200 });
  }

  const html = buildTestEmailHtml({
    ...test,
    chapterTitle,
  });
  const subject = `📢 ${test.title} — NEETPulse Live Test`;
  const resend = new Resend(apiKey);

  let sentCount = 0;
  let failedCount = 0;

  // Send in chunks of 100 recipients per Resend batch call
  for (let i = 0; i < uniqueEmails.length; i += 100) {
    const chunk = uniqueEmails.slice(i, i + 100);
    const payload = chunk.map((to) => ({
      from: fromEmail,
      to,
      subject,
      html,
    }));

    try {
      const { error: sendErr } = await resend.batch.send(payload);
      if (sendErr) {
        console.error('[Resend batch error]', sendErr);
        failedCount += chunk.length;
      } else {
        sentCount += chunk.length;
      }
    } catch (err) {
      console.error('[Resend batch exception]', err);
      failedCount += chunk.length;
    }
  }

  const notifiedAt = new Date().toISOString();
  if (sentCount > 0) {
    await supabase
      .from('scheduled_tests')
      .update({ notified_at: notifiedAt })
      .eq('id', id);
  }

  return NextResponse.json({ sentCount, failedCount, notifiedAt }, { status: 200 });
}
