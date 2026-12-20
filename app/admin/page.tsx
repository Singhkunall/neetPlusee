'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ShieldAlert,
  ShieldCheck,
  BookOpen,
  HelpCircle,
  ImagePlus,
  Upload,
  Save,
  Plus,
  Trash2,
  Copy,
  Check,
  Search,
  Radio,
  Users,
} from 'lucide-react';
import { useStore } from '@/lib/store';
import { LiveTestsAdminTab } from '@/components/admin/LiveTestsAdminTab';
import { UsersAdminTab } from '@/components/admin/UsersAdminTab';
import type { SubjectId, SubPartId } from '@/types/neet';

type AdminTab = 'chapters' | 'questions' | 'diagrams' | 'import' | 'live-tests' | 'users';

interface AdminChapterRow {
  id: string;
  slug: string;
  subject: SubjectId;
  sub_part: SubPartId;
  class_level: '11' | '12';
  unit_number: number;
  title: string;
  summary: string;
  has_full_content: boolean;
  is_published: boolean;
  is_free: boolean;
  notes_json: unknown[];
  quick_ref_json: Record<string, unknown>;
  updated_at: string;
}

interface AdminQuestionRow {
  id: string;
  external_id: string;
  chapter_id: string;
  subject: SubjectId;
  sub_part: SubPartId;
  source_type: 'pyq' | 'quiz' | 'practice_l1' | 'practice_l2' | 'practice_l3';
  year: number | null;
  topic: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  format: 'Standard MCQ' | 'Assertion-Reason' | 'Statement I & II' | 'Match the Following' | 'Diagram-Based';
  question: string;
  options: [string, string, string, string];
  correct_index: number;
  explanation: string;
  ncert_ref: string;
}

function AdminPageContent() {
  const { state, hydrated } = useStore();
  const isAdmin = Boolean(state.user?.isAuthenticated && state.user?.role === 'admin');
  const searchParams = useSearchParams();
  const router = useRouter();
  const tabParam = searchParams.get('tab') as AdminTab | null;
  const validTabs: AdminTab[] = ['users', 'live-tests', 'chapters', 'questions', 'diagrams', 'import'];
  const initialTab: AdminTab = tabParam && validTabs.includes(tabParam) ? tabParam : 'users';

  const [tab, setTab] = useState<AdminTab>(initialTab);

  useEffect(() => {
    if (tabParam && validTabs.includes(tabParam) && tabParam !== tab) {
      setTab(tabParam);
      setStatusMsg(null);
    }
  }, [tabParam, tab]);
  const [chapters, setChapters] = useState<AdminChapterRow[]>([]);
  const [loadingChapters, setLoadingChapters] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Chapters Editor state
  const [chapterSearch, setChapterSearch] = useState('');
  const [selectedChapterId, setSelectedChapterId] = useState<string>('');
  const [editTitle, setEditTitle] = useState('');
  const [editSummary, setEditSummary] = useState('');
  const [editPublished, setEditPublished] = useState(true);
  const [editFree, setEditFree] = useState(true);
  const [editNotesJson, setEditNotesJson] = useState('[]');
  const [savingChapter, setSavingChapter] = useState(false);

  // Questions Editor state
  const [questions, setQuestions] = useState<AdminQuestionRow[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [qForm, setQForm] = useState({
    external_id: '',
    source_type: 'quiz' as AdminQuestionRow['source_type'],
    topic: '',
    difficulty: 'Medium' as AdminQuestionRow['difficulty'],
    format: 'Standard MCQ' as AdminQuestionRow['format'],
    question: '',
    opt0: '',
    opt1: '',
    opt2: '',
    opt3: '',
    correct_index: 0,
    explanation: '',
    ncert_ref: 'NCERT Class 11',
  });
  const [savingQuestion, setSavingQuestion] = useState(false);

  // Diagram Uploader state
  const [uploadFolder, setUploadFolder] = useState('biology');
  const [uploading, setUploading] = useState(false);
  const [uploadedAssets, setUploadedAssets] = useState<{ path: string; publicUrl: string }[]>([]);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  // JSON Bulk Import state
  const [importJson, setImportJson] = useState('');
  const [importing, setImporting] = useState(false);

  const loadChapters = useCallback(async () => {
    setLoadingChapters(true);
    try {
      const res = await fetch('/api/admin/chapters');
      const data = await res.json();
      if (res.ok && Array.isArray(data.chapters)) {
        setChapters(data.chapters);
        if (data.chapters.length > 0 && !selectedChapterId) {
          const first = data.chapters[0] as AdminChapterRow;
          setSelectedChapterId(first.id);
          setEditTitle(first.title);
          setEditSummary(first.summary);
          setEditPublished(first.is_published);
          setEditFree(first.is_free);
          setEditNotesJson(JSON.stringify(first.notes_json ?? [], null, 2));
        }
      }
    } finally {
      setLoadingChapters(false);
    }
  }, [selectedChapterId]);

  useEffect(() => {
    if (isAdmin) {
      loadChapters();
    }
  }, [isAdmin, loadChapters]);

  const selectedChapter = useMemo(
    () => chapters.find((c) => c.id === selectedChapterId) ?? null,
    [chapters, selectedChapterId]
  );

  const selectChapter = (ch: AdminChapterRow) => {
    setSelectedChapterId(ch.id);
    setEditTitle(ch.title);
    setEditSummary(ch.summary);
    setEditPublished(ch.is_published);
    setEditFree(ch.is_free);
    setEditNotesJson(JSON.stringify(ch.notes_json ?? [], null, 2));
    setStatusMsg(null);
  };

  const loadQuestionsForChapter = useCallback(async (chId: string) => {
    if (!chId) return;
    setLoadingQuestions(true);
    try {
      const res = await fetch(`/api/admin/questions?chapterId=${encodeURIComponent(chId)}`);
      const data = await res.json();
      if (res.ok) {
        setQuestions(data.questions ?? []);
      }
    } finally {
      setLoadingQuestions(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin && tab === 'questions' && selectedChapterId) {
      loadQuestionsForChapter(selectedChapterId);
    }
  }, [isAdmin, tab, selectedChapterId, loadQuestionsForChapter]);

  const handleSaveChapter = async () => {
    if (!selectedChapter) return;
    setStatusMsg(null);
    let parsedNotes: unknown[];
    try {
      const parsed = JSON.parse(editNotesJson);
      if (!Array.isArray(parsed)) throw new Error('notes_json must be a JSON array');
      parsedNotes = parsed;
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Invalid JSON in notes_json',
      });
      return;
    }

    setSavingChapter(true);
    try {
      const res = await fetch('/api/admin/chapters', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedChapter.id,
          title: editTitle,
          summary: editSummary,
          is_published: editPublished,
          is_free: editFree,
          has_full_content: parsedNotes.length > 0 || selectedChapter.has_full_content,
          notes_json: parsedNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: 'err', text: data.error ?? 'Failed to save chapter.' });
        return;
      }
      setStatusMsg({ type: 'ok', text: `Saved "${editTitle}" to Supabase.` });
      await loadChapters();
    } finally {
      setSavingChapter(false);
    }
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedChapter) return;
    setStatusMsg(null);
    setSavingQuestion(true);
    try {
      const extId =
        qForm.external_id.trim() ||
        `${selectedChapter.id}-${qForm.source_type}-cms-${Date.now()}`;
      const res = await fetch('/api/admin/questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          external_id: extId,
          chapter_id: selectedChapter.id,
          subject: selectedChapter.subject,
          sub_part: selectedChapter.sub_part,
          source_type: qForm.source_type,
          topic: qForm.topic || selectedChapter.title,
          difficulty: qForm.difficulty,
          format: qForm.format,
          question: qForm.question,
          options: [qForm.opt0, qForm.opt1, qForm.opt2, qForm.opt3],
          correct_index: qForm.correct_index,
          explanation: qForm.explanation,
          ncert_ref: qForm.ncert_ref,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: 'err', text: data.error ?? 'Failed to save question.' });
        return;
      }
      setStatusMsg({ type: 'ok', text: `Question saved (${extId}).` });
      setQForm((prev) => ({
        ...prev,
        external_id: '',
        question: '',
        opt0: '',
        opt1: '',
        opt2: '',
        opt3: '',
        explanation: '',
      }));
      await loadQuestionsForChapter(selectedChapter.id);
    } finally {
      setSavingQuestion(false);
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    setStatusMsg(null);
    const res = await fetch(`/api/admin/questions?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok && selectedChapter) {
      setStatusMsg({ type: 'ok', text: 'Question deleted.' });
      await loadQuestionsForChapter(selectedChapter.id);
    }
  };

  const handleUploadDiagram = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', uploadFolder);
      const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: 'err', text: data.error ?? 'Upload failed.' });
        return;
      }
      setUploadedAssets((prev) => [{ path: data.path, publicUrl: data.publicUrl }, ...prev]);
      setStatusMsg({ type: 'ok', text: `Uploaded ${data.path} to Storage.` });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleBulkImport = async () => {
    setStatusMsg(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(importJson);
    } catch {
      setStatusMsg({ type: 'err', text: 'Invalid JSON syntax.' });
      return;
    }

    setImporting(true);
    try {
      const res = await fetch('/api/admin/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: 'err', text: data.error ?? 'Import failed.' });
        return;
      }
      setStatusMsg({
        type: 'ok',
        text: `Imported chapter "${data.chapterId}" with ${data.questionsSynced} questions.`,
      });
      await loadChapters();
    } finally {
      setImporting(false);
    }
  };

  if (!hydrated) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 text-center text-sm text-slate-500">
        Checking permissions...
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto my-10 rounded-2xl border border-rose-500/30 bg-white dark:bg-[#111827] p-8 text-center space-y-4">
        <div className="mx-auto w-12 h-12 rounded-2xl bg-rose-500/12 text-rose-600 dark:text-rose-400 flex items-center justify-center">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          Admin Access Required
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          This workspace is restricted to accounts with <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">role = &apos;admin&apos;</code> in Supabase <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">profiles</code>.
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-5 py-2.5 text-xs font-semibold"
        >
          Back to Dashboard
        </Link>
      </div>
    );
  }

  const filteredChapters = chapters.filter(
    (c) =>
      c.title.toLowerCase().includes(chapterSearch.toLowerCase()) ||
      c.id.toLowerCase().includes(chapterSearch.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 px-3 py-1 text-[11px] font-semibold">
            <ShieldCheck className="h-3.5 w-3.5" />
            Admin CMS • {chapters.length} Chapters
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            NEETPulse Content Studio
          </h1>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(
            [
              { id: 'chapters', label: 'Chapters & Notes', icon: BookOpen },
              { id: 'questions', label: 'Question Bank', icon: HelpCircle },
              { id: 'diagrams', label: 'Diagram Uploader', icon: ImagePlus },
              { id: 'import', label: 'JSON Bulk Import', icon: Upload },
              { id: 'live-tests', label: 'Live Tests', icon: Radio },
              { id: 'users', label: 'Students', icon: Users },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setStatusMsg(null);
                  router.replace(`/admin?tab=${t.id}`, { scroll: false });
                }}
                className={`min-h-[40px] shrink-0 inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-400'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {statusMsg && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            statusMsg.type === 'ok'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {(tab === 'chapters' || tab === 'questions') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Chapter Selector Sidebar */}
          <div className="lg:col-span-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-4 space-y-3 max-h-[680px] flex flex-col">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={chapterSearch}
                onChange={(e) => setChapterSearch(e.target.value)}
                placeholder="Filter chapters..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 pl-8 pr-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="overflow-y-auto space-y-1.5 pr-1 flex-1">
              {loadingChapters ? (
                <p className="text-xs text-slate-400 p-2">Loading chapters...</p>
              ) : (
                filteredChapters.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => selectChapter(ch)}
                    className={`w-full text-left rounded-xl px-3 py-2.5 text-xs transition-colors border ${
                      selectedChapterId === ch.id
                        ? 'border-indigo-500 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
                        : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <p className="font-semibold truncate">{ch.title}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {ch.subject} • Class {ch.class_level} • {ch.is_free ? 'Free' : 'Pro'}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Right Workspace */}
          <div className="lg:col-span-8 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 space-y-5">
            {!selectedChapter ? (
              <p className="text-xs text-slate-500">Select a chapter on the left.</p>
            ) : tab === 'chapters' ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Edit Chapter: {selectedChapter.id}
                  </h2>
                  <button
                    type="button"
                    onClick={handleSaveChapter}
                    disabled={savingChapter}
                    className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-semibold disabled:opacity-60"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {savingChapter ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1 text-xs">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">Title</span>
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 px-3 py-2 text-xs"
                    />
                  </label>
                  <div className="flex items-end gap-4 pb-2">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={editPublished}
                        onChange={(e) => setEditPublished(e.target.checked)}
                      />
                      Published
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={editFree}
                        onChange={(e) => setEditFree(e.target.checked)}
                      />
                      Free Tier (`is_free`)
                    </label>
                  </div>
                </div>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">Summary</span>
                  <textarea
                    rows={2}
                    value={editSummary}
                    onChange={(e) => setEditSummary(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 px-3 py-2 text-xs"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    Notes Sections (`notes_json` — Markdown + KaTeX)
                  </span>
                  <textarea
                    rows={14}
                    value={editNotesJson}
                    onChange={(e) => setEditNotesJson(e.target.value)}
                    className="w-full font-mono rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-[11px]"
                  />
                </label>
              </div>
            ) : (
              <div className="space-y-5">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Questions in {selectedChapter.title} ({questions.length})
                </h2>

                <form
                  onSubmit={handleSaveQuestion}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 p-4 space-y-3"
                >
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Plus className="h-3.5 w-3.5" /> Add / Upsert Question
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    <select
                      value={qForm.source_type}
                      onChange={(e) =>
                        setQForm((p) => ({
                          ...p,
                          source_type: e.target.value as AdminQuestionRow['source_type'],
                        }))
                      }
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2"
                    >
                      <option value="quiz">Timed Quiz Pool</option>
                      <option value="practice_l1">Practice Level 1</option>
                      <option value="practice_l2">Practice Level 2</option>
                      <option value="practice_l3">Practice Level 3</option>
                      <option value="pyq">PYQ</option>
                    </select>
                    <select
                      value={qForm.difficulty}
                      onChange={(e) =>
                        setQForm((p) => ({
                          ...p,
                          difficulty: e.target.value as AdminQuestionRow['difficulty'],
                        }))
                      }
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2"
                    >
                      <option value="Easy">Easy</option>
                      <option value="Medium">Medium</option>
                      <option value="Hard">Hard</option>
                    </select>
                    <input
                      type="text"
                      placeholder="Topic (e.g. Phylum Porifera)"
                      value={qForm.topic}
                      onChange={(e) => setQForm((p) => ({ ...p, topic: e.target.value }))}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2"
                    />
                  </div>
                  <textarea
                    required
                    rows={2}
                    placeholder="Question stem (supports Markdown & KaTeX $...$)"
                    value={qForm.question}
                    onChange={(e) => setQForm((p) => ({ ...p, question: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <input
                      required
                      placeholder="Option A"
                      value={qForm.opt0}
                      onChange={(e) => setQForm((p) => ({ ...p, opt0: e.target.value }))}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2"
                    />
                    <input
                      required
                      placeholder="Option B"
                      value={qForm.opt1}
                      onChange={(e) => setQForm((p) => ({ ...p, opt1: e.target.value }))}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2"
                    />
                    <input
                      required
                      placeholder="Option C"
                      value={qForm.opt2}
                      onChange={(e) => setQForm((p) => ({ ...p, opt2: e.target.value }))}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2"
                    />
                    <input
                      required
                      placeholder="Option D"
                      value={qForm.opt3}
                      onChange={(e) => setQForm((p) => ({ ...p, opt3: e.target.value }))}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    <select
                      value={qForm.correct_index}
                      onChange={(e) =>
                        setQForm((p) => ({ ...p, correct_index: Number(e.target.value) }))
                      }
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2"
                    >
                      <option value={0}>Correct: Option A</option>
                      <option value={1}>Correct: Option B</option>
                      <option value={2}>Correct: Option C</option>
                      <option value={3}>Correct: Option D</option>
                    </select>
                    <input
                      required
                      placeholder="NCERT Ref (e.g. Ch. 4, p. 40)"
                      value={qForm.ncert_ref}
                      onChange={(e) => setQForm((p) => ({ ...p, ncert_ref: e.target.value }))}
                      className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2"
                    />
                  </div>
                  <textarea
                    required
                    rows={2}
                    placeholder="Step-by-step NCERT explanation"
                    value={qForm.explanation}
                    onChange={(e) => setQForm((p) => ({ ...p, explanation: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={savingQuestion}
                    className="min-h-[38px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-semibold disabled:opacity-60"
                  >
                    {savingQuestion ? 'Saving...' : 'Save Question'}
                  </button>
                </form>

                <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                  {loadingQuestions ? (
                    <p className="text-xs text-slate-400">Loading questions...</p>
                  ) : (
                    questions.map((q) => (
                      <div
                        key={q.id}
                        className="rounded-xl border border-slate-100 dark:border-slate-800 p-3 flex items-start justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase text-indigo-600 dark:text-indigo-400">
                            {q.source_type} • {q.difficulty}
                          </span>
                          <p className="mt-0.5 text-slate-800 dark:text-slate-200 line-clamp-2">
                            {q.question}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteQuestion(q.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 shrink-0"
                          title="Delete Question"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'diagrams' && (
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Supabase Storage Diagram Uploader (`ncert-diagrams`)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Upload high-res PNG/JPG/WebP/SVG diagrams and copy their public URLs into chapter figures.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={uploadFolder}
                onChange={(e) => setUploadFolder(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              >
                <option value="biology">biology/</option>
                <option value="chemistry">chemistry/</option>
                <option value="physics">physics/</option>
              </select>
              <label className="min-h-[40px] inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-semibold cursor-pointer">
                <ImagePlus className="h-4 w-4" />
                {uploading ? 'Uploading...' : 'Choose Image'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleUploadDiagram}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {uploadedAssets.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {uploadedAssets.map((a) => (
                <div
                  key={a.path}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2"
                >
                  <img
                    src={a.publicUrl}
                    alt={a.path}
                    className="w-full h-36 object-contain rounded-lg bg-slate-50 dark:bg-slate-100 p-2"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500 truncate">{a.path}</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(a.publicUrl);
                        setCopiedUrl(a.publicUrl);
                        setTimeout(() => setCopiedUrl(null), 1500);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-semibold"
                    >
                      {copiedUrl === a.publicUrl ? (
                        <Check className="h-3 w-3 text-emerald-500" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      Copy URL
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'import' && (
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                JSON Bulk Chapter Importer
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Paste a chapter JSON payload (`id`, `slug`, `subject`, `subPart`, `classLevel`, `unitNumber`, `title`, `notes`, `pyqs`, `quizPool`, `practicePool`) to upsert directly into Supabase.
              </p>
            </div>
            <button
              type="button"
              onClick={handleBulkImport}
              disabled={importing || !importJson.trim()}
              className="min-h-[40px] inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 text-xs font-semibold disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              {importing ? 'Importing...' : 'Validate & Import JSON'}
            </button>
          </div>
          <textarea
            rows={16}
            value={importJson}
            onChange={(e) => setImportJson(e.target.value)}
            placeholder='{ "id": "chem-electrochemistry", "slug": "electrochemistry", ... }'
            className="w-full font-mono rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-4 text-xs"
          />
        </div>
      )}

      {tab === 'live-tests' && <LiveTestsAdminTab chapters={chapters} />}

      {tab === 'users' && <UsersAdminTab />}
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<div className="h-64 rounded-2xl bg-slate-100 dark:bg-slate-800/40 animate-pulse" />}>
      <AdminPageContent />
    </Suspense>
  );
}
