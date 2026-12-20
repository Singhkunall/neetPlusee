import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

const SubmitQuizSchema = z.object({
  attemptId: z.string().uuid(),
  responses: z.record(z.string(), z.number().int().min(0).max(3)).default({}),
  avgTimePerQuestionSec: z.number().int().min(0).max(3600).optional(),
  violationCount: z.number().int().min(0).max(100).optional().default(0),
  violationLogs: z.array(z.unknown()).optional().default([]),
  autoSubmittedReason: z.string().max(120).optional().nullable(),
});

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    if (!supabase) {
      return NextResponse.json(
        { error: 'Supabase is not configured on the server.' },
        { status: 503 }
      );
    }

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Authentication required to submit test.' },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = SubmitQuizSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid submission payload.', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const {
      attemptId,
      responses,
      avgTimePerQuestionSec,
      violationCount,
      violationLogs,
      autoSubmittedReason,
    } = parsed.data;

    const { data, error } = await supabase.rpc('grade_quiz_attempt', {
      p_attempt_id: attemptId,
      p_responses: responses,
      p_avg_time_sec: avgTimePerQuestionSec ?? 0,
    });

    if (error) {
      const msg = error.message || 'Failed to grade quiz attempt';
      const status = msg.includes('not found') || msg.includes('forbidden') ? 404 : 400;
      return NextResponse.json({ error: msg }, { status });
    }

    let proctoring = {
      isFlagged: violationCount >= 3 || Boolean(autoSubmittedReason),
      violationCount,
      autoSubmittedReason: autoSubmittedReason ?? null,
    };

    if (violationCount > 0 || autoSubmittedReason) {
      const { data: procData } = await supabase.rpc('record_exam_proctoring', {
        p_attempt_id: attemptId,
        p_violation_count: violationCount,
        p_violation_logs: violationLogs,
        p_auto_submitted_reason: autoSubmittedReason ?? null,
      });
      if (procData) {
        proctoring = procData;
      }
    }

    return NextResponse.json({ ...(data as Record<string, unknown>), proctoring }, { status: 200 });
  } catch (err) {
    console.error('[POST /api/quiz/submit]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
