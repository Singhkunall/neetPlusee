'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  BookOpen,
  ClipboardCheck,
  BookmarkX,
  Search,
  Sun,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Dna,
  Atom,
  FlaskConical,
  GraduationCap,
  LogOut,
  LogIn,
  ChevronRight,
  ShieldCheck,
  BarChart3,
  Settings,
  Bookmark,
  Trophy,
} from 'lucide-react';
import { useStore } from '@/lib/store';
import { CommandSearch } from '@/components/CommandSearch';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { href: '/', label: 'Overview', mobileLabel: 'Home', icon: LayoutDashboard },
  { href: '/subjects', label: 'Subjects', mobileLabel: 'Subjects', icon: BookOpen },
  { href: '/mocks', label: 'Full Mocks', mobileLabel: 'Mocks', icon: ClipboardCheck },
  { href: '/mistakes', label: 'Mistake Notebook', mobileLabel: 'Mistakes', icon: BookmarkX },
  { href: '/records', label: 'Records & Analytics', mobileLabel: 'Records', icon: BarChart3 },
];

const SUBJECT_LINKS = [
  { href: '/subjects/biology', label: 'Biology (50%)', icon: Dna, dot: 'bg-emerald-500' },
  { href: '/subjects/chemistry', label: 'Chemistry (25%)', icon: FlaskConical, dot: 'bg-indigo-500' },
  { href: '/subjects/physics', label: 'Physics (25%)', icon: Atom, dot: 'bg-amber-500' },
];

const AUTH_ROUTES = ['/register', '/login', '/onboarding', '/forgot-password', '/update-password'];

function formatSegment(seg: string): string {
  return seg
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { state, hydrated, zenMode, toggleTheme, signOut } = useStore();

  const handleSignOut = async () => {
    await signOut();
    router.push('/login');
    router.refresh();
  };
  const [collapsed, setCollapsed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isAuthRoute = AUTH_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`));
  const isAdminRoute = pathname.startsWith('/admin');
  const mistakeCount = mounted && hydrated ? Object.keys(state.mistakes).length : 0;

  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (isAuthRoute) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAuthRoute]);

  const breadcrumbs = useMemo(() => {
    if (!pathname || pathname === '/') return [{ label: 'Overview', href: '/' }];
    const parts = pathname.split('/').filter(Boolean);
    const crumbs: { label: string; href: string }[] = [];
    let acc = '';
    for (const part of parts) {
      acc += `/${part}`;
      const label =
        part === 'mocks'
          ? 'Full Mocks'
          : part === 'mistakes'
          ? 'Mistake Notebook'
          : formatSegment(part);
      crumbs.push({ label, href: acc });
    }
    return crumbs;
  }, [pathname]);

  if (isAuthRoute || isAdminRoute) {
    return <>{children}</>;
  }

  const user = mounted && hydrated && state.user?.isAuthenticated ? state.user : null;
  const userInitial = user?.name?.trim()?.charAt(0)?.toUpperCase() || 'N';

  return (
    <div className="min-h-screen flex flex-col md:flex-row overflow-x-hidden bg-[#F8FAFC] dark:bg-[#0B0F19]">
      {/* Desktop (w-64 <-> w-[72px]) & Tablet (72px icon rail) Sidebar */}
      <aside
        className={cn(
          'hidden flex-col shrink-0 border-r border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#111827] transition-all duration-200 sticky top-0 h-screen',
          zenMode ? 'md:hidden' : 'md:flex',
          collapsed ? 'w-[72px]' : 'w-[72px] lg:w-64'
        )}
      >
        {/* Brand + Collapse Toggle */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-slate-200/80 dark:border-slate-800/80">
          <Link
            href="/"
            className={cn('flex items-center gap-2.5', collapsed ? 'mx-auto' : 'mx-auto lg:mx-0')}
            title="NEETPulse Home"
          >
            <div className="h-8 w-8 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 flex items-center justify-center shrink-0">
              <GraduationCap className="h-4 w-4" />
            </div>
            {!collapsed && (
              <div className="hidden lg:block">
                <span className="font-bold tracking-tight text-sm block leading-none text-slate-900 dark:text-white">
                  NEETPulse
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">UG Prep Studio</span>
              </div>
            )}
          </Link>

          <button
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>

        {/* Grouped Navigation */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {!collapsed && (
            <p className="hidden lg:block px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Workspace
            </p>
          )}
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={item.label}
                className={cn(
                  'relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                  collapsed ? 'justify-center' : 'justify-center lg:justify-start',
                  active
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="hidden lg:inline flex-1 truncate">{item.label}</span>}
                {item.href === '/mistakes' && mistakeCount > 0 && (
                  <span
                    className={cn(
                      'rounded-full bg-rose-500 text-white text-[10px] font-bold',
                      collapsed
                        ? 'absolute top-1.5 right-1.5 h-2 w-2 p-0'
                        : 'lg:bg-rose-500/15 lg:text-rose-600 lg:dark:text-rose-400 lg:px-2 lg:py-0.5 lg:text-[11px] absolute top-1.5 right-1.5 h-2 w-2 lg:static lg:h-auto lg:w-auto'
                    )}
                  >
                    <span className={cn(collapsed ? 'hidden' : 'hidden lg:inline')}>{mistakeCount}</span>
                  </span>
                )}
              </Link>
            );
          })}

          <div className="pt-4 pb-1">
            {!collapsed && (
              <p className="hidden lg:block px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Subjects
              </p>
            )}
            <div className="space-y-1">
              {SUBJECT_LINKS.map((sub) => {
                const Icon = sub.icon;
                const active = pathname.startsWith(sub.href);
                return (
                  <Link
                    key={sub.href}
                    href={sub.href}
                    title={sub.label}
                    className={cn(
                      'flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors',
                      collapsed ? 'justify-center' : 'justify-center lg:justify-start',
                      active
                        ? 'bg-slate-100 dark:bg-slate-800 font-semibold text-slate-900 dark:text-slate-100'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/50'
                    )}
                  >
                    <span className={cn('h-2 w-2 rounded-full shrink-0 hidden lg:inline-block', collapsed && 'lg:hidden', sub.dot)} />
                    <Icon className={cn('h-4 w-4 shrink-0', !collapsed && 'lg:hidden')} />
                    {!collapsed && <span className="hidden lg:inline truncate">{sub.label}</span>}
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="pt-3 space-y-1">
            <Link
              href="/leaderboard"
              title="Leaderboard"
              className={cn(
                'flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                collapsed ? 'justify-center' : 'justify-center lg:justify-start',
                pathname.startsWith('/leaderboard')
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
              )}
            >
              <Trophy className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="hidden lg:inline truncate">Leaderboard</span>}
            </Link>
            <Link
              href="/bookmarks"
              title="Bookmarked Notes"
              className={cn(
                'flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                collapsed ? 'justify-center' : 'justify-center lg:justify-start',
                pathname.startsWith('/bookmarks')
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
              )}
            >
              <Bookmark className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="hidden lg:inline truncate">Bookmarks</span>}
            </Link>
            <Link
              href="/settings"
              title="Settings"
              className={cn(
                'flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                collapsed ? 'justify-center' : 'justify-center lg:justify-start',
                pathname.startsWith('/settings')
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
              )}
            >
              <Settings className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="hidden lg:inline truncate">Settings</span>}
            </Link>
          </div>

          {user?.role === 'admin' && (
            <div className="pt-4">
              {!collapsed && (
                <p className="hidden lg:block px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Admin
                </p>
              )}
              <Link
                href="/admin"
                title="Admin CMS"
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                  collapsed ? 'justify-center' : 'justify-center lg:justify-start',
                  pathname.startsWith('/admin')
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                )}
              >
                <ShieldCheck className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="hidden lg:inline truncate">Admin CMS</span>}
              </Link>
            </div>
          )}
        </nav>

        {/* Compact Bottom User Profile Card */}
        <div className="p-3 border-t border-slate-200/80 dark:border-slate-800/80">
          {!mounted || !hydrated ? (
            <div className="h-12 rounded-xl bg-slate-100/70 dark:bg-slate-800/40 animate-pulse" />
          ) : user ? (
            <div
              className={cn(
                'flex items-center gap-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2 border border-slate-200/60 dark:border-slate-700/50',
                collapsed ? 'justify-center' : 'justify-center lg:justify-between'
              )}
            >
              <div
                className="h-8 w-8 rounded-lg bg-indigo-600 text-white font-bold text-xs flex items-center justify-center shrink-0"
                title={`${user.name} • ${user.targetYear}`}
              >
                {userInitial}
              </div>
              {!collapsed && (
                <>
                  <div className="hidden lg:block min-w-0 flex-1">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {user.name}
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      {user.targetYear} • {user.studentClass}
                    </p>
                  </div>
                  <button
                    onClick={handleSignOut}
                    className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-200/70 dark:hover:bg-slate-700/60 shrink-0"
                    title="Sign Out"
                    aria-label="Sign Out"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </div>
          ) : (
            <Link
              href="/login"
              title="Sign In / Register"
              className={cn(
                'flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50/70 dark:bg-indigo-950/30 hover:bg-indigo-100/70 dark:hover:bg-indigo-950/50 transition-colors',
                collapsed ? 'justify-center' : 'justify-center lg:justify-start'
              )}
            >
              <LogIn className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="hidden lg:inline">Sign In / Register</span>}
            </Link>
          )}
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        {/* Top Utility Bar */}
        <header className="sticky top-0 z-30 h-16 border-b border-slate-200/80 dark:border-slate-800/80 bg-[#F8FAFC]/85 dark:bg-[#0B0F19]/85 backdrop-blur-md px-4 md:px-8 flex items-center justify-between gap-3">
          {/* Mobile Brand (< md) */}
          <Link href="/" className="flex items-center gap-2 md:hidden shrink-0">
            <div className="h-8 w-8 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 flex items-center justify-center">
              <GraduationCap className="h-4 w-4" />
            </div>
            <span className="font-bold tracking-tight text-sm text-slate-900 dark:text-white">
              NEETPulse
            </span>
          </Link>

          {/* Desktop/Tablet Breadcrumbs (Left) */}
          <nav aria-label="Breadcrumb" className="hidden md:flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 min-w-0 shrink-0">
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <React.Fragment key={crumb.href}>
                  {idx > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />}
                  {isLast ? (
                    <span className="font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[180px]">
                      {crumb.label}
                    </span>
                  ) : (
                    <Link href={crumb.href} className="hover:text-slate-900 dark:hover:text-slate-200 truncate">
                      {crumb.label}
                    </Link>
                  )}
                </React.Fragment>
              );
            })}
          </nav>

          {/* Center Search Trigger (Desktop/Tablet) */}
          <button
            onClick={() => setSearchOpen(true)}
            className="hidden md:flex items-center gap-2.5 flex-1 min-w-0 max-w-md mx-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-3.5 py-2 text-xs text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
          >
            <Search className="h-3.5 w-3.5 shrink-0" />
            <span className="flex-1 text-left truncate">Search chapters, formulas, PYQs...</span>
            <kbd className="inline-flex items-center gap-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-500 shrink-0">
              ⌘K
            </kbd>
          </button>

          {/* Right Controls (Mobile: Search icon + Theme + Avatar; Desktop/Tablet: Theme) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setSearchOpen(true)}
              className="md:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-300"
              aria-label="Search"
            >
              <Search className="h-4 w-4" />
            </button>

            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              aria-label="Toggle theme"
              title="Toggle theme"
            >
              {mounted && state.theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            {user ? (
              <button
                onClick={handleSignOut}
                className="md:hidden h-8 w-8 rounded-xl bg-indigo-600 text-white font-bold text-xs flex items-center justify-center"
                title={`${user.name} (Tap to Sign Out)`}
                aria-label="Sign Out"
              >
                {userInitial}
              </button>
            ) : (
              <Link
                href="/login"
                className="md:hidden inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-2.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Sign In</span>
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 md:px-8 py-6 pb-24 max-w-7xl w-full mx-auto">{children}</main>
      </div>

      {/* Mobile Fixed 4-Item Bottom Nav Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200/80 dark:border-slate-800/80 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-md grid grid-cols-5 h-16">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex flex-col items-center justify-center gap-1 text-[11px] font-medium relative',
                active ? 'text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400'
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{item.mobileLabel}</span>
              {item.href === '/mistakes' && mistakeCount > 0 && (
                <span className="absolute top-2 right-6 h-2 w-2 rounded-full bg-rose-500" />
              )}
            </Link>
          );
        })}
      </nav>

      <CommandSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
