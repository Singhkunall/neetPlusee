import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { SubjectId, SubPartId } from '@/types/neet';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const SUBJECT_THEMES: Record<
  SubjectId,
  {
    label: string;
    hex: string;
    badgeBg: string;
    badgeText: string;
    border: string;
    ring: string;
    buttonBg: string;
    softBg: string;
  }
> = {
  biology: {
    label: 'Biology',
    hex: '#10B981',
    badgeBg: 'bg-emerald-500/12 dark:bg-emerald-400/15',
    badgeText: 'text-emerald-700 dark:text-emerald-300',
    border: 'border-emerald-500/30',
    ring: 'stroke-emerald-500',
    buttonBg: 'bg-emerald-600 hover:bg-emerald-700 text-white',
    softBg: 'bg-emerald-50/70 dark:bg-emerald-950/30',
  },
  chemistry: {
    label: 'Chemistry',
    hex: '#6366F1',
    badgeBg: 'bg-indigo-500/12 dark:bg-indigo-400/15',
    badgeText: 'text-indigo-700 dark:text-indigo-300',
    border: 'border-indigo-500/30',
    ring: 'stroke-indigo-500',
    buttonBg: 'bg-indigo-600 hover:bg-indigo-700 text-white',
    softBg: 'bg-indigo-50/70 dark:bg-indigo-950/30',
  },
  physics: {
    label: 'Physics',
    hex: '#3B82F6',
    badgeBg: 'bg-blue-500/12 dark:bg-blue-400/15',
    badgeText: 'text-blue-700 dark:text-blue-300',
    border: 'border-blue-500/30',
    ring: 'stroke-blue-500',
    buttonBg: 'bg-blue-600 hover:bg-blue-700 text-white',
    softBg: 'bg-blue-50/70 dark:bg-blue-950/30',
  },
};

export const SUBPART_LABELS: Record<SubPartId, string> = {
  botany: 'Botany',
  zoology: 'Zoology',
  physical: 'Physical Chemistry',
  inorganic: 'Inorganic Chemistry',
  organic: 'Organic Chemistry',
  'physics-11': 'Class 11 Physics',
  'physics-12': 'Class 12 Physics',
};

export function formatDuration(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
