import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/supabase/admin';

const QuestionImportSchema = z.object({
  id: z.string().min(1),
  question: z.string().min(1),
  options: z.tuple([z.string().min(1), z.string().min(1), z.string().min(1), z.string().min(1)]),
  correctIndex: z.number().int().min(0).max(3),
  explanation: z.string().optional().default('Refer to NCERT.'),
  solution: z.string().optional(),
  ncertRef: z.string().optional().default('NCERT'),
  topic: z.string().optional().default('General'),
  difficulty: z.enum(['Easy', 'Medium', 'Hard']).optional().default('Medium'),
  format: z
    .enum([
      'Standard MCQ',
      'Assertion-Reason',
      'Statement I & II',
      'Match the Following',
      'Diagram-Based',
    ])
    .optional()
    .default('Standard MCQ'),
  year: z.number().int().optional(),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
});

const ChapterImportSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  subject: z.enum(['biology', 'chemistry', 'physics']),
  subPart: z.enum([
    'botany',
    'zoology',
    'physical',
    'inorganic',
    'organic',
    'physics-11',
    'physics-12',
  ]),
  classLevel: z.enum(['11', '12']),
  unitNumber: z.number().int().positive(),
  title: z.string().min(1),
  summary: z.string().optional().default(''),
  weightageHint: z.string().optional().default(''),
  estimatedHours: z.number().positive().optional().default(3),
  isFree: z.boolean().optional().default(true),
  isPublished: z.boolean().optional().default(true),
  notes: z.array(z.unknown()).optional().default([]),
  quickRef: z.record(z.string(), z.unknown()).optional().default({}),
  biologyExtras: z.record(z.string(), z.unknown()).optional().default({}),
  pyqs: z.array(QuestionImportSchema).optional().default([]),
  quizPool: z.array(QuestionImportSchema).optional().default([]),
  practicePool: z.array(QuestionImportSchema).optional().default([]),
});

export async function POST(request: Request) {
  const { supabase, error } = await requireAdmin();
  if (error || !supabase) return error;

  const body = await request.json().catch(() => null);
  const parsed = ChapterImportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid chapter JSON schema.', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const ch = parsed.data;
  const hasFull = ch.notes.length > 0 || ch.pyqs.length > 0 || ch.quizPool.length > 0;

  const { error: chErr } = await supabase.from('chapters').upsert(
    {
      id: ch.id,
      slug: ch.slug,
      subject: ch.subject,
      sub_part: ch.subPart,
      class_level: ch.classLevel,
      unit_number: ch.unitNumber,
      title: ch.title,
      summary: ch.summary,
      weightage_hint: ch.weightageHint,
      estimated_hours: ch.estimatedHours,
      has_full_content: hasFull,
      is_published: ch.isPublished,
      is_free: ch.isFree,
      notes_json: ch.notes,
      quick_ref_json: ch.quickRef,
      extras_json: ch.biologyExtras,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );

  if (chErr) {
    return NextResponse.json({ error: chErr.message }, { status: 400 });
  }

  const questionRows = [
    ...ch.pyqs.map((q) => ({ q, source: 'pyq' as const })),
    ...ch.quizPool.map((q) => ({ q, source: 'quiz' as const })),
    ...ch.practicePool.map((q) => ({
      q,
      source:
        q.level === 3
          ? ('practice_l3' as const)
          : q.level === 2
          ? ('practice_l2' as const)
          : ('practice_l1' as const),
    })),
  ].map(({ q, source }) => ({
    external_id: `${ch.id}-${source}-${q.id}`,
    chapter_id: ch.id,
    subject: ch.subject,
    sub_part: ch.subPart,
    source_type: source,
    year: q.year ?? null,
    topic: q.topic,
    difficulty: q.difficulty,
    format: q.format,
    question: q.question,
    options: q.options,
    correct_index: q.correctIndex,
    explanation: q.solution ?? q.explanation,
    ncert_ref: q.ncertRef,
  }));

  if (questionRows.length > 0) {
    const { error: qErr } = await supabase
      .from('questions')
      .upsert(questionRows, { onConflict: 'external_id' });
    if (qErr) {
      return NextResponse.json({ error: qErr.message }, { status: 400 });
    }
  }

  return NextResponse.json({
    imported: true,
    chapterId: ch.id,
    questionsSynced: questionRows.length,
  });
}
