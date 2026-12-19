# NEETPulse — Complete UI & Architecture Report

> **Platform:** NEETPulse (NEET UG Preparation Studio for Class 11 & 12)  
> **Stack:** Next.js `16.5.3` (App Router, Turbopack), React `19.3.1`, TypeScript, Tailwind CSS v4, Lucide React, KaTeX + `mhchem`, `react-markdown` + `remark-gfm` + `remark-math` + `rehype-katex`, Zod.

---

## 1. Design System & Theme Architecture

### Color Tokens & Surface Palette
Configured in `app/layout.tsx` and `app/globals.css`:
- **Light Mode:** Warm off-white background (`#FAFAFA`, `--background: #FAFAFA`) with dark slate text (`#0F172A`, `--foreground: #0F172A`) and crisp white (`#FFFFFF`) elevated cards (`border-slate-200`).
- **Dark Mode:** Deep slate background (`#0F172A`, `--background: #0F172A`) with light slate text (`#F1F5F9`) and `bg-slate-900` cards (`border-slate-800`). Controlled via Tailwind v4 `@custom-variant dark (&:where(.dark, .dark *));` and persisted in LocalStorage via `StoreProvider`.
- **Subject Color Coding (`SUBJECT_THEMES` in `lib/utils.ts`):**
  - **Biology:** Emerald / Teal (`#10B981`, `#14B8A6`)
  - **Chemistry:** Indigo / Violet / Purple (`#6366F1`, `#8B5CF6`, `#A855F7`)
  - **Physics:** Blue (`#3B82F6`)
- **Print Stylesheet (`@media print` in `app/globals.css`):** Automatically hides `aside`, `header`, `nav`, and `.no-print` elements, resets main padding/width, and forces `#ffffff` background with `#000000` text for clean PDF/paper export.

---

## 2. Global Navigation Shell (`components/AppShell.tsx`)

`AppShell` wraps all pages in `app/layout.tsx` inside `<StoreProvider>` and `<Suspense>`:

1. **Desktop Collapsible Sidebar (`hidden md:flex`):**
   - **Brand Header:** `NEETPulse` / `UG 2027 Studio` with `GraduationCap` icon and collapse/expand toggle (`w-64` ↔ `w-[72px]`).
   - **Primary Navigation (`NAV_ITEMS`):**
     - `Dashboard` (`/`)
     - `Subjects & Syllabus` (`/subjects`)
     - `Full NEET Mocks` (`/mocks`)
     - `Mistake Notebook` (`/mistakes`) — shows a live rose badge with the current count of tracked mistakes.
   - **Subject Quick Links (`SUBJECT_LINKS`):** Direct shortcuts to `Biology (50%)`, `Chemistry (25%)`, and `Physics (25%)` with subject-colored status dots.
2. **Top Utility Bar:**
   - **Global Command Search Trigger (`Ctrl + K` / `Cmd + K`):** Opens `CommandSearch` modal.
   - **Theme Toggle:** Switches between Light and Dark mode (`Sun` / `Moon`).
3. **Main Content Area:** Includes `pb-24` bottom padding so content never collides with mobile bottom navigation or floating controls.
4. **Mobile Bottom Navigation Bar (`md:hidden`):** Fixed bottom tab bar with `Home`, `Subjects`, `Mocks`, and `Mistakes`.

---

## 3. Global Search (`components/CommandSearch.tsx`)

- Triggered by clicking the top search bar or pressing `Ctrl+K` / `Cmd+K`.
- Fuzzy/instant search across all chapters, topics, formulas, named reactions, biological terms, and PYQs across Biology, Chemistry, and Physics.
- Clicking any result navigates directly to the target chapter or tab.

---

## 4. Pages & Routes (`app/`)

### A. Student Dashboard (`/` — `app/page.tsx`)
1. **NEET Countdown Widget:** Displays days remaining until `state.targetExamDate` with an inline date editor (`Edit3` button).
2. **Syllabus Progress Rings (`components/ProgressRing.tsx`):** 6 SVG progress rings showing completion percentage for:
   - Botany (`#10B981`)
   - Zoology (`#14B8A6`)
   - Physical Chem (`#6366F1`)
   - Inorganic Chem (`#8B5CF6`)
   - Organic Chem (`#A855F7`)
   - Physics (11 & 12) (`#3B82F6`)
   Each ring links directly to its filtered subject/sub-part view.
3. **Recent Activity / Resume Learning:** 1-click jump back to the last opened chapter and exact tab (`study`, `pyqs`, `quiz`, or `practice`).
4. **Weak Chapter Detector:** Automatically flags chapters where quiz accuracy falls below 60% and links to review them.

### B. Subjects & Syllabus Explorer (`/subjects` & `/subjects/[subject]`)
- `app/subjects/page.tsx`: Overview of Biology (50% / 90 Qs / 360 Marks), Chemistry (25% / 45 Qs / 180 Marks), and Physics (25% / 45 Qs / 180 Marks).
- `app/subjects/[subject]/page.tsx`: Filterable chapter list supporting:
  - **Class filter:** `All`, `Class 11`, `Class 12`
  - **Sub-part filter:** e.g. `Botany` / `Zoology` (Biology); `Physical` / `Inorganic` / `Organic` (Chemistry); `Class 11` / `Class 12` (Physics).
  - Displays completion status, weightage hints, estimated study hours, and content counts.

### C. Chapter Workspace (`/subjects/[subject]/[slug]` — `app/subjects/[subject]/[slug]/page.tsx`)
Sticky header (`sticky top-16 z-20`) with:
- **Breadcrumbs:** `Subjects > [Subject] > [Sub-Part] > [Chapter Title]`
- **Chapter Completion Toggle:** `Mark Chapter Complete` / `Completed` button persisted in LocalStorage.
- **4 Dedicated Interactive Tabs:**
  1. `Study Materials`
  2. `PYQs (<year range> · <count>)` — dynamically computed from the chapter's `pyqs` array
  3. `Quiz & Mocks`
  4. `Practice Sets`

### D. Full-Length NEET Mocks (`/mocks` — `app/mocks/page.tsx`)
- Launches an exact NTA-pattern CBT simulation via `QuizEngine`:
  - **180 compulsory MCQs** (45 Physics, 45 Chemistry, 45 Botany, 45 Zoology)
  - **180 minutes (3 hours)** countdown timer
  - **720 max marks** (`+4` correct, `-1` incorrect, `0` unattempted)
- Displays historical mock test attempts below the launch card.

### E. Mistake Notebook (`/mistakes` — `app/mistakes/page.tsx`)
- Lists all questions answered incorrectly in Quizzes/Practice Sets or manually flagged from PYQs.
- Filterable by subject (`All`, `Biology`, `Chemistry`, `Physics`).
- Expandable solution & NCERT page reference per entry, manual delete (`Trash2`), and a **"Re-attempt Mistakes as a Custom Quiz"** button that launches `QuizEngine` in `mistake-reattempt` mode.
- Answering a mistake correctly **twice in a row** automatically marks it mastered and removes it from the notebook.

---

## 5. Chapter Workspace Components (`components/chapter/`)

### Tab 1: `StudyTab.tsx` (NCERT-Focused Study Materials)
- **Action Toolbar:** Shows section count, `Mark as Revised` toggle, and `Print / Export PDF` (`window.print()`).
- **Collapsible Note Sections:** Each section has a bookmark toggle (`Bookmark`), collapse/expand header, and renders `section.content` via `<RichMarkdown />`.
- **NCERT Highlight Callout Boxes:** Gold-tinted highlight cards (`ncertHighlights`) flagging high-yield NEET traps, exceptions, and exact NCERT page references (`pageRef`).
- **Quick-Reference Sheets (`quickRef`):**
  - **Mnemonics** (topic, memory aid, breakdown)
  - **Formulas / Reactions Sheet** (KaTeX + `mhchem` equations with conditions/notes)
  - **Scientist & Year Table**
  - **One-Liner Pre-Exam Revision**
  - **Labeled NCERT Figures (`DiagramViewer.tsx`, `NcertFigureSvg.tsx`, `FigureLightbox.tsx`):** Displays high-resolution cropped PNG diagrams from `public/figures/` with key labels and NEET takeaways. Clicking any `(Fig X.Y)` badge inside the notes or any diagram card opens `FigureLightbox` (zoomable modal).

### Tab 2: `PyqsTab.tsx` (Previous Year Questions)
- **Filter Bar:** Filter by **Year** (`All Years` or individual NEET year), **Difficulty** (`Easy`, `Medium`, `Hard`), and **Question Format** (`Standard MCQ`, `Assertion-Reason`, `Statement I & II`, `Match the Following`, `Diagram-Based`).
- **Question Cards:** Interactive A/B/C/D selector with instant green/red feedback, `BookmarkPlus` button to save directly to the Mistake Notebook, and an expandable **"View Step-by-Step Solution & NCERT Reference"** accordion.

### Tab 3: `QuizTab.tsx` (Timed Chapter Quiz)
- Deduplicates questions across `quizPool`, `practicePool`, and `pyqs` into `uniquePool`.
- Offers **15**, **30**, or **45** question timed quizzes (1 minute per question), dynamically disabling counts that exceed `uniquePool.length`.
- Also provides a direct link to `/mocks` for full 720-mark simulations.

### Tab 4: `PracticeTab.tsx` (Untimed Leveled Practice)
- Filter pills for **All Levels**, **Level 1: NCERT Direct**, **Level 2: Conceptual & Numerical**, and **Level 3: NEET Rank Booster**.
- Instant feedback on option selection, detailed explanation with NCERT reference, and automatic logging of incorrect answers to the Mistake Notebook.

---

## 6. Shared Rendering & CBT Engines (`components/`)

- **`RichMarkdown.tsx`:** Uses `react-markdown`, `remark-gfm`, `remark-math`, and `rehype-katex` (`mhchem` enabled) to render clean GFM lists, bold/italic scientific names, responsive `overflow-x-auto` tables, and inline/display math/chemistry. Automatically turns `(Fig X.Y)` / `(Figure X.Y)` tokens into clickable pills that trigger `FigureLightbox`.
- **`MathText.tsx`:** Lightweight KaTeX + `mhchem` inline/display math renderer used inside question stems, options, explanations, and quick-reference cards.
- **`QuizEngine.tsx`:** Full CBT-style exam interface supporting `chapter`, `full-mock`, and `mistake-reattempt` modes:
  - Countdown timer, `+4 / -1 / 0` marking scheme.
  - Controls: **Clear Response**, **Mark for Review & Next**, **Save & Next**, and **Submit Test**.
  - Interactive **Question Palette** with color-coded statuses (Answered, Not Answered, Marked for Review, Not Visited).
  - **Post-Test Analytics:** Total score, accuracy %, attempted/wrong/unattempted breakdown, subject-wise score breakdown, average time per question, and full solution review with a **"Show Only Incorrect"** filter.

---

## 7. State, Data & Validation Architecture

- **Client Persistence (`lib/store.tsx`):** `StoreProvider` persists `completedChapters`, `revisedChapters`, `bookmarkedSections`, `mistakes`, `quizHistory`, `recentActivity`, `targetExamDate`, and `theme` to `localStorage`.
- **Modular Data (`data/` & `lib/syllabus.ts`):**
  - `data/biology/manifest.json` + 26 individual chapter JSON files in `data/biology/` (15 Botany, 11 Zoology), including all 18 Class 11 NCERT chapters (`kebo101.pdf`–`kebo118.pdf`) with 139 cropped figures in `public/figures/`.
  - `data/chemistry.json` (Physical, Inorganic, Organic) and `data/physics.json` (Class 11 & Class 12).
- **Automated Validation (`scripts/validate-data.ts` via `npm run validate`):** Uses Zod to validate every chapter JSON (4 options per question, `correctIndex` 0–3, unique question IDs, valid formats/levels) and verifies with `fs.existsSync` that every `quickRef.figures[].imagePath` exists on disk under `public/`.
