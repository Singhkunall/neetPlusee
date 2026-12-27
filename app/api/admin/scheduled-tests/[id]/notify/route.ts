import { NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { Resend } from 'resend';
import nodemailer from 'nodemailer';
import { requireAdmin } from '@/lib/supabase/admin';
import {
  buildTestEmailHtml,
  getResendConfig,
} from '@/lib/notifications/testAnnouncement';
import { parsePhoneList, sendTestSmsAlerts } from '@/lib/notifications/smsSender';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { supabase, error } = await requireAdmin();
  if (error || !supabase) return error;

  const { apiKey, fromEmail } = getResendConfig();
  const gmailUser = process.env.GMAIL_USER?.trim() || '';
  const gmailPass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, '') || '';
  const hasGmail = Boolean(gmailUser && gmailPass);

  if (!apiKey && !hasGmail) {
    return NextResponse.json(
      { error: 'Configure either RESEND_API_KEY or GMAIL_USER + GMAIL_APP_PASSWORD.' },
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
  const body = (await request.json().catch(() => ({}))) as {
    mobileNumbers?: string[] | string;
  };
  const phones = parsePhoneList(body?.mobileNumbers);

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

  // Fetch all registered student emails from public.profiles via Service Role client
  // (Works with both sb_secret_ keys and legacy service_role JWTs, unlike GoTrue auth.admin.listUsers)
  const adminClient = createSupabaseAdmin(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const emails: string[] = [];
  const { data: profileRows, error: profileListErr } = await adminClient
    .from('profiles')
    .select('email');

  if (!profileListErr && profileRows && profileRows.length > 0) {
    for (const row of profileRows) {
      if (row.email) emails.push(row.email);
    }
  } else {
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
  }

  // Exclude synthetic/test email domains so real batches aren't polluted
  const BLOCKED_DOMAINS = ['@example.com', '@example.org', '@example.net', '@test.com'];
  const uniqueEmails = Array.from(new Set(emails)).filter((e) => {
    const lower = e.toLowerCase().trim();
    return lower.includes('@') && !BLOCKED_DOMAINS.some((d) => lower.endsWith(d));
  });
  if (uniqueEmails.length === 0) {
    return NextResponse.json(
      { sentCount: 0, failedCount: 0, lastError: 'No real student email addresses found.' },
      { status: 200 }
    );
  }

  const html = buildTestEmailHtml({
    ...test,
    chapterTitle,
  });
  const subject = `📢 ${test.title} — NEETPulse Live Test`;

  let sentCount = 0;
  let failedCount = 0;
  let lastError: string | null = null;

  // Prefer Gmail SMTP when configured and Resend is still in onboarding sandbox mode (or no Resend key)
  const useGmail = hasGmail && (!apiKey || fromEmail.includes('onboarding@resend.dev'));

  if (useGmail) {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: gmailUser,
        pass: gmailPass,
      },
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
      } catch (err) {
        console.error('[Gmail SMTP error]', err);
        lastError = err instanceof Error ? err.message : 'Gmail SMTP send failed.';
        failedCount += 1;
      }
    }
  } else {
    const resend = new Resend(apiKey);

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
          // Fallback: send individually so one invalid/sandbox-blocked email doesn't fail valid recipients
          for (const item of payload) {
            try {
              const { error: singleErr } = await resend.emails.send(item);
              if (singleErr) {
                lastError = singleErr.message || sendErr.message || 'Resend rejected email.';
                failedCount += 1;
              } else {
                sentCount += 1;
              }
            } catch (singleEx) {
              lastError =
                singleEx instanceof Error ? singleEx.message : sendErr.message || 'Resend failed.';
              failedCount += 1;
            }
          }
        } else {
          sentCount += chunk.length;
        }
      } catch (err) {
        console.error('[Resend batch exception]', err);
        lastError = err instanceof Error ? err.message : 'Resend request failed.';
        failedCount += chunk.length;
      }
    }
  }

  const notifiedAt = new Date().toISOString();
  if (sentCount > 0) {
    await supabase
      .from('scheduled_tests')
      .update({ notified_at: notifiedAt })
      .eq('id', id);
  }

  // Send SMS alert to any mobile numbers entered by the admin
  let smsSent = 0;
  let smsFailed = 0;
  let smsError: string | null = null;
  if (phones.length > 0) {
    const { appUrl } = getResendConfig();
    const startIst =
      new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(test.starts_at)) + ' IST';
    const smsText = `NEETPulse Live Test: ${test.title}\nStarts: ${startIst}\n${test.question_count} Qs | ${Math.round(
      test.duration_sec / 60
    )} mins (+4/-1)\nSyllabus: ${
      test.syllabus_summary?.trim() || chapterTitle || 'Selected Syllabus'
    }\nJoin: ${appUrl}/mocks`;
    const smsRes = await sendTestSmsAlerts(phones, smsText);
    smsSent = smsRes.smsSent;
    smsFailed = smsRes.smsFailed;
    smsError = smsRes.smsError;
  }

  return NextResponse.json(
    { sentCount, failedCount, notifiedAt, lastError, smsSent, smsFailed, smsError },
    { status: 200 }
  );
}
