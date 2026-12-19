# NEETPulse — UI Review & QA Handoff Guide

Share this document with any **UI/UX Designer, Frontend Engineer, or QA Reviewer** who needs to inspect, test, or polish the application.

---

## 1. Quick Start (How to Run & Inspect Locally)

| Action | Command | URL / Output |
| :--- | :--- | :--- |
| **Start Dev Server** | `npm run dev` | `http://localhost:3000` |
| **Production Build & Serve** | `npm run build && npx next start -p 3000` | `http://localhost:3000` |
| **Validate All Chapter JSONs & Figures** | `npm run validate` | Checks schema + `public/figures/*.png` existence |
| **Type Check** | `npx tsc --noEmit` | Verifies TypeScript types |
| **Visual Figure Contact Sheet** | Open in browser | `http://localhost:3000/figures-preview.html` |

---

## 2. Routes & Screens Checklist (What to Open & Test)

### A. Global Shell & Navigation (`components/AppShell.tsx`, `components/CommandSearch.tsx`)
- [ ] **Desktop Sidebar (`md+`):** Verify expand/collapse toggle (`w-64` ↔ `w-[72px]`), active route highlighting, and live **Mistake Notebook** badge count.
- [ ] **Mobile Bottom Bar (`< md`):** Verify fixed bottom nav (`Home`, `Subjects`, `Mocks`, `Mistakes`) and confirm `pb-24` prevents content overlap at the bottom of pages.
- [ ] **Theme Switcher:** Toggle Light (`#FAFAFA`) ↔ Dark (`#0F172A`) mode and refresh to confirm `localStorage` persistence.
- [ ] **Global Command Search:** Press `Ctrl + K` / `Cmd + K` (or click the search bar) and search terms like `Krebs`, `ECG`, `Sarcomere`, or `Nephron`.

### B. Student Dashboard (`/` — `app/page.tsx`)
- [ ] **NEET Countdown:** Click the edit icon next to the target exam date, change the date, and confirm days remaining updates.
- [ ] **6 Syllabus Progress Rings (`components/ProgressRing.tsx`):** Verify Botany, Zoology, Physical Chem, Inorganic Chem, Organic Chem, and Physics rings render cleanly and link to filtered subject views.
- [ ] **Resume Learning:** Open any chapter tab, return to `/`, and verify the 1-click resume card jumps back to that chapter/tab.
- [ ] **Weak Chapter Detector:** Complete a quiz with `< 60%` accuracy and verify the chapter appears under weak chapters.

### C. Subjects & Syllabus (`/subjects` & `/subjects/[subject]`)
- [ ] **Overview (`/subjects`):** Check Biology (50%), Chemistry (25%), and Physics (25%) cards.
- [ ] **Chapter Explorer (`/subjects/biology`, `/subjects/chemistry`, `/subjects/physics`):**
  - Test **Class 11 / Class 12 / All** filter.
  - Test **Sub-part** filter (e.g., `Botany` vs `Zoology`).
  - Verify completed badge updates when chapters are marked complete.

### D. Chapter Workspace (`/subjects/[subject]/[slug]` — `app/subjects/[subject]/[slug]/page.tsx`)
Recommended test chapters with rich figures, tables, and KaTeX:
- `http://localhost:3000/subjects/biology/animal-kingdom` (24 figures + Tables 4.1 & 4.2)
- `http://localhost:3000/subjects/biology/breathing-and-exchange-of-gases` (5 figures + Respiratory Volumes & Table 14.1)
- `http://localhost:3000/subjects/biology/locomotion-and-movement` (10 figures)

Check all **4 tabs** inside the sticky header:
1. **Tab 1 — Study Materials (`components/chapter/StudyTab.tsx`):**
   - [ ] Collapsible section accordions + Bookmark section button.
   - [ ] **Markdown & Math (`components/RichMarkdown.tsx`):** Verify no raw `*italics*` or `***` leaks; scientific names are italicised; `Examples:` sub-lines are cleanly separated; KaTeX/mhchem equations (`$\ce{...}$`) render crisply.
   - [ ] **Tables:** Verify GFM Markdown tables (e.g., Table 4.1, 4.2, 14.1, 15.1) scroll horizontally (`overflow-x-auto`) on mobile without breaking page layout.
   - [ ] **NCERT Highlight Boxes:** Gold callout boxes with NCERT page references.
   - [ ] **Inline Figure Lightbox (`components/chapter/FigureLightbox.tsx`):** Click any `(Fig X.Y)` pill inside the notes or any diagram card in Quick Reference to verify the zoomable modal opens with the crisp cropped PNG.
   - [ ] **Toolbar Actions:** Test `Mark as Revised` and `Print / Export PDF` (`@media print` hides sidebar/header/buttons).
2. **Tab 2 — PYQs (`components/chapter/PyqsTab.tsx`):**
   - [ ] Dynamic tab label shows actual year range & count (e.g., `PYQs (2019–2024 · 6)`).
   - [ ] Filter by Year, Difficulty, and Question Format (`Standard MCQ`, `Assertion-Reason`, `Statement I & II`, etc.).
   - [ ] Select an option for instant green/red feedback, expand **"View Step-by-Step Solution"**, and click `BookmarkPlus` to send a question to Mistake Notebook.
3. **Tab 3 — Quiz & Mocks (`components/chapter/QuizTab.tsx` & `components/QuizEngine.tsx`):**
   - [ ] Verify 15 / 30 / 45 Q buttons disable when a chapter has fewer unique questions than that count.
   - [ ] Start a 15Q timed quiz and test **Clear Response**, **Mark for Review & Next**, **Save & Next**, and the color-coded **Question Palette**.
   - [ ] Submit and verify the **Post-Test Analytics Screen** (Score `+4/-1`, Accuracy %, breakdown, and **"Show Only Incorrect"** filter).
4. **Tab 4 — Practice Sets (`components/chapter/PracticeTab.tsx`):**
   - [ ] Filter by Level 1, Level 2, Level 3.
   - [ ] Answer a question incorrectly and verify it is automatically added to `/mistakes`.

### E. Full-Length NEET Mock (`/mocks` — `app/mocks/page.tsx`)
- [ ] Launch the 180-question / 180-minute / 720-mark NTA CBT mock and verify subject sections and palette navigation.

### F. Mistake Notebook (`/mistakes` — `app/mistakes/page.tsx`)
- [ ] Filter by Biology / Chemistry / Physics.
- [ ] Click **"Re-attempt Mistakes as a Custom Quiz"**, answer a question correctly twice in a row across re-attempts, and verify it auto-removes.

---

## 3. Where to Edit UI Components (File Map for Developers/Designers)

| Area | File Path |
| :--- | :--- |
| Global CSS, Theme Vars & Print Rules | `app/globals.css` |
| Root Layout & Fonts | `app/layout.tsx` |
| Sidebar, Top Bar & Mobile Nav | `components/AppShell.tsx` |
| Subject Colors & Labels | `lib/utils.ts` (`SUBJECT_THEMES`, `SUBPART_LABELS`) |
| Markdown, Tables & `(Fig X.Y)` Pills | `components/RichMarkdown.tsx` |
| Inline/Display KaTeX & Chemistry | `components/MathText.tsx` |
| Study Notes & Quick Ref | `components/chapter/StudyTab.tsx` |
| Figure Cards & Zoom Lightbox | `components/chapter/NcertFigureSvg.tsx`, `components/chapter/FigureLightbox.tsx` |
| CBT Exam & Analytics UI | `components/QuizEngine.tsx` |
| LocalStorage State & Actions | `lib/store.tsx` |
