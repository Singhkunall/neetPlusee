export interface SmsSendResult {
  smsSent: number;
  smsFailed: number;
  smsError: string | null;
}

function normalizeIndianPhone(raw: string): string {
  const cleaned = raw.replace(/[\s\-()]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('+')) return cleaned;
  if (cleaned.length === 10 && /^[6-9]\d{9}$/.test(cleaned)) {
    return `+91${cleaned}`;
  }
  return cleaned;
}

export function parsePhoneList(input: string | string[] | undefined | null): string[] {
  if (!input) return [];
  const rawList = Array.isArray(input) ? input : input.split(/[,;\n]+/);
  const normalized = rawList
    .map((s) => normalizeIndianPhone(s.trim()))
    .filter((s) => s.length >= 10);
  return Array.from(new Set(normalized));
}

export async function sendTestSmsAlerts(
  phones: string[],
  message: string
): Promise<SmsSendResult> {
  if (phones.length === 0) {
    return { smsSent: 0, smsFailed: 0, smsError: null };
  }

  const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const twilioToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const twilioFrom = process.env.TWILIO_FROM_NUMBER?.trim();
  const fast2SmsKey = process.env.FAST2SMS_API_KEY?.trim();

  if (twilioSid && twilioToken && twilioFrom) {
    let smsSent = 0;
    let smsFailed = 0;
    let smsError: string | null = null;
    const authHeader = `Basic ${Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64')}`;

    for (const to of phones) {
      try {
        const params = new URLSearchParams({
          To: to,
          From: twilioFrom,
          Body: message,
        });
        const res = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
          {
            method: 'POST',
            headers: {
              Authorization: authHeader,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: params.toString(),
          }
        );
        if (!res.ok) {
          const errJson = (await res.json().catch(() => null)) as { message?: string } | null;
          smsError = errJson?.message || `Twilio HTTP ${res.status}`;
          smsFailed += 1;
        } else {
          smsSent += 1;
        }
      } catch (err) {
        smsError = err instanceof Error ? err.message : 'Twilio request failed';
        smsFailed += 1;
      }
    }
    return { smsSent, smsFailed, smsError };
  }

  if (fast2SmsKey) {
    // Fast2SMS Quick SMS expects 10-digit Indian numbers comma-separated
    const numbers10 = phones
      .map((p) => p.replace(/^\+91/, '').replace(/\D/g, ''))
      .filter((n) => n.length === 10);

    if (numbers10.length === 0) {
      return {
        smsSent: 0,
        smsFailed: phones.length,
        smsError: 'Fast2SMS requires 10-digit Indian mobile numbers.',
      };
    }

    try {
      const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: {
          authorization: fast2SmsKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          route: 'q',
          message,
          language: 'english',
          flash: 0,
          numbers: numbers10.join(','),
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        return?: boolean;
        message?: string | string[];
      } | null;
      if (!res.ok || json?.return === false) {
        const msg = Array.isArray(json?.message)
          ? json?.message.join(', ')
          : json?.message || `Fast2SMS HTTP ${res.status}`;
        return { smsSent: 0, smsFailed: numbers10.length, smsError: msg };
      }
      return { smsSent: numbers10.length, smsFailed: 0, smsError: null };
    } catch (err) {
      return {
        smsSent: 0,
        smsFailed: numbers10.length,
        smsError: err instanceof Error ? err.message : 'Fast2SMS request failed',
      };
    }
  }

  return {
    smsSent: 0,
    smsFailed: phones.length,
    smsError:
      'No SMS provider configured. Add TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN + TWILIO_FROM_NUMBER (or FAST2SMS_API_KEY) to Vercel env vars.',
  };
}
