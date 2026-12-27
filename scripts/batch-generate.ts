import fs from 'node:fs';
import path from 'node:path';
import { config } from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  Difficulty,
  NcertHighlight,
  NoteSection,
  QuestionFormat,
  SubjectId,
  SubPartId,
} from '../types/neet';

config({ path: '.env.local' });

// ---------------------------------------------------------------------------
// 1. CLI Argument Parsing & Env Setup
// ---------------------------------------------------------------------------
interface CliOptions {
  files: string[];
  dirs: string[];
  allChem11: boolean;
  allSubjects: boolean;
  resume: boolean;
  autoPublish: boolean;
  dryRun: boolean;
  overwrite: boolean;
}

function parseArgs(argv: string[]): CliOptions {
  const opts: CliOptions = {
    files: [],
    dirs: [],
    allChem11: false,
    allSubjects: false,
    resume: false,
    autoPublish: false,
    dryRun: false,
    overwrite: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--file' && argv[i + 1]) {
      opts.files.push(argv[++i]);
    } else if (arg === '--dir' && argv[i + 1]) {
      opts.dirs.push(argv[++i]);
    } else if (arg === '--all-chem11') {
      opts.allChem11 = true;
    } else if (arg === '--all-subjects') {
      opts.allSubjects = true;
    } else if (arg === '--resume') {
      opts.resume = true;
    } else if (arg === '--auto-publish') {
      opts.autoPublish = true;
    } else if (arg === '--dry-run') {
      opts.dryRun = true;
    } else if (arg === '--overwrite') {
      opts.overwrite = true;
    }
  }
  return opts;
}

const ALL_SUBJECT_DIRS = [
  'pdf/kebo1dd',
  'pdf/lebo1dd',
  'pdf/kech1dd',
  'pdf/kech2dd',
  'pdf/lech1dd',
  'pdf/lech2dd',
  'pdf/keph1dd',
  'pdf/keph2dd',
  'pdf/leph1dd',
  'pdf/leph2dd',
];

interface QueueState {
  completed: string[];
  failed: Record<string, string>;
  updatedAt: string;
}

function loadQueueState(queuePath: string): QueueState {
  if (!fs.existsSync(queuePath)) {
    return { completed: [], failed: {}, updatedAt: new Date().toISOString() };
  }
  try {
    return JSON.parse(fs.readFileSync(queuePath, 'utf8')) as QueueState;
  } catch {
    return { completed: [], failed: {}, updatedAt: new Date().toISOString() };
  }
}

function saveQueueState(queuePath: string, state: QueueState) {
  fs.mkdirSync(path.dirname(queuePath), { recursive: true });
  state.updatedAt = new Date().toISOString();
  fs.writeFileSync(queuePath, JSON.stringify(state, null, 2), 'utf8');
}

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const DIAGRAM_BUCKET = 'ncert-diagrams';

// ---------------------------------------------------------------------------
// 2. NCERT Filename -> Canonical public.chapters Mapping
// ---------------------------------------------------------------------------
interface ChapterMapping {
  id: string;
  slug: string;
  subject: SubjectId;
  subPart: SubPartId;
  classLevel: '11' | '12';
  unitNumber: number;
  title: string;
}

const KNOWN_PDF_CHAPTER_MAP: Record<string, ChapterMapping> = {
  // Class 11 Chemistry Part 1 (pdf/kech1dd)
  kech101: {
    id: 'chem-basic-concepts',
    slug: 'basic-concepts-of-chemistry',
    subject: 'chemistry',
    subPart: 'physical',
    classLevel: '11',
    unitNumber: 1,
    title: 'Basic Concepts of Chemistry',
  },
  kech102: {
    id: 'chem-atomic-structure',
    slug: 'atomic-structure',
    subject: 'chemistry',
    subPart: 'physical',
    classLevel: '11',
    unitNumber: 2,
    title: 'Atomic Structure',
  },
  kech103: {
    id: 'chem-periodicity',
    slug: 'periodicity',
    subject: 'chemistry',
    subPart: 'inorganic',
    classLevel: '11',
    unitNumber: 9,
    title: 'Classification of Elements & Periodicity',
  },
  kech104: {
    id: 'chem-chemical-bonding',
    slug: 'chemical-bonding',
    subject: 'chemistry',
    subPart: 'physical',
    classLevel: '11',
    unitNumber: 3,
    title: 'Chemical Bonding & Molecular Structure',
  },
  kech105: {
    id: 'chem-thermodynamics',
    slug: 'thermodynamics',
    subject: 'chemistry',
    subPart: 'physical',
    classLevel: '11',
    unitNumber: 4,
    title: 'Chemical Thermodynamics',
  },
  kech106: {
    id: 'chem-equilibrium',
    slug: 'equilibrium',
    subject: 'chemistry',
    subPart: 'physical',
    classLevel: '11',
    unitNumber: 6,
    title: 'Equilibrium',
  },
  // Class 11 Chemistry Part 2 (pdf/kech2dd)
  kech201: {
    id: 'chem-redox-electrochemistry',
    slug: 'redox-and-electrochemistry',
    subject: 'chemistry',
    subPart: 'physical',
    classLevel: '11',
    unitNumber: 7,
    title: 'Redox & Electrochemistry',
  },
  kech202: {
    id: 'chem-goc',
    slug: 'goc',
    subject: 'chemistry',
    subPart: 'organic',
    classLevel: '11',
    unitNumber: 14,
    title: 'GOC (Basic Principles & Techniques)',
  },
  kech203: {
    id: 'chem-hydrocarbons',
    slug: 'hydrocarbons',
    subject: 'chemistry',
    subPart: 'organic',
    classLevel: '11',
    unitNumber: 15,
    title: 'Hydrocarbons',
  },
};

const CHAPTER_PDF_REGEX = /[a-z]+\d(0[1-9]|1[0-9]|2[0-9])\.pdf$/i;

function scanPdfFolder(dirPath: string): string[] {
  const absDir = path.resolve(dirPath);
  if (!fs.existsSync(absDir)) {
    console.warn(`⚠️ Directory not found: ${absDir}`);
    return [];
  }
  return fs
    .readdirSync(absDir)
    .filter((f) => CHAPTER_PDF_REGEX.test(f))
    .sort()
    .map((f) => path.join(absDir, f));
}

// ---------------------------------------------------------------------------
// 3. Gemini Helpers (Retry, JSON Parse, NoteSection Splitting)
// ---------------------------------------------------------------------------
async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withRetry<T>(label: string, fn: () => Promise<T>, maxAttempts = 5): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const delayMs = 2500 * Math.pow(2, attempt - 1);
      console.warn(`⚠️ [${label}] Attempt ${attempt}/${maxAttempts} failed. Retrying in ${delayMs}ms...`);
      if (attempt < maxAttempts) await sleep(delayMs);
    }
  }
  throw lastErr;
}

function extractJson<T>(rawText: string): T {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;

  const tryParse = (s: string): T => {
    try {
      return JSON.parse(s) as T;
    } catch {
      // Fix unescaped LaTeX backslashes (e.g. \ce, \times, \frac) inside JSON strings
      const repaired = s.replace(/\\(?!["\\/bfnrtu])/g, '\\\\');
      return JSON.parse(repaired) as T;
    }
  };

  try {
    return tryParse(candidate);
  } catch {
    const firstBrace = candidate.indexOf('{');
    const lastBrace = candidate.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return tryParse(candidate.slice(firstBrace, lastBrace + 1));
    }
    throw new Error(`Failed to parse JSON from model response:\n${candidate.slice(0, 400)}`);
  }
}

interface Pass1DiagramSpec {
  id: string;
  figureNumber: string;
  caption: string;
  pageHint: number;
  diagramType: 'graph' | 'structure' | 'apparatus' | 'orbital' | 'cycle' | 'photo';
  detailedVisualSpec: string;
}

interface Pass1Result {
  chapterTitle: string;
  chapterNumber: string;
  sectionHeadings: string[];
  notesMarkdown: string;
  diagrams: Pass1DiagramSpec[];
}

interface RawPass3Question {
  question_text: string;
  options: string[];
  correct_index: number;
  difficulty: string;
  format?: string;
  source_type?: string;
  topic?: string;
  ncert_ref?: string;
  explanation: string;
}

interface Pass3Result {
  questions: RawPass3Question[];
}

function convertMarkdownToNoteSections(markdown: string): NoteSection[] {
  const lines = markdown.split('\n');
  const sections: NoteSection[] = [];
  let currentTitle = 'Chapter Overview';
  let currentLines: string[] = [];

  const flush = () => {
    const body = currentLines.join('\n').trim();
    if (!body && sections.length === 0) return;

    const highlights: NcertHighlight[] = [];
    const cleanedLines: string[] = [];
    for (const line of body.split('\n')) {
      const trapMatch = line.match(/^>\s*\*\*NCERT Trap:\*\*\s*(.+)$/i);
      if (trapMatch) {
        highlights.push({
          title: 'NCERT Trap & Exception',
          text: trapMatch[1].trim(),
        });
      } else {
        cleanedLines.push(line);
      }
    }

    const idx = sections.length + 1;
    sections.push({
      id: `sec-${idx}`,
      title: currentTitle,
      content: cleanedLines.join('\n').trim(),
      ncertHighlights: highlights,
    });
  };

  for (const line of lines) {
    const h2 = line.match(/^##\s+(.+)$/);
    if (h2) {
      flush();
      currentTitle = h2[1].trim();
      currentLines = [];
    } else {
      currentLines.push(line);
    }
  }
  flush();

  return sections.length > 0
    ? sections
    : [
        {
          id: 'sec-1',
          title: 'Complete NCERT Notes',
          content: markdown.trim(),
          ncertHighlights: [],
        },
      ];
}

function normalizeDifficulty(d: string): Difficulty {
  const lower = (d || '').toLowerCase();
  if (lower === 'easy') return 'Easy';
  if (lower === 'hard') return 'Hard';
  return 'Medium';
}

function normalizeFormat(f?: string): QuestionFormat {
  const lower = (f || '').toLowerCase();
  if (lower.includes('assertion')) return 'Assertion-Reason';
  if (lower.includes('statement')) return 'Statement I & II';
  if (lower.includes('match')) return 'Match the Following';
  if (lower.includes('diagram')) return 'Diagram-Based';
  return 'Standard MCQ';
}

function normalizeSourceType(
  s?: string
): 'quiz' | 'practice_l1' | 'practice_l2' | 'practice_l3' {
  const lower = (s || '').toLowerCase();
  if (lower === 'practice_l1') return 'practice_l1';
  if (lower === 'practice_l2') return 'practice_l2';
  if (lower === 'practice_l3') return 'practice_l3';
  return 'quiz';
}

// ---------------------------------------------------------------------------
// 4. Storage Helpers
// ---------------------------------------------------------------------------
async function ensureDiagramBucket(supabase: SupabaseClient) {
  const { data: buckets } = await supabase.storage.listBuckets();
  const exists = (buckets ?? []).some((b) => b.name === DIAGRAM_BUCKET);
  if (!exists) {
    const { error } = await supabase.storage.createBucket(DIAGRAM_BUCKET, {
      public: true,
    });
    if (error) {
      console.warn(`⚠️ Could not auto-create bucket ${DIAGRAM_BUCKET}: ${error.message}`);
    } else {
      console.log(`🪣 Created Supabase Storage bucket: ${DIAGRAM_BUCKET}`);
    }
  }
}

// ---------------------------------------------------------------------------
// 5. Three-Pass Processing Per PDF
// ---------------------------------------------------------------------------
interface SummaryRow {
  chapter: string;
  sections: string;
  diagrams: string;
  questions: number;
  status: string;
}

async function processPdf(
  pdfPath: string,
  ai: GoogleGenAI,
  supabase: SupabaseClient | null,
  opts: CliOptions
): Promise<SummaryRow> {
  const fileStem = path.basename(pdfPath, path.extname(pdfPath)).toLowerCase();
  const mapping = KNOWN_PDF_CHAPTER_MAP[fileStem];

  if (!mapping) {
    console.warn(`⚠️ No mapping found for ${fileStem}. Skipping to prevent duplicate chapters.`);
    return {
      chapter: fileStem,
      sections: '0/0',
      diagrams: '0 / 0',
      questions: 0,
      status: 'Skipped (unmapped)',
    };
  }

  // Check if already seeded when not --overwrite
  if (!opts.overwrite && supabase) {
    const { data: existingCh } = await supabase
      .from('chapters')
      .select('id, has_full_content, notes_json')
      .eq('id', mapping.id)
      .maybeSingle();

    const hasNotes =
      existingCh?.has_full_content &&
      Array.isArray(existingCh.notes_json) &&
      existingCh.notes_json.length > 0;

    if (hasNotes) {
      console.log(`⏭️  Skipping ${mapping.title} (${mapping.id}) — already populated (use --overwrite to replace).`);
      return {
        chapter: mapping.title,
        sections: 'existing',
        diagrams: 'existing',
        questions: 0,
        status: 'Skipped (exists)',
      };
    }
  }

  console.log(`\n📄 Processing: ${path.basename(pdfPath)} -> ${mapping.title} (${mapping.slug})`);

  // Upload PDF once to Gemini Files API
  const uploaded = await withRetry(`upload:${fileStem}`, async () => {
    return ai.files.upload({
      file: pdfPath,
      config: { mimeType: 'application/pdf', displayName: `${fileStem}.pdf` },
    });
  });

  if (!uploaded.uri || !uploaded.name) {
    throw new Error(`Gemini file upload returned no URI for ${pdfPath}`);
  }

  try {
    // Wait until file is ACTIVE if still processing
    let fileState = uploaded.state;
    let polls = 0;
    while (fileState === 'PROCESSING' && polls < 15) {
      await sleep(2000);
      const check = await ai.files.get({ name: uploaded.name });
      fileState = check.state;
      polls++;
    }

    const pdfPart = {
      fileData: {
        fileUri: uploaded.uri,
        mimeType: uploaded.mimeType || 'application/pdf',
      },
    };

    // ---------------- PASS 1: Exhaustive Line-by-Line NCERT Notes ----------------
    console.log(`   🧠 Pass 1: Extracting exhaustive NCERT notes & diagram specs...`);
    const pass1Prompt = `You are a Senior NEET (UG) Chemistry Academic Director.
Read the attached NCERT Chemistry PDF from page 1 to the final Summary page with ZERO SUMMARIZATION.

Extract EVERY SINGLE section and sub-section (1.1, 1.2, 1.2.1, etc.) in exact NCERT order.
Requirements:
1. Include EVERY bold term, definition, law, scientist name + year, and numerical value/constant.
2. Include EVERY balanced chemical equation (using KaTeX mhchem: $\\ce{...}$), named reaction, mechanism step, periodic/organic trend, and NCERT Exception/Trap formatted on its own line as:
> **NCERT Trap:** <trap details>
3. Reproduce EVERY NCERT Table completely as a clean GFM Markdown table.
4. Include EVERY Solved Problem / Example (e.g., Problem 1.1, Problem 1.2) with full step-by-step KaTeX math ($...$ inline, $$...$$ display).
5. Include EVERY Boxed Note and the complete end-of-chapter Summary.
6. Use "## <Section Number & Title>" headings for each main numbered section so notes split cleanly.
7. Wherever a figure appears in the NCERT PDF, insert an exact semantic placeholder on its own line: {{DIAGRAM:fig-X-Y}} (e.g. {{DIAGRAM:fig-1-1}}).

Return ONLY valid JSON matching this schema:
{
  "chapterTitle": "Exact NCERT Chapter Title",
  "chapterNumber": "e.g. 1",
  "sectionHeadings": ["1.1 ...", "1.2 ..."],
  "notesMarkdown": "Full exhaustive GFM Markdown with KaTeX/mhchem and {{DIAGRAM:...}} placeholders",
  "diagrams": [
    {
      "id": "fig-1-1",
      "figureNumber": "Figure 1.1",
      "caption": "Exact NCERT caption",
      "pageHint": 4,
      "diagramType": "graph | structure | apparatus | orbital | cycle | photo",
      "detailedVisualSpec": "Detailed description of axes, labels, arrows, apparatus, or molecular geometry needed to draw a clean watermark-free diagram."
    }
  ]
}`;

    const pass1 = await withRetry(`pass1:${fileStem}`, async () => {
      const resp = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: [pdfPart, { text: pass1Prompt }],
        config: { responseMimeType: 'application/json' },
      });
      return extractJson<Pass1Result>(resp.text || '');
    });
    let notesMarkdown = pass1.notesMarkdown || '';

    // ---------------- PASS 2: Watermark-Free SVG Diagram Generation ----------------
    console.log(`   🎨 Pass 2: Generating ${pass1.diagrams?.length ?? 0} watermark-free diagrams...`);
    const diagramDir = path.join(process.cwd(), 'generated-chapters', 'diagrams', mapping.slug);
    fs.mkdirSync(diagramDir, { recursive: true });

    const todoPath = path.join(process.cwd(), 'generated-chapters', 'manual-diagrams-todo.json');
    const existingTodos: Array<Record<string, unknown>> = fs.existsSync(todoPath)
      ? JSON.parse(fs.readFileSync(todoPath, 'utf8'))
      : [];

    let svgCount = 0;
    let manualCount = 0;

    if (!opts.dryRun && supabase) {
      await ensureDiagramBucket(supabase);
    }

    for (const diag of pass1.diagrams ?? []) {
      const placeholder = `{{DIAGRAM:${diag.id}}}`;

      if (diag.diagramType === 'photo') {
        manualCount++;
        existingTodos.push({
          chapterSlug: mapping.slug,
          id: diag.id,
          figureNumber: diag.figureNumber,
          caption: diag.caption,
          suggestedSearch: `Wikimedia Commons OpenStax CC-BY ${diag.caption}`,
        });
        notesMarkdown = notesMarkdown.replaceAll(
          placeholder,
          `*[Diagram Reference: ${diag.figureNumber} — ${diag.caption}]*`
        );
        continue;
      }

      const svgPrompt = `Create a clean, publication-grade, watermark-free standalone SVG diagram for NEET Chemistry.
Figure: ${diag.figureNumber} — ${diag.caption}
Visual Specification: ${diag.detailedVisualSpec}

STRICT RULES:
- Root element MUST be <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="800" height="500">
- Include a clean white card background: <rect width="800" height="500" fill="#ffffff" rx="12" />
- Use crisp dark slate strokes (#0f172a), indigo/emerald/amber accents, and readable sans-serif text (font-family="system-ui, -apple-system, sans-serif").
- Match exact NCERT terminology and labels.
- NO external fonts, NO <image> tags, NO watermarks.
- Return ONLY the raw <svg>...</svg> XML with no markdown fences.`;

      try {
        const svgResp = await withRetry(`svg:${fileStem}:${diag.id}`, () =>
          ai.models.generateContent({
            model: GEMINI_MODEL,
            contents: [{ text: svgPrompt }],
          })
        );

        let svgText = (svgResp.text || '').trim();
        const svgMatch = svgText.match(/<svg[\s\S]*<\/svg>/i);
        if (!svgMatch) {
          throw new Error('Response did not contain valid <svg>...</svg>');
        }
        svgText = svgMatch[0];

        const localSvgPath = path.join(diagramDir, `${diag.id}.svg`);
        fs.writeFileSync(localSvgPath, svgText, 'utf8');

        let finalUrl = localSvgPath;
        if (!opts.dryRun && supabase) {
          const storagePath = `${mapping.slug}/${diag.id}.svg`;
          const { error: upErr } = await supabase.storage
            .from(DIAGRAM_BUCKET)
            .upload(storagePath, Buffer.from(svgText, 'utf8'), {
              contentType: 'image/svg+xml',
              upsert: true,
              cacheControl: '31536000',
            });
          if (upErr) {
            console.warn(`⚠️ Storage upload failed for ${storagePath}: ${upErr.message}`);
          } else {
            const { data: pub } = supabase.storage.from(DIAGRAM_BUCKET).getPublicUrl(storagePath);
            finalUrl = pub.publicUrl;
          }
        }

        notesMarkdown = notesMarkdown.replaceAll(
          placeholder,
          `![${diag.figureNumber}: ${diag.caption}](${finalUrl})`
        );
        svgCount++;
      } catch (err) {
        console.warn(`⚠️ SVG generation failed for ${diag.id}:`, err);
        manualCount++;
        notesMarkdown = notesMarkdown.replaceAll(
          placeholder,
          `*[Diagram Reference: ${diag.figureNumber} — ${diag.caption}]*`
        );
      }
    }

    if (manualCount > 0) {
      fs.writeFileSync(todoPath, JSON.stringify(existingTodos, null, 2), 'utf8');
    }

    // ---------------- PASS 3: Exhaustive 55-65 NEET MCQs ----------------
    console.log(`   📝 Pass 3: Generating 55–65 NEET Chemistry MCQs...`);
    const pass3Prompt = `Using the attached NCERT Chemistry PDF, generate 60 high-yield NEET (UG) MCQs covering EVERY numbered sub-section, table, exception, and solved problem.

Required Mix:
- ~40% Direct NCERT-line & Exception questions (source_type: "practice_l1" or "quiz")
- ~20% Numericals based on NCERT solved examples & exercises using KaTeX (source_type: "practice_l2" or "quiz")
- ~20% Statement I / Statement II & Assertion-Reason (latest NTA NEET pattern, format: "Statement I & II" or "Assertion-Reason", source_type: "practice_l3" or "quiz")
- ~20% Match-the-Following & Diagram/Trend-based (format: "Match the Following" or "Diagram-Based", source_type: "quiz" or "practice_l2")

Return ONLY valid JSON:
{
  "questions": [
    {
      "question_text": "Question stem with KaTeX $...$ / $\\ce{...}$ where needed",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correct_index": 0,
      "difficulty": "Easy | Medium | Hard",
      "format": "Standard MCQ | Assertion-Reason | Statement I & II | Match the Following | Diagram-Based",
      "source_type": "quiz | practice_l1 | practice_l2 | practice_l3",
      "topic": "Exact NCERT sub-topic",
      "ncert_ref": "NCERT Class 11 Chemistry, Sec X.Y",
      "explanation": "Step-by-step explanation citing exact NCERT section/table"
    }
  ]
}`;

    const pass3 = await withRetry(`pass3:${fileStem}`, async () => {
      const resp = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: [pdfPart, { text: pass3Prompt }],
        config: { responseMimeType: 'application/json' },
      });
      return extractJson<Pass3Result>(resp.text || '');
    });
    const validQuestions = (pass3.questions ?? []).filter(
      (q) =>
        typeof q.question_text === 'string' &&
        q.question_text.trim().length > 5 &&
        Array.isArray(q.options) &&
        q.options.length === 4 &&
        Number.isInteger(q.correct_index) &&
        q.correct_index >= 0 &&
        q.correct_index <= 3 &&
        typeof q.explanation === 'string' &&
        q.explanation.trim().length > 0
    );

    // ---------------- Coverage Audit ----------------
    const totalHeadings = pass1.sectionHeadings?.length ?? 0;
    const matchedHeadings = (pass1.sectionHeadings ?? []).filter((h) => {
      const token = h.split(/\s+/).slice(0, 2).join(' ').toLowerCase();
      return notesMarkdown.toLowerCase().includes(token);
    }).length;

    const unresolvedPlaceholders = notesMarkdown.match(/\{\{DIAGRAM:[^}]+\}\}/g);
    if (unresolvedPlaceholders && unresolvedPlaceholders.length > 0) {
      console.warn(`⚠️ Unresolved diagram placeholders in ${mapping.slug}:`, unresolvedPlaceholders);
      notesMarkdown = notesMarkdown.replace(/\{\{DIAGRAM:[^}]+\}\}/g, '');
    }

    const noteSections = convertMarkdownToNoteSections(notesMarkdown);

    // ---------------- Local Backup First ----------------
    const backupDir = path.join(process.cwd(), 'generated-chapters');
    fs.mkdirSync(backupDir, { recursive: true });
    const backupPath = path.join(backupDir, `${mapping.slug}.json`);
    const backupPayload = {
      mapping,
      pass1Meta: {
        chapterTitle: pass1.chapterTitle,
        chapterNumber: pass1.chapterNumber,
        sectionHeadings: pass1.sectionHeadings,
      },
      notesMarkdown,
      noteSections,
      diagrams: pass1.diagrams,
      questions: validQuestions,
      generatedAt: new Date().toISOString(),
    };
    fs.writeFileSync(backupPath, JSON.stringify(backupPayload, null, 2), 'utf8');
    console.log(`   💾 Saved local backup: ${backupPath}`);

    const shouldAutoPublish =
      opts.autoPublish &&
      (totalHeadings === 0 || matchedHeadings > 0) &&
      validQuestions.length >= 20;

    // ---------------- Supabase Draft/Auto-Publish Upsert ----------------
    if (!opts.dryRun && supabase) {
      const { error: chErr } = await supabase.from('chapters').upsert(
        {
          id: mapping.id,
          slug: mapping.slug,
          subject: mapping.subject,
          sub_part: mapping.subPart,
          class_level: mapping.classLevel,
          unit_number: mapping.unitNumber,
          title: mapping.title,
          summary: `NCERT Class ${mapping.classLevel} ${mapping.title} — exhaustive line-by-line notes and ${validQuestions.length} practice MCQs.`,
          has_full_content: true,
          is_published: shouldAutoPublish,
          notes_json: noteSections,
          quick_ref_json: {
            diagrams: pass1.diagrams ?? [],
            oneLiners: [],
          },
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );

      if (chErr) {
        throw new Error(`Supabase chapter upsert failed: ${chErr.message}`);
      }

      if (opts.overwrite) {
        await supabase.from('questions').delete().eq('chapter_id', mapping.id);
      }

      const questionRows = validQuestions.map((q, idx) => {
        const src = normalizeSourceType(q.source_type);
        return {
          external_id: `${mapping.id}-${src}-gen-${idx + 1}`,
          chapter_id: mapping.id,
          subject: mapping.subject,
          sub_part: mapping.subPart,
          source_type: src,
          year: null,
          topic: q.topic || mapping.title,
          difficulty: normalizeDifficulty(q.difficulty),
          format: normalizeFormat(q.format),
          question: q.question_text,
          options: q.options,
          correct_index: q.correct_index,
          explanation: q.explanation,
          ncert_ref: q.ncert_ref || `NCERT Class ${mapping.classLevel} Chemistry`,
        };
      });

      const chunkSize = 100;
      for (let i = 0; i < questionRows.length; i += chunkSize) {
        const chunk = questionRows.slice(i, i + chunkSize);
        const { error: qErr } = await supabase
          .from('questions')
          .upsert(chunk, { onConflict: 'external_id' });
        if (qErr) {
          throw new Error(`Supabase question upsert failed: ${qErr.message}`);
        }
      }
      console.log(`   ☁️  Upserted draft chapter + ${questionRows.length} questions to Supabase.`);
    }

    return {
      chapter: mapping.title,
      sections: `${matchedHeadings}/${totalHeadings}`,
      diagrams: `${svgCount} SVG / ${manualCount} TODO`,
      questions: validQuestions.length,
      status: opts.dryRun ? 'Dry-Run OK' : shouldAutoPublish ? 'Published' : 'Draft Saved',
    };
  } finally {
    // Clean up remote Gemini file quota
    await ai.files.delete({ name: uploaded.name }).catch(() => {});
  }
}

// ---------------------------------------------------------------------------
// 6. Main Runner
// ---------------------------------------------------------------------------
async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const targetFiles: string[] = [...opts.files.map((f) => path.resolve(f))];

  if (opts.allChem11) {
    opts.dirs.push('pdf/kech1dd', 'pdf/kech2dd');
  }
  if (opts.allSubjects) {
    for (const d of ALL_SUBJECT_DIRS) {
      if (fs.existsSync(path.resolve(d))) {
        opts.dirs.push(d);
      }
    }
  }
  for (const d of opts.dirs) {
    targetFiles.push(...scanPdfFolder(d));
  }

  const uniqueFiles = Array.from(new Set(targetFiles));
  if (uniqueFiles.length === 0) {
    console.error(
      '❌ No chapter PDFs specified. Use --file <path>, --dir <path>, --all-chem11, or --all-subjects.'
    );
    process.exit(1);
  }

  if (!GEMINI_API_KEY) {
    console.error('❌ Missing GEMINI_API_KEY in .env.local.');
    process.exit(1);
  }

  let supabase: SupabaseClient | null = null;
  if (!opts.dryRun) {
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      console.error('❌ Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local.');
      process.exit(1);
    }
    supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }

  const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
  console.log(`🚀 Starting NCERT Pipeline (${opts.dryRun ? 'DRY RUN' : 'LIVE'}) with model ${GEMINI_MODEL}`);
  console.log(`📚 Queued ${uniqueFiles.length} PDF(s)...`);

  const queuePath = path.join(process.cwd(), 'generated-chapters', 'queue-state.json');
  const queueState = loadQueueState(queuePath);

  const summary: SummaryRow[] = [];
  for (let i = 0; i < uniqueFiles.length; i++) {
    const absFile = uniqueFiles[i];
    const relKey = path.relative(process.cwd(), absFile);

    if (opts.resume && !opts.overwrite && queueState.completed.includes(relKey)) {
      console.log(`⏭️  [resume] Skipping already completed: ${relKey}`);
      summary.push({
        chapter: path.basename(absFile),
        sections: 'resumed',
        diagrams: 'resumed',
        questions: 0,
        status: 'Skipped (resumed)',
      });
      continue;
    }

    try {
      const row = await processPdf(absFile, ai, supabase, opts);
      summary.push(row);
      if (row.status !== 'Failed') {
        if (!queueState.completed.includes(relKey)) {
          queueState.completed.push(relKey);
        }
        delete queueState.failed[relKey];
        saveQueueState(queuePath, queueState);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`❌ Failed processing ${absFile}:`, msg);
      queueState.failed[relKey] = msg;
      saveQueueState(queuePath, queueState);
      summary.push({
        chapter: path.basename(absFile),
        sections: '0/0',
        diagrams: '0 / 0',
        questions: 0,
        status: 'Failed',
      });
    }
    if (i < uniqueFiles.length - 1) {
      await sleep(4000);
    }
  }

  console.log('\n================ PIPELINE SUMMARY ================');
  console.table(summary);
}

main().catch((err) => {
  console.error('❌ Fatal error:', err);
  process.exit(1);
});
