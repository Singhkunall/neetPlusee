import { NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { Resend } from 'resend';
import nodemailer from 'nodemailer';
import {
  buildTestEmailHtml,
  getResendConfig,
} from '@/lib/notifications/testAnnouncement';

function getUpcomingSundayWindowIst() {
  // Current time shifted to IST (+05:30)
  const nowUtc = new Date();
  const istMs = nowUtc.getTime() + 5.5 * 60 * 60 * 1000;
  const istDate = new Date(istMs);
  const dayOfWeek = istDate.getUTCDay(); // 0 = Sunday, 6 = Saturday
  const daysUntilSunday = dayOfWeek === 0 ? 0 : 7 - dayOfWeek;

  const sundayIst = new Date(istMs + daysUntilSunday * 86400 * 1000);
  const yyyy = sundayIst.getUTCFullYear();
  const mm = String(sundayIst.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(sundayIst.getUTCDate()).padStart(2, '0');
  const dateStr = `${yyyy}-${mm}-${dd}`;

  return {
    dateStr,
    dayStartIso: new Date(`${dateStr}T00:00:00+05:30`).toISOString(),
    dayEndIso: new Date(`${dateStr}T23:59:59+05:30`).toISOString(),
    startsAtIso: new Date(`${dateStr}T14:00:00+05:30`).toISOString(), // 2:00 PM IST
    endsAtIso: new Date(`${dateStr}T20:00:00+05:30`).toISOString(), // 8:00 PM IST
  };
}

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('authorization');

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return NextResponse.json(
      { error: 'Supabase Service Role configuration missing.' },
      { status: 503 }
    );
  }

  const adminClient = createSupabaseAdmin(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const window = getUpcomingSundayWindowIst();

  // Check if a Sunday live test already exists for this Sunday
  const { data: existing, error: existErr } = await adminClient
    .from('scheduled_tests')
    .select('id, title')
    .gte('starts_at', window.dayStartIso)
    .lte('starts_at', window.dayEndIso)
    .limit(1);

  if (existErr) {
    return NextResponse.json({ error: existErr.message }, { status: 400 });
  }

  if (existing && existing.length > 0) {
    return NextResponse.json(
      {
        created: false,
        message: 'Sunday live test already scheduled for this week.',
        testId: existing[0].id,
        title: existing[0].title,
      },
      { status: 200 }
    );
  }

  const { count } = await adminClient
    .from('scheduled_tests')
    .select('id', { count: 'exact', head: true })
    .eq('mode', 'full_mock');

  const mockNum = (count ?? 0) + 1;
  const title = `All-India NEET Sunday Live Mock #${mockNum}`;
  const syllabusSummary =
    'Full NEET (UG) Syllabus — Physics (45 Qs), Chemistry (45 Qs), Botany (45 Qs) & Zoology (45 Qs)';

  const { data: createdTest, error: insertErr } = await adminClient
    .from('scheduled_tests')
    .insert({
      title,
      description: 'Weekly All-India NTA-pattern 180Q Full Mock (720 Marks)',
      mode: 'full_mock',
      chapter_id: null,
      question_count: 180,
      duration_sec: 10800,
      starts_at: window.startsAtIso,
      ends_at: window.endsAtIso,
      syllabus_summary: syllabusSummary,
      is_published: true,
    })
    .select('*')
    .single();

  if (insertErr || !createdTest) {
    return NextResponse.json(
      { error: insertErr?.message || 'Failed to create weekly mock.' },
      { status: 400 }
    );
  }

  // Fetch registered student emails from profiles
  const { data: profileRows } = await adminClient.from('profiles').select('email');
  const BLOCKED_DOMAINS = ['@example.com', '@example.org', '@example.net', '@test.com'];
  const uniqueEmails = Array.from(
    new Set((profileRows ?? []).map((r) => r.email).filter(Boolean) as string[])
  ).filter((e) => {
    const lower = e.toLowerCase().trim();
    return lower.includes('@') && !BLOCKED_DOMAINS.some((d) => lower.endsWith(d));
  });

  const { apiKey, fromEmail } = getResendConfig();
  const gmailUser = process.env.GMAIL_USER?.trim() || '';
  const gmailPass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, '') || '';
  const hasGmail = Boolean(gmailUser && gmailPass);

  let sentCount = 0;
  let failedCount = 0;

  if (uniqueEmails.length > 0 && (apiKey || hasGmail)) {
    const html = buildTestEmailHtml(createdTest);
    const subject = `📢 ${createdTest.title} — NEETPulse Live Test`;
    const useGmail = hasGmail && (!apiKey || fromEmail.includes('onboarding@resend.dev'));

    if (useGmail) {
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user: gmailUser, pass: gmailPass },
      });
      for (const to of uniqueEmails) {
        try {
          await transporter.sendMail({
            from: `NEETPulse <${gmailUser}>`,
            to,
            subject,
            html,
          });
          sentCount += 1;
        } catch {
          failedCount += 1;
        }
      }
    } else if (apiKey) {
      const resend = new Resend(apiKey);
      for (let i = 0; i < uniqueEmails.length; i += 100) {
        const chunk = uniqueEmails.slice(i, i + 100);
        const payload = chunk.map((to) => ({ from: fromEmail, to, subject, html }));
        try {
          const { error: sendErr } = await resend.batch.send(payload);
          if (sendErr) {
            failedCount += chunk.length;
          } else {
            sentCount += chunk.length;
          }
        } catch {
          failedCount += chunk.length;
        }
      }
    }
  }

  if (sentCount > 0) {
    await adminClient
      .from('scheduled_tests')
      .update({ notified_at: new Date().toISOString() })
      .eq('id', createdTest.id);
  }

  return NextResponse.json(
    {
      created: true,
      testId: createdTest.id,
      title: createdTest.title,
      startsAt: createdTest.starts_at,
      endsAt: createdTest.ends_at,
      sentCount,
      failedCount,
    },
    { status: 200 }
  );
}
