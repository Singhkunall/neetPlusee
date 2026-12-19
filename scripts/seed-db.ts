import fs from 'node:fs';
import path from 'node:path';
import { config } from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import type { Chapter, NEETQuestion } from '../types/neet';

config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error(
    '❌ Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local.\n' +
      '   Copy .env.local.example to .env.local and fill in your Supabase project keys first.'
  );
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function loadChaptersFromDirOrFile(dirName: string, fallbackFile: string): Chapter[] {
  const dirPath = path.join(process.cwd(), 'data', dirName);
  const chapters: Chapter[] = [];

  if (fs.existsSync(dirPath)) {
    const files = fs
      .readdirSync(dirPath)
      .filter((f) => f.endsWith('.json') && f !== 'manifest.json')
      .sort();
    for (const file of files) {
      const raw = JSON.parse(fs.readFileSync(path.join(dirPath, file), 'utf8')) as Chapter;
      chapters.push(raw);
    }
  }

  if (chapters.length === 0) {
    const filePath = path.join(process.cwd(), 'data', fallbackFile);
    if (fs.existsSync(filePath)) {
      const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as { chapters?: Chapter[] };
      if (Array.isArray(raw.chapters)) {
        chapters.push(...raw.chapters);
      }
    }
  }

  return chapters;
}

type QuestionSourceType = 'pyq' | 'quiz' | 'practice_l1' | 'practice_l2' | 'practice_l3';

function mapQuestionRow(ch: Chapter, q: NEETQuestion, sourceType: QuestionSourceType) {
  return {
    external_id: `${ch.id}-${sourceType}-${q.id}`,
    chapter_id: ch.id,
    subject: ch.subject,
    sub_part: ch.subPart,
    source_type: sourceType,
    year: q.year ?? null,
    topic: q.topic,
    difficulty: q.difficulty,
    format: q.format,
    question: q.question,
    options: q.options,
    correct_index: q.correctIndex,
    explanation: q.explanation,
    ncert_ref: q.ncertRef,
  };
}

async function seed() {
  const biologyChapters = loadChaptersFromDirOrFile('biology', 'biology.json');
  const chemistryChapters = loadChaptersFromDirOrFile('chemistry', 'chemistry.json');
  const physicsChapters = loadChaptersFromDirOrFile('physics', 'physics.json');

  const allChapters = [...biologyChapters, ...chemistryChapters, ...physicsChapters];
  console.log(
    `📦 Loaded ${allChapters.length} chapters (Bio: ${biologyChapters.length}, Chem: ${chemistryChapters.length}, Phy: ${physicsChapters.length})`
  );

  // 1. Upsert chapters in batches
  const chapterRows = allChapters.map((ch) => ({
    id: ch.id,
    slug: ch.slug,
    subject: ch.subject,
    sub_part: ch.subPart,
    class_level: ch.classLevel,
    unit_number: ch.unitNumber,
    title: ch.title,
    summary: ch.summary ?? '',
    weightage_hint: ch.weightageHint ?? '',
    estimated_hours: ch.estimatedHours ?? 3,
    has_full_content: Boolean(ch.hasFullContent),
    is_published: true,
    notes_json: ch.notes ?? [],
    quick_ref_json: ch.quickRef ?? {},
    extras_json: ch.biologyExtras ?? {},
    updated_at: new Date().toISOString(),
  }));

  const { error: chErr } = await supabase
    .from('chapters')
    .upsert(chapterRows, { onConflict: 'id' });

  if (chErr) {
    console.error('❌ Failed to upsert chapters:', chErr.message);
    process.exit(1);
  }
  console.log(`✅ Upserted ${chapterRows.length} chapters.`);

  // 2. Flatten and deduplicate questions
  const questionMap = new Map<string, ReturnType<typeof mapQuestionRow>>();
  for (const ch of allChapters) {
    for (const q of ch.pyqs ?? []) {
      const row = mapQuestionRow(ch, q, 'pyq');
      questionMap.set(row.external_id, row);
    }
    for (const q of ch.quizPool ?? []) {
      const row = mapQuestionRow(ch, q, 'quiz');
      questionMap.set(row.external_id, row);
    }
    for (const q of ch.practicePool ?? []) {
      const lvl = q.level ?? 1;
      const src: QuestionSourceType =
        lvl === 3 ? 'practice_l3' : lvl === 2 ? 'practice_l2' : 'practice_l1';
      const row = mapQuestionRow(ch, q, src);
      questionMap.set(row.external_id, row);
    }
  }

  const questionRows = Array.from(questionMap.values());
  const CHUNK_SIZE = 200;
  for (let i = 0; i < questionRows.length; i += CHUNK_SIZE) {
    const chunk = questionRows.slice(i, i + CHUNK_SIZE);
    const { error: qErr } = await supabase
      .from('questions')
      .upsert(chunk, { onConflict: 'external_id' });
    if (qErr) {
      console.error(`❌ Failed to upsert questions batch ${i / CHUNK_SIZE + 1}:`, qErr.message);
      process.exit(1);
    }
  }

  console.log(`✅ Upserted ${questionRows.length} unique questions.`);
  console.log('🎉 Database seed complete!');
}

seed().catch((err) => {
  console.error('❌ Seed error:', err);
  process.exit(1);
});
