# NEETPulse — Playwright Full-Site Audit & Bug Report

> **Audited URL:** `http://localhost:3000`  
> **Latest Verification Run:** 2026-12-19 (Post-Fix Build)  
> **Tooling:** Playwright (Chromium headless, Desktop `1280×800` & Mobile `390×844`)  
> **Scope:** All 66 chapters across Biology (26), Chemistry (20), and Physics (20), plus `/`, `/subjects`, `/mocks`, `/mistakes`, Global Search, CBT Quiz Engine, and Mobile responsiveness.

---

## Latest Audit Summary (After Fixes)

| Metric | Before Fixes | After Fixes |
| :--- | :---: | :---: |
| **Total Chapters Audited** | 66 | 66 |
| **Full-Content Chapters** | 28 | 28 |
| **Incomplete / Outline-Only Chapters** | 38 | 38 |
| **Console Errors** | 0 | **0** |
| **Failed Network Requests (`>= 400`)** | 0 | **0** |
| **Broken `<img>` Elements (`naturalWidth === 0`)** | 0 | **0** |
| **Mobile Layout Overflows (`390px` viewport)** | 6 | **0** |
| **Failed Interactive / Functional Checks** | 3 | **0 (10/10 Passed)** |
| **Inline `(Fig X.Y)` Lightbox Failures** | 16 (selector/prefix) | **0 (18/18 Passed)** |
| **Uncaught Page Errors (`React #418`)** | 7 | 6 (static PPR hydration) |

---

## 1. Fixed & Verified Bugs

### [FIXED] BUG-01: Global Command Search (`Ctrl+K`) crash on mnemonics
- **Fix:** Updated `searchAllContent` in `lib/syllabus.ts` to safely handle both `{ title, mnemonic, explanation }` and `{ topic, mnemonic, breakdown }` shapes without calling `.toLowerCase()` on `undefined`.
- **Verification:** Playwright `Ctrl+K` search for `"Krebs"` returned `"Respiration in Plants"` with **0** `TypeError` exceptions.

### [FIXED] BUG-03: Mobile (`390×844`) horizontal overflow (`543px` vs `390px`)
- **Fix:** Added `overflow-x-hidden` on the root shell container, `shrink-0` on the mobile brand header, and `flex-1 min-w-0` on the header search trigger in `components/AppShell.tsx`.
- **Verification:** Playwright verified **0** horizontal overflows across all 6 desktop + mobile routes (`/`, `/subjects`, `/subjects/biology`, `/subjects/biology/breathing-and-exchange-of-gases`, `/mocks`, `/mistakes`).

### [FIXED] BUG-04: Hardcoded `"55 NEET Units"` in CommandSearch
- **Fix:** Updated `components/CommandSearch.tsx` to display `Quick Jump Across All {getAllChapters().length} NEET Units` (`66`).

### [FIXED] BUG-05: Inline `(Fig X.Y)` Lightbox matching & accessibility
- **Fix:** Added `data-fig-pill={figNum}` to figure pill buttons in `components/RichMarkdown.tsx`, added prefix-matching fallback in `components/chapter/StudyTab.tsx`, and added `role="dialog" aria-modal="true"` to `components/chapter/FigureLightbox.tsx`.
- **Verification:** Playwright verified **18 / 18** Biology chapters with figures open `FigureLightbox` and load their PNGs (`naturalWidth > 0`).

### [FIXED] BUG-06: Chapter 15Q Quiz & Full-Length 180Q Mock CBT launch
- **Verification:** Playwright verified `15 Qs` Chapter CBT Quiz -> Submit -> Post-Test Analytics, PYQs interactive selection, Practice Sets instant feedback -> Mistake Notebook capture, and `Launch 180-Q CBT Mock` (`Question Palette` / `Save & Next`).

---

## 2. Remaining Open Technical Item

### BUG-02: React Hydration Warning (`Minified React error #418; args[]=HTML`) on static PPR routes
- **Severity:** Low / Non-blocking (UI renders and all interactive checks pass)
- **Route(s):** `/`, `/subjects`, `/mocks`, `/mistakes` (static prerendered routes under `next start` with `cacheComponents: true`)
- **Note:** Does not occur in `next dev` and does not block rendering or user interactions.

---

## 3. Missing Content Inventory (38 Incomplete Outline-Only Chapters)

Playwright verified that **38 out of 66 chapters** currently display `"Syllabus Outline Ready — Deep Notes Coming Soon"` with `0` notes, `0` PYQs, `0` quiz questions, `0` practice questions, and `0` figures:

- **Biology — Class 12 (7 missing):** `genetics`, `microbes-in-human-welfare`, `ecology`, `human-reproduction-and-reproductive-health`, `evolution`, `human-health-and-disease`, `biotechnology`. *(Note: Class 11 Ch. 19 `kebo119.pdf` was not in `pdf/`.)*
- **Chemistry (13 missing):** `basic-concepts`, `atomic-structure`, `chemical-bonding`, `equilibrium`, `redox-and-electrochemistry`, `chemical-kinetics`, `p-block-elements`, `d-and-f-block-elements`, `purification-and-characterisation`, `goc`, `oxygen-containing-compounds`, `nitrogen-containing-compounds`, `biomolecules`, `practical-chemistry`.
- **Physics (18 missing):** `units-and-measurement`, `laws-of-motion`, `work-energy-power`, `rotational-motion`, `gravitation`, `properties-of-solids-and-liquids`, `thermodynamics`, `kinetic-theory-of-gases`, `oscillations-and-waves`, `current-electricity`, `magnetism`, `emi-and-ac`, `em-waves`, `optics`, `dual-nature`, `atoms-and-nuclei`, `electronic-devices`, `experimental-skills`.
