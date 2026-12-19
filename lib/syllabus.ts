import biologyManifestRaw from '@/data/biology/manifest.json';
import chemistryManifestRaw from '@/data/chemistry/manifest.json';
import physicsManifestRaw from '@/data/physics/manifest.json';

import type {
  Chapter,
  ClassLevel,
  NEETQuestion,
  SubjectData,
  SubjectId,
  SubPartId,
  SubPartMeta,
} from '@/types/neet';

export interface ChapterCounts {
  notes: number;
  pyqs: number;
  quizPool: number;
  practicePool: number;
  figures: number;
}

export interface ChapterSummary {
  id: string;
  slug: string;
  title: string;
  unitNumber: number;
  classLevel: ClassLevel;
  subject: SubjectId;
  subPart: SubPartId;
  weightageHint: string;
  estimatedHours: number;
  hasFullContent: boolean;
  summary: string;
  file?: string;
  counts: ChapterCounts;
}

export interface SubjectManifest {
  subject: SubjectId;
  title: string;
  weightage: string;
  totalQuestions: number;
  totalMarks: number;
  parts: SubPartMeta[];
  chapters: ChapterSummary[];
}

export const biologyManifest = biologyManifestRaw as unknown as SubjectManifest;
export const chemistryManifest = chemistryManifestRaw as unknown as SubjectManifest;
export const physicsManifest = physicsManifestRaw as unknown as SubjectManifest;

export const SUBJECTS_MAP: Record<SubjectId, SubjectManifest> = {
  biology: biologyManifest,
  chemistry: chemistryManifest,
  physics: physicsManifest,
};

export function getAllSubjects(): SubjectManifest[] {
  return [biologyManifest, chemistryManifest, physicsManifest];
}

export function getSubjectData(subject: SubjectId): SubjectManifest {
  return SUBJECTS_MAP[subject];
}

export function getAllChapters(): ChapterSummary[] {
  return [
    ...biologyManifest.chapters,
    ...chemistryManifest.chapters,
    ...physicsManifest.chapters,
  ];
}

export function getChapterById(id: string): ChapterSummary | undefined {
  return getAllChapters().find((c) => c.id === id);
}

/**
 * Dynamically loads a single chapter's full JSON on demand so the main bundle
 * stays lightweight even as all 66+ chapters are populated.
 */
export async function loadChapterBySlug(
  subject: SubjectId,
  slug: string
): Promise<Chapter | undefined> {
  if (subject === 'biology') {
    const entry = biologyManifest.chapters.find((c) => c.slug === slug);
    if (!entry?.file) return undefined;
    const mod = await import(`@/data/biology/${entry.file}`);
    return (mod.default ?? mod) as unknown as Chapter;
  }

  if (subject === 'chemistry') {
    const mod = await import('@/data/chemistry.json');
    const data = (mod.default ?? mod) as unknown as SubjectData;
    return data.chapters.find((c) => c.slug === slug);
  }

  const mod = await import('@/data/physics.json');
  const data = (mod.default ?? mod) as unknown as SubjectData;
  return data.chapters.find((c) => c.slug === slug);
}

function collectQuestionsForSubParts(
  chapters: Chapter[],
  subParts: SubPartId[],
  targetCount: number,
  sectionLabel: string
): NEETQuestion[] {
  const matched = chapters.filter((c) => subParts.includes(c.subPart));
  const pool: NEETQuestion[] = [];

  for (const ch of matched) {
    const seen = new Set<string>();
    const combined = [...ch.quizPool, ...ch.pyqs, ...ch.practicePool];
    for (const q of combined) {
      if (seen.has(q.id)) continue;
      seen.add(q.id);
      pool.push({
        ...q,
        subject: ch.subject,
        subPart: ch.subPart,
        chapterId: ch.id,
        chapterTitle: ch.title,
      });
    }
  }

  if (pool.length === 0) return [];

  const result: NEETQuestion[] = [];
  for (let i = 0; i < targetCount; i++) {
    const base = pool[i % pool.length];
    const cycle = Math.floor(i / pool.length);
    result.push({
      ...base,
      id: cycle === 0 ? `${base.id}-mock-${i}` : `${base.id}-mock-${i}-v${cycle}`,
      topic: cycle === 0 ? base.topic : `${base.topic} (${sectionLabel} Set ${cycle + 1})`,
    });
  }
  return result;
}

/**
 * Dynamically loads full question pools only when launching a 180Q Mock or 15Q Sprint.
 */
export async function loadFullMockQuestions(): Promise<NEETQuestion[]> {
  const [physMod, chemMod, ...bioMods] = await Promise.all([
    import('@/data/physics.json'),
    import('@/data/chemistry.json'),
    ...biologyManifest.chapters
      .filter((c) => c.hasFullContent && c.file)
      .map((c) => import(`@/data/biology/${c.file}`)),
  ]);

  const physChapters = ((physMod.default ?? physMod) as unknown as SubjectData).chapters;
  const chemChapters = ((chemMod.default ?? chemMod) as unknown as SubjectData).chapters;
  const bioChapters = bioMods.map((m) => (m.default ?? m) as unknown as Chapter);

  const physics = collectQuestionsForSubParts(physChapters, ['physics-11', 'physics-12'], 45, 'Physics');
  const chemistry = collectQuestionsForSubParts(chemChapters, ['physical', 'inorganic', 'organic'], 45, 'Chemistry');
  const botany = collectQuestionsForSubParts(bioChapters, ['botany'], 45, 'Botany');
  const zoology = collectQuestionsForSubParts(bioChapters, ['zoology'], 45, 'Zoology');

  return [...physics, ...chemistry, ...botany, ...zoology];
}

export const PYQ_PAPER_YEARS = [2024, 2023, 2022, 2021, 2020, 2019] as const;

/**
 * Dynamically collects all curated PYQs for a specific NEET year across Biology, Chemistry & Physics.
 */
export async function loadYearPyqQuestions(year: number): Promise<NEETQuestion[]> {
  const [physMod, chemMod, ...bioMods] = await Promise.all([
    import('@/data/physics.json'),
    import('@/data/chemistry.json'),
    ...biologyManifest.chapters
      .filter((c) => c.hasFullContent && c.file)
      .map((c) => import(`@/data/biology/${c.file}`)),
  ]);

  const physChapters = ((physMod.default ?? physMod) as unknown as SubjectData).chapters;
  const chemChapters = ((chemMod.default ?? chemMod) as unknown as SubjectData).chapters;
  const bioChapters = bioMods.map((m) => (m.default ?? m) as unknown as Chapter);

  const collected: NEETQuestion[] = [];
  for (const ch of [...physChapters, ...chemChapters, ...bioChapters]) {
    for (const q of ch.pyqs ?? []) {
      if (q.year === year) {
        collected.push({
          ...q,
          subject: ch.subject,
          subPart: ch.subPart,
          chapterId: ch.id,
          chapterTitle: ch.title,
        });
      }
    }
  }
  return collected;
}

export interface SearchResultItem {
  id: string;
  kind: 'chapter' | 'formula' | 'reaction' | 'mnemonic' | 'pyq';
  title: string;
  subtitle: string;
  subject: SubjectId;
  href: string;
}

export interface SearchIndexItem extends SearchResultItem {
  searchText: string;
}

export function searchAllContent(
  query: string,
  extraIndex: SearchIndexItem[] = []
): SearchResultItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const results: SearchResultItem[] = [];

  for (const ch of getAllChapters()) {
    if (
      ch.title.toLowerCase().includes(q) ||
      ch.summary.toLowerCase().includes(q) ||
      ch.subPart.toLowerCase().includes(q)
    ) {
      results.push({
        id: `ch-${ch.id}`,
        kind: 'chapter',
        title: ch.title,
        subtitle: `${ch.subject.toUpperCase()} • Class ${ch.classLevel} • ${ch.weightageHint}`,
        subject: ch.subject,
        href: `/subjects/${ch.subject}/${ch.slug}`,
      });
    }
  }

  for (const item of extraIndex) {
    if (item.searchText.includes(q)) {
      results.push({
        id: item.id,
        kind: item.kind,
        title: item.title,
        subtitle: item.subtitle,
        subject: item.subject,
        href: item.href,
      });
    }
  }

  return results.slice(0, 24);
}
