export interface TestAnnouncementInput {
  id: string;
  title: string;
  description?: string | null;
  mode: 'full_mock' | 'chapter_quiz' | 'multi_chapter';
  question_count: number;
  duration_sec: number;
  starts_at: string;
  ends_at: string;
  syllabus_summary?: string | null;
  chapterTitle?: string | null;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatIst(iso: string): string {
  return (
    new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso)) + ' IST'
  );
}

export function getResendConfig() {
  return {
    apiKey: process.env.RESEND_API_KEY || '',
    fromEmail: process.env.RESEND_FROM_EMAIL || 'NEETPulse <onboarding@resend.dev>',
    appUrl: (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, ''),
  };
}

export function buildTestEmailHtml(test: TestAnnouncementInput): string {
  const { appUrl } = getResendConfig();
  const ctaUrl = `${appUrl}/mocks`;
  const durationMins = Math.max(1, Math.round(test.duration_sec / 60));
  const syllabusText =
    test.syllabus_summary?.trim() ||
    test.chapterTitle?.trim() ||
    (test.mode === 'full_mock'
      ? 'Full NEET (UG) Syllabus — Physics, Chemistry, Botany & Zoology'
      : 'Selected NCERT Syllabus');

  const startIst = formatIst(test.starts_at);
  const endIst = formatIst(test.ends_at);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(test.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background:#0f172a;padding:24px 28px;color:#ffffff;">
              <p style="margin:0;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#34d399;">
                NEETPulse Live Test Announcement
              </p>
              <h1 style="margin:8px 0 0;font-size:22px;line-height:1.3;font-weight:800;color:#ffffff;">
                ${escapeHtml(test.title)}
              </h1>
              ${
                test.description
                  ? `<p style="margin:8px 0 0;font-size:13px;line-height:1.5;color:#cbd5e1;">${escapeHtml(
                      test.description
                    )}</p>`
                  : ''
              }
            </td>
          </tr>

          <tr>
            <td style="padding:24px 28px;">
              <!-- Live Window -->
              <div style="background:#f1f5f9;border-radius:12px;padding:14px 16px;margin-bottom:18px;">
                <p style="margin:0 0 6px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#475569;">
                  Live Exam Window (IST)
                </p>
                <p style="margin:0;font-size:13px;font-weight:600;color:#0f172a;">
                  Starts: ${escapeHtml(startIst)}
                </p>
                <p style="margin:4px 0 0;font-size:13px;font-weight:600;color:#0f172a;">
                  Ends: ${escapeHtml(endIst)}
                </p>
              </div>

              <!-- Exam Format Box -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e2e8f0;border-radius:12px;margin-bottom:18px;">
                <tr>
                  <td style="padding:14px 16px;border-bottom:1px solid #e2e8f0;">
                    <p style="margin:0;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#4f46e5;">
                      Exam Format &amp; Rules
                    </p>
                  </td>
                </tr>
                <tr>
                  <td style="padding:14px 16px;font-size:13px;line-height:1.7;color:#334155;">
                    <strong>Total Questions:</strong> ${test.question_count} MCQs<br />
                    <strong>Duration:</strong> ${durationMins} Minutes<br />
                    <strong>Marking Scheme:</strong> +4 Correct / -1 Incorrect / 0 Unattempted<br />
                    <strong>Ranking Rule:</strong> First Attempt Only • Privacy-First Peer Rank
                  </td>
                </tr>
              </table>

              <!-- Syllabus -->
              <div style="border-left:4px solid #10b981;background:#ecfdf5;border-radius:0 12px 12px 0;padding:14px 16px;margin-bottom:24px;">
                <p style="margin:0 0 4px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#047857;">
                  Test Syllabus
                </p>
                <p style="margin:0;font-size:13px;line-height:1.6;color:#064e3b;white-space:pre-line;">
                  ${escapeHtml(syllabusText)}
                </p>
              </div>

              <!-- CTA -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td align="center">
                    <a href="${escapeHtml(ctaUrl)}"
                       style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-size:14px;font-weight:700;padding:13px 28px;border-radius:12px;">
                      View Test &amp; Schedule &rarr;
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:16px 28px;background:#f8fafc;border-top:1px solid #e2e8f0;text-align:center;font-size:11px;color:#64748b;">
              You received this email because you are registered on NEETPulse.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
