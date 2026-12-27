export type SubjectId = 'biology' | 'chemistry' | 'physics';

export type SubPartId =
  | 'botany'
  | 'zoology'
  | 'physical'
  | 'inorganic'
  | 'organic'
  | 'physics-11'
  | 'physics-12';

export type ClassLevel = '11' | '12';

export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export type QuestionFormat =
  | 'Standard MCQ'
  | 'Assertion-Reason'
  | 'Statement I & II'
  | 'Match the Following'
  | 'Diagram-Based';

export type PracticeLevel = 1 | 2 | 3;

export interface NcertHighlight {
  title: string;
  text: string;
  pageRef?: string;
}

export interface NoteTable {
  title: string;
  markdownTable: string;
}

export interface NoteSection {
  id: string;
  title: string;
  content: string;
  tables?: NoteTable[];
  ncertHighlights: NcertHighlight[];
}

export interface FormulaItem {
  name: string;
  latex: string;
  unit?: string;
  note?: string;
}

export interface DimensionalFormula {
  quantity: string;
  dimension: string;
  unit: string;
}

export interface NamedReaction {
  name: string;
  equation: string;
  reagent: string;
  condition?: string;
  note: string;
}

export interface ExceptionalTrend {
  topic: string;
  expected: string;
  actual: string;
  reason: string;
}

export interface MnemonicItem {
  title: string;
  mnemonic: string;
  explanation: string;
}

export interface ScientistEntry {
  scientist: string;
  year: string;
  contribution: string;
}

export interface DiagramEntry {
  id: string;
  title: string;
  caption: string;
  svgType:
    | 'cell-cycle'
    | 'cardiac-cycle'
    | 'nephron'
    | 'projectile-motion'
    | 'electric-field-dipole'
    | 'carnot-cycle'
    | 'alkene-addition'
    | 'vsepr-geometries'
    | 'taxonomic-hierarchy';
}

export interface NcertFigure {
  figNumber: string;
  title: string;
  labels: string[];
  explanation: string;
  imagePath?: string;
}

export interface QuickReference {
  formulas?: FormulaItem[];
  dimensionalFormulas?: DimensionalFormula[];
  namedReactions?: NamedReaction[];
  exceptionalTrends?: ExceptionalTrend[];
  mnemonics?: MnemonicItem[];
  scientistTable?: ScientistEntry[];
  diagrams?: DiagramEntry[];
  figures?: NcertFigure[];
  oneLinerRevision?: string[];
}

export interface NEETQuestion {
  id: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  ncertRef: string;
  topic: string;
  difficulty: Difficulty;
  format: QuestionFormat;
  year?: number;
  level?: PracticeLevel;
  subject?: SubjectId;
  subPart?: SubPartId;
  chapterId?: string;
  chapterTitle?: string;
}

export interface ActiveRecallFlashcard {
  front: string;
  back: string;
}

export interface DiagramLabelingDrill {
  figNumber: string;
  prompt: string;
  answers: string[];
}

export interface BiologyExtras {
  activeRecallFlashcards?: ActiveRecallFlashcard[];
  diagramLabelingDrills?: DiagramLabelingDrill[];
}

export interface Chapter {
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
  notes: NoteSection[];
  quickRef: QuickReference;
  biologyExtras?: BiologyExtras;
  pyqs: NEETQuestion[];
  quizPool: NEETQuestion[];
  practicePool: NEETQuestion[];
}

export interface SubPartMeta {
  id: SubPartId;
  title: string;
  description: string;
  unitsCount: number;
}

export interface SubjectData {
  subject: SubjectId;
  title: string;
  weightage: string;
  totalQuestions: number;
  totalMarks: number;
  parts: SubPartMeta[];
  chapters: Chapter[];
}

export interface MistakeEntry {
  questionId: string;
  question: NEETQuestion;
  subject: SubjectId;
  subPart: SubPartId;
  chapterId: string;
  chapterTitle: string;
  source: 'pyq' | 'quiz' | 'practice' | 'mock';
  wrongCount: number;
  correctStreak: number;
  intervalDays?: number; // 1 -> 3 -> 7 spaced repetition
  nextReviewAt?: string; // ISO date YYYY-MM-DD
  lastAttemptedAt: string;
  lastErrorTag?: string;
}

export interface SanitizedQuizQuestion
  extends Omit<NEETQuestion, 'correctIndex' | 'explanation' | 'ncertRef'> {
  dbId?: string;
  correctIndex?: number;
  explanation?: string;
  ncertRef?: string;
}

export interface ServerReviewItem extends NEETQuestion {
  index: number;
  dbId?: string;
  selectedIndex: number | null;
}

export interface ServerGradeResponse {
  alreadySubmitted?: boolean;
  timedOut?: boolean;
  attempt: QuizAttempt;
  reviewItems: ServerReviewItem[];
}

export interface QuizAttempt {
  id: string;
  title: string;
  mode: 'chapter' | 'full-mock' | 'mistake-reattempt';
  chapterId?: string;
  subject?: SubjectId;
  score: number;
  maxScore: number;
  correct: number;
  wrong: number;
  unattempted: number;
  totalQuestions: number;
  accuracy: number;
  avgTimePerQuestionSec: number;
  subjectBreakdown?: Record<SubjectId, { score: number; maxScore: number; correct: number; wrong: number; unattempted: number }>;
  completedAt: string;
}

export interface RecentActivityItem {
  chapterId: string;
  chapterTitle: string;
  subject: SubjectId;
  subPart: SubPartId;
  tab: 'study' | 'pyqs' | 'quiz' | 'practice';
  updatedAt: string;
}

export type StudentClass = 'Class 11' | 'Class 12' | 'Dropper';
export type TargetYear = 'NEET 2027' | 'NEET 2028' | 'NEET 2029';
export type TargetScore = string;

export type UserRole = 'student' | 'admin';
export type PlanTier = 'free' | 'pro' | 'ranker';

export interface UserProfile {
  name: string;
  email: string;
  studentClass: StudentClass;
  targetYear: TargetYear;
  targetScore: TargetScore;
  focusSubject: SubjectId;
  role?: UserRole;
  planTier?: PlanTier;
  isAuthenticated: boolean;
  authProvider?: 'email' | 'google';
}

export interface UserProgressState {
  theme: 'light' | 'dark';
  targetExamDate: string; // YYYY-MM-DD
  user: UserProfile | null;
  studyStreak?: number;
  lastActiveDate?: string; // YYYY-MM-DD
  todayQuestionsSolved?: number;
  completedChapters: string[];
  revisedChapters: string[];
  bookmarkedSections: string[]; // `${chapterId}:${sectionId}`
  mistakes: Record<string, MistakeEntry>;
  quizHistory: QuizAttempt[];
  chapterAccuracy: Record<string, { correct: number; total: number }>;
  recentActivity: RecentActivityItem | null;
}
