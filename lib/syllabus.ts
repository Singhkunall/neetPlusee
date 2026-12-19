import physicsRaw from '@/data/physics.json';
import chemistryRaw from '@/data/chemistry.json';
import biologyManifestRaw from '@/data/biology/manifest.json';

import bioCh01 from '@/data/biology/ch01-the-living-world.json';
import bioCh02 from '@/data/biology/ch02-biological-classification.json';
import bioCh03 from '@/data/biology/ch03-plant-kingdom.json';
import bioCh04 from '@/data/biology/ch04-morphology-of-flowering-plants.json';
import bioCh06Anat from '@/data/biology/ch06-anatomy-of-flowering-plants.json';
import bioCh08Cell from '@/data/biology/ch08-cell-the-unit-of-life.json';
import bioCh09Bio from '@/data/biology/ch09-biomolecules.json';
import bioCh10Div from '@/data/biology/ch10-cell-cycle-and-cell-division.json';
import bioCh11Photo from '@/data/biology/ch11-photosynthesis-in-higher-plants.json';
import bioCh12Resp from '@/data/biology/ch12-respiration-in-plants.json';
import bioCh13Growth from '@/data/biology/ch13-plant-growth-and-development.json';
import bioCh07 from '@/data/biology/ch07-sexual-reproduction-in-flowering-plants.json';
import bioCh08 from '@/data/biology/ch08-genetics.json';
import bioCh09 from '@/data/biology/ch09-microbes-in-human-welfare.json';
import bioCh10 from '@/data/biology/ch10-ecology.json';
import bioCh11 from '@/data/biology/ch11-animal-kingdom.json';
import bioCh12 from '@/data/biology/ch12-structural-organisation-in-animals.json';
import bioCh14Breath from '@/data/biology/ch14-breathing-and-exchange-of-gases.json';
import bioCh15Circ from '@/data/biology/ch15-body-fluids-and-circulation.json';
import bioCh16Excr from '@/data/biology/ch16-excretory-products-and-their-elimination.json';
import bioCh17Loco from '@/data/biology/ch17-locomotion-and-movement.json';
import bioCh18Neural from '@/data/biology/ch18-neural-control-and-coordination.json';
import bioCh14 from '@/data/biology/ch14-human-reproduction-and-reproductive-health.json';
import bioCh15 from '@/data/biology/ch15-evolution.json';
import bioCh16 from '@/data/biology/ch16-human-health-and-disease.json';
import bioCh17 from '@/data/biology/ch17-biotechnology.json';

import type { Chapter, NEETQuestion, SubjectData, SubjectId, SubPartId } from '@/types/neet';

export const physicsData = physicsRaw as unknown as SubjectData;
export const chemistryData = chemistryRaw as unknown as SubjectData;

const BIOLOGY_CHAPTERS_LIST: Chapter[] = [
  bioCh01,
  bioCh02,
  bioCh03,
  bioCh04,
  bioCh06Anat,
  bioCh08Cell,
  bioCh09Bio,
  bioCh10Div,
  bioCh11Photo,
  bioCh12Resp,
  bioCh13Growth,
  bioCh07,
  bioCh08,
  bioCh09,
  bioCh10,
  bioCh11,
  bioCh12,
  bioCh14Breath,
  bioCh15Circ,
  bioCh16Excr,
  bioCh17Loco,
  bioCh18Neural,
  bioCh14,
  bioCh15,
  bioCh16,
  bioCh17,
] as unknown as Chapter[];

const BIOLOGY_BY_SLUG: Record<string, Chapter> = Object.fromEntries(
  BIOLOGY_CHAPTERS_LIST.map((ch) => [ch.slug, ch])
);

export const biologyManifest = biologyManifestRaw;

export const biologyData: SubjectData = {
  subject: biologyManifest.subject as SubjectId,
  title: biologyManifest.title,
  weightage: biologyManifest.weightage,
  totalQuestions: biologyManifest.totalQuestions,
  totalMarks: biologyManifest.totalMarks,
  parts: biologyManifest.parts as SubjectData['parts'],
  chapters: BIOLOGY_CHAPTERS_LIST,
};

export const SUBJECTS_MAP: Record<SubjectId, SubjectData> = {
  biology: biologyData,
  chemistry: chemistryData,
  physics: physicsData,
};

export function getAllSubjects(): SubjectData[] {
  return [biologyData, chemistryData, physicsData];
}

export function getSubjectData(subject: SubjectId): SubjectData {
  return SUBJECTS_MAP[subject];
}

export function getAllChapters(): Chapter[] {
  return [...biologyData.chapters, ...chemistryData.chapters, ...physicsData.chapters];
}

export function getChapterBySlug(subject: SubjectId, slug: string): Chapter | undefined {
  if (subject === 'biology') {
    return BIOLOGY_BY_SLUG[slug];
  }
  return SUBJECTS_MAP[subject]?.chapters.find((c) => c.slug === slug);
}

export function getChapterById(id: string): Chapter | undefined {
  return getAllChapters().find((c) => c.id === id);
}

export function getQuestionsForSubParts(
  subParts: SubPartId[],
  targetCount: number,
  sectionLabel: string
): NEETQuestion[] {
  const chapters = getAllChapters().filter((c) => subParts.includes(c.subPart));
  const pool: NEETQuestion[] = [];

  for (const ch of chapters) {
    const all = [...ch.pyqs, ...ch.quizPool, ...ch.practicePool];
    for (const q of all) {
      pool.push({
        ...q,
        subject: ch.subject,
        subPart: ch.subPart,
        chapterId: ch.id,
        chapterTitle: ch.title,
      });
    }
  }

  const result: NEETQuestion[] = [];
  if (pool.length === 0) return result;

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

export function buildFullMockQuestions(): NEETQuestion[] {
  const physics = getQuestionsForSubParts(['physics-11', 'physics-12'], 45, 'Physics');
  const chemistry = getQuestionsForSubParts(['physical', 'inorganic', 'organic'], 45, 'Chemistry');
  const botany = getQuestionsForSubParts(['botany'], 45, 'Botany');
  const zoology = getQuestionsForSubParts(['zoology'], 45, 'Zoology');
  return [...physics, ...chemistry, ...botany, ...zoology];
}

export interface SearchResultItem {
  id: string;
  kind: 'chapter' | 'formula' | 'reaction' | 'mnemonic' | 'pyq';
  title: string;
  subtitle: string;
  subject: SubjectId;
  href: string;
}

export function searchAllContent(query: string): SearchResultItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const results: SearchResultItem[] = [];

  for (const ch of getAllChapters()) {
    const baseHref = `/subjects/${ch.subject}/${ch.slug}`;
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
        href: baseHref,
      });
    }

    for (const f of ch.quickRef.formulas ?? []) {
      if (f.name.toLowerCase().includes(q) || f.latex.toLowerCase().includes(q)) {
        results.push({
          id: `f-${ch.id}-${f.name}`,
          kind: 'formula',
          title: f.name,
          subtitle: `${ch.title} • Formula`,
          subject: ch.subject,
          href: `${baseHref}?tab=study`,
        });
      }
    }

    for (const r of ch.quickRef.namedReactions ?? []) {
      if (r.name.toLowerCase().includes(q) || r.reagent.toLowerCase().includes(q) || r.note.toLowerCase().includes(q)) {
        results.push({
          id: `r-${ch.id}-${r.name}`,
          kind: 'reaction',
          title: r.name,
          subtitle: `${ch.title} • ${r.reagent}`,
          subject: ch.subject,
          href: `${baseHref}?tab=study`,
        });
      }
    }

    for (const m of ch.quickRef.mnemonics ?? []) {
      const mRecord = m as unknown as Record<string, string | undefined>;
      const mTitle = mRecord.title ?? mRecord.topic ?? 'Mnemonic';
      const mMnemonic = mRecord.mnemonic ?? '';
      const mExplanation = mRecord.explanation ?? mRecord.breakdown ?? '';
      if (
        mTitle.toLowerCase().includes(q) ||
        mMnemonic.toLowerCase().includes(q) ||
        mExplanation.toLowerCase().includes(q)
      ) {
        results.push({
          id: `m-${ch.id}-${mTitle}`,
          kind: 'mnemonic',
          title: mTitle,
          subtitle: `${ch.title} • ${mMnemonic}`,
          subject: ch.subject,
          href: `${baseHref}?tab=study`,
        });
      }
    }

    for (const pyq of ch.pyqs) {
      if (pyq.question.toLowerCase().includes(q) || pyq.topic.toLowerCase().includes(q)) {
        results.push({
          id: `pyq-${pyq.id}`,
          kind: 'pyq',
          title: `NEET ${pyq.year ?? ''} • ${pyq.topic}`,
          subtitle: pyq.question.slice(0, 90) + (pyq.question.length > 90 ? '...' : ''),
          subject: ch.subject,
          href: `${baseHref}?tab=pyqs`,
        });
      }
    }
  }

  return results.slice(0, 20);
}
