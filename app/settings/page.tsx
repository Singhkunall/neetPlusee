'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  User,
  Lock,
  LogOut,
  Save,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useStore } from '@/lib/store';
import { evaluatePasswordStrength, mapAuthError } from '@/lib/auth-errors';
import type { StudentClass, SubjectId, TargetYear } from '@/types/neet';

export default function SettingsPage() {
  const router = useRouter();
  const { state, userId, signOut, refreshFromSupabase } = useStore();

  const [fullName, setFullName] = useState(state.user?.name ?? '');
  const [studentClass, setStudentClass] = useState<StudentClass>(
    state.user?.studentClass ?? 'Class 12'
  );
  const [targetYear, setTargetYear] = useState<TargetYear>(state.user?.targetYear ?? 'NEET 2027');
  const [targetScore, setTargetScore] = useState<string>(state.user?.targetScore ?? '650+');
  const [focusSubject, setFocusSubject] = useState<SubjectId>(
    state.user?.focusSubject ?? 'biology'
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (state.user) {
      setFullName(state.user.name);
      setStudentClass(state.user.studentClass);
      setTargetYear(state.user.targetYear);
      setTargetScore(state.user.targetScore);
      setFocusSubject(state.user.focusSubject);
    }
  }, [state.user]);

  const strength = evaluatePasswordStrength(newPassword);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    if (!userId) return;

    const supabase = createClient();
    if (!supabase) return;

    setSavingProfile(true);
    try {
      const targetDate = targetYear === 'NEET 2028' ? '2028-05-07' : targetYear === 'NEET 2029' ? '2029-05-06' : '2027-05-02';
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: fullName.trim() || 'NEET Aspirant',
          student_class: studentClass,
          target_year: targetYear,
          target_score: targetScore.trim() || '650+',
          focus_subject: focusSubject,
          target_exam_date: targetDate,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId);

      if (error) {
        setProfileMsg({ type: 'err', text: error.message });
        return;
      }

      await refreshFromSupabase();
      setProfileMsg({ type: 'ok', text: 'Profile and study preferences updated.' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    if (newPassword.length < 8) {
      setPwMsg({ type: 'err', text: 'New password must be at least 8 characters long.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwMsg({ type: 'err', text: 'Passwords do not match.' });
      return;
    }

    const supabase = createClient();
    if (!supabase) return;

    setSavingPw(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setPwMsg({ type: 'err', text: mapAuthError(error.message) });
        return;
      }
      setNewPassword('');
      setConfirmPassword('');
      setPwMsg({ type: 'ok', text: 'Password updated successfully.' });
    } finally {
      setSavingPw(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    router.push('/login');
    router.refresh();
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <span className="inline-block rounded-full bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 px-3 py-1 text-[11px] font-semibold">
          Account &amp; Security
        </span>
        <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Manage your NEET preparation profile, password, and session.
        </p>
      </div>

      {/* Study Profile Card */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-6 space-y-5"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
          <User className="h-4 w-4 text-indigo-500" />
          Profile &amp; NEET Preferences
        </div>

        {profileMsg && (
          <div
            className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
              profileMsg.type === 'ok'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
            }`}
          >
            {profileMsg.type === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{profileMsg.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <label className="space-y-1.5">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Full Name</span>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full min-h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 text-sm"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Current Stage</span>
            <select
              value={studentClass}
              onChange={(e) => setStudentClass(e.target.value as StudentClass)}
              className="w-full min-h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 text-sm"
            >
              <option value="Class 11">Class 11</option>
              <option value="Class 12">Class 12</option>
              <option value="Dropper">Dropper</option>
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Target Exam</span>
            <select
              value={targetYear}
              onChange={(e) => setTargetYear(e.target.value as TargetYear)}
              className="w-full min-h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 text-sm"
            >
              <option value="NEET 2027">NEET 2027</option>
              <option value="NEET 2028">NEET 2028</option>
              <option value="NEET 2029">NEET 2029</option>
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Target Score</span>
            <input
              type="text"
              value={targetScore}
              onChange={(e) => setTargetScore(e.target.value)}
              placeholder="e.g. 650+ or 680+"
              className="w-full min-h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 text-sm"
            />
          </label>

          <label className="space-y-1.5 sm:col-span-2">
            <span className="font-semibold text-slate-700 dark:text-slate-300">Focus Subject</span>
            <select
              value={focusSubject}
              onChange={(e) => setFocusSubject(e.target.value as SubjectId)}
              className="w-full min-h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 text-sm"
            >
              <option value="biology">Biology (360 Marks)</option>
              <option value="chemistry">Chemistry (180 Marks)</option>
              <option value="physics">Physics (180 Marks)</option>
            </select>
          </label>
        </div>

        <button
          type="submit"
          disabled={savingProfile}
          className="min-h-11 inline-flex items-center gap-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-5 py-2.5 text-xs font-semibold hover:opacity-90 disabled:opacity-60"
        >
          {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {savingProfile ? 'Saving...' : 'Save Preferences'}
        </button>
      </form>

      {/* Security / Change Password Card */}
      <form
        onSubmit={handleUpdatePassword}
        className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] p-6 space-y-5"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
          <Lock className="h-4 w-4 text-emerald-500" />
          Change Password
        </div>

        {pwMsg && (
          <div
            className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
              pwMsg.type === 'ok'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
            }`}
          >
            {pwMsg.type === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{pwMsg.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="space-y-1.5">
            <label className="font-semibold text-slate-700 dark:text-slate-300">
              New Password
            </label>
            <div className="relative">
              <input
                type={showPw ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min. 8 characters"
                className="w-full min-h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 pl-3.5 pr-10 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {newPassword.length > 0 && (
              <div className="grid grid-cols-4 gap-1 pt-1">
                {[1, 2, 3, 4].map((bar) => (
                  <div
                    key={bar}
                    className={`h-1 rounded-full ${
                      strength.score >= bar ? strength.barColor : 'bg-slate-200 dark:bg-slate-800'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="font-semibold text-slate-700 dark:text-slate-300">
              Confirm Password
            </label>
            <input
              type={showPw ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="w-full min-h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={savingPw}
          className="min-h-11 inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-5 py-2.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-60"
        >
          {savingPw ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
          {savingPw ? 'Updating...' : 'Update Password'}
        </button>
      </form>

      {/* Sign Out Card */}
      <div className="rounded-2xl border border-rose-500/25 bg-white dark:bg-[#111827] p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Sign Out</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            End your current session on this device.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="min-h-11 inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-5 py-2.5 text-xs font-semibold"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );
}
