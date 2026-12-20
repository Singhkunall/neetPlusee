'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  BookOpen,
  HelpCircle,
  ImagePlus,
  LogOut,
  Menu,
  Moon,
  Radio,
  ShieldCheck,
  Sun,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '@/lib/store';
import { cn } from '@/lib/utils';

const ADMIN_NAV = [
  { tab: 'users', label: 'Students & Proctoring', icon: Users },
  { tab: 'live-tests', label: 'Live Tests & Scheduler', icon: Radio },
  { tab: 'chapters', label: 'Chapters & Notes', icon: BookOpen },
  { tab: 'questions', label: 'Question Bank', icon: HelpCircle },
  { tab: 'diagrams', label: 'Diagram Uploader', icon: ImagePlus },
  { tab: 'import', label: 'JSON Bulk Import', icon: Upload },
] as const;

export function AdminShell({
  adminName,
  children,
}: {
  adminName: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { state, toggleTheme, signOut } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);

  const currentTab = searchParams.get('tab') || (pathname.startsWith('/admin/users') ? 'users' : 'users');

  const handleSignOut = async () => {
    await signOut();
    router.push('/login');
    router.refresh();
  };

  const navContent = (
    <div className="flex flex-col h-full">
      {/* Brand Header */}
      <div className="h-16 px-4 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between">
        <Link href="/admin?tab=users" className="flex items-center gap-2.5" onClick={() => setMobileOpen(false)}>
          <div className="h-8 w-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold tracking-tight text-sm text-slate-900 dark:text-white">
                NEETPulse
              </span>
              <span className="rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider">
                ADMIN
              </span>
            </div>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">
              Operations Portal
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="md:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          aria-label="Close admin menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Admin Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          Management
        </p>
        {ADMIN_NAV.map((item) => {
          const Icon = item.icon;
          const isActive =
            (item.tab === 'users' && pathname.startsWith('/admin/users')) ||
            (pathname === '/admin' && currentTab === item.tab);

          return (
            <Link
              key={item.tab}
              href={`/admin?tab=${item.tab}`}
              onClick={() => setMobileOpen(false)}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="p-3 border-t border-slate-200/80 dark:border-slate-800/80 space-y-2">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Switch to Student View
        </Link>

        <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-slate-800/40 px-3 py-2 border border-slate-200/60 dark:border-slate-800">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {adminName}
            </p>
            <p className="text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold">
              Administrator
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-200/70 dark:hover:bg-slate-700/60 shrink-0"
            title="Sign Out"
            aria-label="Sign Out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#F8FAFC] dark:bg-[#0B0F19]">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-col w-64 shrink-0 border-r border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] sticky top-0 h-screen">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden flex bg-slate-950/60 backdrop-blur-xs"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="w-72 max-w-[85vw] h-full bg-white dark:bg-[#111827] border-r border-slate-200 dark:border-slate-800 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 border-b border-slate-200/80 dark:border-slate-800/80 bg-[#F8FAFC]/85 dark:bg-[#0B0F19]/85 backdrop-blur-md px-4 md:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="md:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200"
              aria-label="Open admin navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              NEETPulse Admin Portal
            </span>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            aria-label="Toggle theme"
          >
            {state.theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </header>

        <main className="flex-1 px-4 md:px-8 py-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
