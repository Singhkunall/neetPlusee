'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Loader2, Mail, Plus, Radio, ShieldAlert, Trash2 } from 'lucide-react';

interface AdminChapterOption {
  id: string;
  title: string;
  subject: string;
}

interface AdminScheduledTest {
  id: string;
  title: string;
  description: string | null;
  mode: 'full_mock' | 'chapter_quiz' | 'multi_chapter';
  chapter_id: string | null;
  chapter_ids?: string[];
  question_count: number;
  duration_sec: number;
  starts_at: string;
  ends_at: string;
  syllabus_summary?: string | null;
  notified_at?: string | null;
  is_published: boolean;
}

export function LiveTestsAdminTab({ chapters }: { chapters: AdminChapterOption[] }) {
  const [tests, setTests] = useState<AdminScheduledTest[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [mode, setMode] = useState<'full_mock' | 'chapter_quiz' | 'multi_chapter'>('full_mock');
  const [chapterId, setChapterId] = useState(chapters[0]?.id ?? '');
  const [selectedChapterIds, setSelectedChapterIds] = useState<string[]>([]);
  const [chapterSearch, setChapterSearch] = useState('');
  const [questionCount, setQuestionCount] = useState(180);
  const [durationMin, setDurationMin] = useState(180);
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [syllabusSummary, setSyllabusSummary] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [confirmNotifyTest, setConfirmNotifyTest] = useState<AdminScheduledTest | null>(null);
  const [notifyMobile, setNotifyMobile] = useState('');
  const [sendingNotifyId, setSendingNotifyId] = useState<string | null>(null);
  const [notifyToast, setNotifyToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [flaggedAttempts, setFlaggedAttempts] = useState<
    Array<{
      id: string;
      title: string;
      score: number;
      max_score: number;
      violation_count: number;
      auto_submitted_reason: string | null;
      submitted_at: string | null;
      profiles?: { full_name?: string; email?: string } | null;
    }>
  >([]);

  const loadTests = useCallback(async () => {
    setLoading(true);
    try {
      const [testsRes, procRes] = await Promise.all([
        fetch('/api/admin/scheduled-tests'),
        fetch('/api/admin/proctoring'),
      ]);
      if (testsRes.ok) {
        const data = await testsRes.json();
        setTests(data.tests ?? []);
      }
      if (procRes.ok) {
        const pData = await procRes.json();
        setFlaggedAttempts(pData.flaggedAttempts ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTests();
  }, [loadTests]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (!title.trim() || !startsAt || !endsAt) {
      setMsg({ type: 'err', text: 'Title, Start Date/Time, and End Date/Time are required.' });
      return;
    }

    setSaving(true);
    try {
      // Treat datetime-local input as IST (+05:30)
      const startIso = new Date(`${startsAt}:00+05:30`).toISOString();
      const endIso = new Date(`${endsAt}:00+05:30`).toISOString();

      const res = await fetch('/api/admin/scheduled-tests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || null,
          mode,
          chapter_id: mode === 'chapter_quiz' ? chapterId : null,
          chapter_ids: mode === 'multi_chapter' ? selectedChapterIds : [],
          question_count: Number(questionCount),
          duration_sec: Math.max(1, Number(durationMin)) * 60,
          starts_at: startIso,
          ends_at: endIso,
          syllabus_summary: syllabusSummary.trim() || null,
          is_published: isPublished,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setMsg({ type: 'err', text: json.error || 'Failed to schedule test.' });
        return;
      }
      setMsg({ type: 'ok', text: `Scheduled "${json.test.title}" successfully.` });
      setTitle('');
      setDescription('');
      setSyllabusSummary('');
      await loadTests();
    } catch {
      setMsg({ type: 'err', text: 'Network error creating scheduled test.' });
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (test: AdminScheduledTest) => {
    const res = await fetch(`/api/admin/scheduled-tests/${test.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_published: !test.is_published }),
    });
    if (res.ok) {
      await loadTests();
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/admin/scheduled-tests/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setTests((prev) => prev.filter((t) => t.id !== id));
    }
  };

  const handleSendAnnouncement = async (test: AdminScheduledTest) => {
    const mobileInput = notifyMobile.trim();
    setConfirmNotifyTest(null);
    setSendingNotifyId(test.id);
    setNotifyToast(null);
    try {
      const res = await fetch(`/api/admin/scheduled-tests/${test.id}/notify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobileNumbers: mobileInput || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotifyToast({ type: 'err', text: json.error || 'Failed to send announcement.' });
        return;
      }
      const smsPart =
        json.smsSent > 0 || json.smsFailed > 0
          ? ` | SMS: ${json.smsSent} sent${json.smsFailed > 0 ? `, ${json.smsFailed} failed` : ''}${
              json.smsError ? ` (${json.smsError})` : ''
            }`
          : '';
      setNotifyToast({
        type:
          (json.sentCount === 0 && (json.failedCount > 0 || json.lastError)) ||
          (json.smsSent === 0 && json.smsFailed > 0 && !json.sentCount)
            ? 'err'
            : 'ok',
        text: `Email: Sent to ${json.sentCount} student${json.sentCount === 1 ? '' : 's'}${
          json.failedCount > 0 ? ` (${json.failedCount} failed)` : ''
        }.${json.lastError ? ` Reason: ${json.lastError}` : ''}${smsPart}`,
      });
      await loadTests();
    } catch {
      setNotifyToast({ type: 'err', text: 'Network error sending announcement.' });
    } finally {
      setSendingNotifyId(null);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Create Form */}
      <form
        onSubmit={handleCreate}
        className="lg:col-span-5 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <Radio className="h-4 w-4 text-emerald-500" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Schedule Sunday Live Test
          </h2>
        </div>

        {msg && (
          <div
            className={`rounded-xl px-3 py-2 text-xs font-medium ${
              msg.type === 'ok'
                ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
            }`}
          >
            {msg.text}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
            Title
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="All-India NEET Sunday Mock #1"
            className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-xs"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
            Description (optional)
          </label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Full 720-mark NTA pattern Sunday mock"
            className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-xs"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Mode
            </label>
            <select
              value={mode}
              onChange={(e) => {
                const m = e.target.value as 'full_mock' | 'chapter_quiz' | 'multi_chapter';
                setMode(m);
                if (m === 'full_mock') {
                  setQuestionCount(180);
                  setDurationMin(180);
                } else if (m === 'multi_chapter') {
                  setQuestionCount(45);
                  setDurationMin(45);
                } else {
                  setQuestionCount(15);
                  setDurationMin(15);
                }
              }}
              className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-xs"
            >
              <option value="full_mock">Full Mock (180Q)</option>
              <option value="chapter_quiz">Single Chapter Test</option>
              <option value="multi_chapter">Multi-Chapter (Custom Syllabus)</option>
            </select>
          </div>

          {mode === 'chapter_quiz' && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Chapter
              </label>
              <select
                value={chapterId}
                onChange={(e) => setChapterId(e.target.value)}
                className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-xs"
              >
                {chapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {mode === 'multi_chapter' && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Select Chapters ({selectedChapterIds.length} selected)
              </span>
              <button
                type="button"
                onClick={() => setSelectedChapterIds([])}
                className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                Clear
              </button>
            </div>
            <input
              type="text"
              value={chapterSearch}
              onChange={(e) => setChapterSearch(e.target.value)}
              placeholder="Filter chapters..."
              className="w-full min-h-[34px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] px-2.5 text-xs"
            />
            <div className="max-h-44 overflow-y-auto space-y-1 pr-1">
              {chapters
                .filter((c) =>
                  `${c.subject} ${c.title}`.toLowerCase().includes(chapterSearch.toLowerCase())
                )
                .map((c) => {
                  const checked = selectedChapterIds.includes(c.id);
                  return (
                    <label
                      key={c.id}
                      className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs cursor-pointer hover:bg-white dark:hover:bg-slate-800"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedChapterIds((prev) =>
                            checked ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                          )
                        }
                        className="rounded border-slate-300"
                      />
                      <span className="text-[10px] font-semibold uppercase text-slate-400 w-16 shrink-0">
                        {c.subject.slice(0, 4)}
                      </span>
                      <span className="truncate text-slate-800 dark:text-slate-200">{c.title}</span>
                    </label>
                  );
                })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Question Count
            </label>
            <input
              type="number"
              min={1}
              max={180}
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value))}
              className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Duration (mins)
            </label>
            <input
              type="number"
              min={1}
              max={300}
              value={durationMin}
              onChange={(e) => setDurationMin(Number(e.target.value))}
              className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Start (IST)
            </label>
            <input
              type="datetime-local"
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              End (IST)
            </label>
            <input
              type="datetime-local"
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-xs"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
            Syllabus Details (optional)
          </label>
          <textarea
            rows={2}
            value={syllabusSummary}
            onChange={(e) => setSyllabusSummary(e.target.value)}
            placeholder="Physics: Kinematics & NLM | Chemistry: Mole Concept | Biology: Cell & Biomolecules"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs"
          />
        </div>

        <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={isPublished}
            onChange={(e) => setIsPublished(e.target.checked)}
            className="rounded border-slate-300"
          />
          Publish immediately to students
        </label>

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white px-4 py-2 text-xs font-semibold"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Schedule Live Test
        </button>
      </form>

      {/* Existing Scheduled Tests */}
      <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-5 space-y-3">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          Scheduled Tests ({tests.length})
        </h2>

        {notifyToast && (
          <div
            className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
              notifyToast.type === 'ok'
                ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
            }`}
          >
            {notifyToast.text}
          </div>
        )}

        {confirmNotifyTest && (
          <div className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/30 p-3.5 space-y-3">
            <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
              Send announcement for <strong>{confirmNotifyTest.title}</strong> to all registered emails (and optional mobile number below):
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="tel"
                value={notifyMobile}
                onChange={(e) => setNotifyMobile(e.target.value)}
                placeholder="Optional Mobile No(s): e.g. 9876543210, 9123456789"
                className="flex-1 min-w-[210px] min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
              />
              <button
                type="button"
                onClick={() => setConfirmNotifyTest(null)}
                className="min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleSendAnnouncement(confirmNotifyTest)}
                className="min-h-[36px] rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-1.5 text-xs font-semibold"
              >
                Confirm &amp; Send
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="space-y-2 animate-pulse">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800/60" />
            ))}
          </div>
        ) : tests.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
            No scheduled live tests yet. Use the form on the left to create one.
          </p>
        ) : (
          <div className="space-y-2.5">
            {tests.map((t) => (
              <div
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                    {t.title}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                    <Calendar className="h-3 w-3" />
                    {new Intl.DateTimeFormat('en-IN', {
                      timeZone: 'Asia/Kolkata',
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    }).format(new Date(t.starts_at))}{' '}
                    IST • {t.question_count} Qs
                  </p>
                  {t.notified_at && (
                    <p className="mt-1 inline-flex items-center gap-1 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 text-[10px] font-semibold">
                      <CheckCircle2 className="h-3 w-3" />
                      Notified on{' '}
                      {new Intl.DateTimeFormat('en-IN', {
                        timeZone: 'Asia/Kolkata',
                        month: 'short',
                        day: 'numeric',
                      }).format(new Date(t.notified_at))}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {t.is_published && (
                    <button
                      type="button"
                      onClick={() => setConfirmNotifyTest(t)}
                      disabled={sendingNotifyId === t.id}
                      className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300 px-2.5 py-1 text-[11px] font-semibold hover:bg-indigo-100 dark:hover:bg-indigo-950/50 disabled:opacity-60"
                      title="Email announcement to all registered students"
                    >
                      {sendingNotifyId === t.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Mail className="h-3 w-3" />
                      )}
                      Email All Students
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => togglePublish(t)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                      t.is_published
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {t.is_published ? 'Published' : 'Draft'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(t.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                    title="Delete scheduled test"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Flagged Attempts Review */}
        {flaggedAttempts.length > 0 && (
          <div className="pt-4 mt-4 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300 px-2.5 py-0.5 text-[11px] font-bold">
                <ShieldAlert className="h-3.5 w-3.5" />
                Flagged Attempts ({flaggedAttempts.length})
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Excluded from All-India Leaderboard
              </span>
            </div>
            <div className="space-y-2">
              {flaggedAttempts.slice(0, 10).map((f) => (
                <div
                  key={f.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200/70 dark:border-rose-900/50 bg-rose-50/40 dark:bg-rose-950/20 px-3.5 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {f.profiles?.full_name || 'Student'} ({f.profiles?.email || '—'})
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {f.title} • {f.score}/{f.max_score}
                    </p>
                  </div>
                  <span className="rounded-md bg-rose-600 text-white px-2 py-0.5 text-[10px] font-bold tabular-nums shrink-0">
                    {f.violation_count} Violations
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
