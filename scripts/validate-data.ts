import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

const QuestionSchema = z.object({
  id: z.string().min(1),
  question: z.string().min(1),
  options: z.tuple([z.string().min(1), z.string().min(1), z.string().min(1), z.string().min(1)]),
  correctIndex: z.number().int().min(0).max(3),
  explanation: z.string().min(1),
  ncertRef: z.string().min(1),
  topic: z.string().min(1),
  difficulty: z.enum(['Easy', 'Medium', 'Hard']),
  format: z.enum([
    'Standard MCQ',
    'Assertion-Reason',
    'Statement I & II',
    'Match the Following',
    'Diagram-Based',
  ]),
  year: z.number().int().optional(),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
});

const FigureSchema = z.object({
  figNumber: z.string().min(1),
  title: z.string().min(1),
  labels: z.array(z.string()).min(1),
  explanation: z.string().min(1),
  imagePath: z.string().optional(),
});

const ChapterSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
  unitNumber: z.number().int().positive(),
  classLevel: z.enum(['11', '12']),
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
  weightageHint: z.string(),
  estimatedHours: z.number(),
  hasFullContent: z.boolean(),
  summary: z.string(),
  notes: z.array(
    z.object({
      id: z.string().min(1),
      title: z.string().min(1),
      content: z.string().min(1),
      ncertHighlights: z.array(
        z.object({
          title: z.string().min(1),
          text: z.string().min(1),
          pageRef: z.string().optional(),
        })
      ),
    })
  ),
  quickRef: z
    .object({
      figures: z.array(FigureSchema).optional(),
    })
    .passthrough(),
  biologyExtras: z
    .object({
      activeRecallFlashcards: z
        .array(z.object({ front: z.string().min(1), back: z.string().min(1) }))
        .optional(),
      diagramLabelingDrills: z
        .array(
          z.object({
            figNumber: z.string().min(1),
            prompt: z.string().min(1),
            answers: z.array(z.string().min(1)).min(1),
          })
        )
        .optional(),
    })
    .optional(),
  pyqs: z.array(QuestionSchema),
  quizPool: z.array(QuestionSchema),
  practicePool: z.array(QuestionSchema),
});

const errors: string[] = [];

function validateChapter(chRaw: unknown, sourceLabel: string) {
  const parsed = ChapterSchema.safeParse(chRaw);
  if (!parsed.success) {
    errors.push(`[${sourceLabel}] Schema error: ${parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
    return;
  }

  const ch = parsed.data;
  const seenIds = new Set<string>();
  for (const q of [...ch.pyqs, ...ch.quizPool, ...ch.practicePool]) {
    if (seenIds.has(q.id)) {
      errors.push(`[${sourceLabel}] Duplicate question ID within chapter: ${q.id}`);
    }
    seenIds.add(q.id);
  }

  for (const fig of ch.quickRef.figures ?? []) {
    if (fig.imagePath) {
      const diskPath = path.join(process.cwd(), 'public', fig.imagePath.replace(/^\/+/, ''));
      if (!fs.existsSync(diskPath)) {
        errors.push(`[${sourceLabel}] Missing figure image on disk: ${diskPath} (${fig.figNumber})`);
      }
    }
  }
}

// 1. Validate modular biology chapters
const bioDir = path.join(process.cwd(), 'data', 'biology');
const manifestPath = path.join(bioDir, 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));

for (const entry of manifest.chapters) {
  const filePath = path.join(bioDir, entry.file);
  if (!fs.existsSync(filePath)) {
    errors.push(`[biology/manifest.json] Missing chapter file: ${entry.file}`);
    continue;
  }
  const chData = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  validateChapter(chData, `biology/${entry.file}`);
}

// 2. Validate physics.json & chemistry.json
for (const subFile of ['physics.json', 'chemistry.json']) {
  const fullPath = path.join(process.cwd(), 'data', subFile);
  const subData = JSON.parse(fs.readFileSync(fullPath, 'utf-8'));
  for (const ch of subData.chapters) {
    validateChapter(ch, `${subFile}:${ch.id}`);
  }
}

if (errors.length > 0) {
  console.error('❌ Data validation failed with', errors.length, 'error(s):');
  for (const err of errors) console.error(' -', err);
  process.exit(1);
} else {
  console.log(`✅ All chapters validated successfully! (${manifest.chapters.length} biology files + physics.json + chemistry.json)`);
}
