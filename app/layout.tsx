import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import 'katex/dist/katex.min.css';
import './globals.css';
import { StoreProvider } from '@/lib/store';
import { AppShell } from '@/components/AppShell';

export const metadata: Metadata = {
  title: 'NEETPulse — NEET (UG) Preparation Studio',
  description:
    'Distraction-free, NCERT-aligned NEET (UG) preparation platform for Class 11 & 12 Physics, Chemistry, and Biology with PYQs, CBT Mocks, and Mistake Notebook.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" suppressHydrationWarning className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#F8FAFC] text-slate-900 dark:bg-[#0B0F19] dark:text-slate-100">
        <StoreProvider>
          <Suspense fallback={<div className="min-h-screen" />}>
            <AppShell>{children}</AppShell>
          </Suspense>
        </StoreProvider>
      </body>
    </html>
  );
}
