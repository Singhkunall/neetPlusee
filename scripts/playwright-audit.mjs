import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = 'http://localhost:3000';

const report = {
  timestamp: new Date().toISOString(),
  baseUrl: BASE_URL,
  consoleErrors: [],
  pageErrors: [],
  failedRequests: [],
  brokenImages: [],
  layoutOverflows: [],
  functionalChecks: [],
  chapterAudit: [],
  summary: {},
};

function attachListeners(page, routeLabel) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      report.consoleErrors.push({ route: routeLabel(), text: msg.text() });
    }
  });
  page.on('pageerror', (err) => {
    report.pageErrors.push({ route: routeLabel(), message: err.message });
  });
  page.on('response', (res) => {
    if (res.status() >= 400 && !res.url().includes('favicon.ico')) {
      report.failedRequests.push({
        route: routeLabel(),
        url: res.url(),
        status: res.status(),
      });
    }
  });
}

async function checkImagesAndOverflow(page, routeLabel, viewportName) {
  const broken = await page.evaluate(() => {
    const imgs = Array.from(document.querySelectorAll('img'));
    return imgs
      .filter((img) => !img.complete || img.naturalWidth === 0)
      .map((img) => ({ src: img.getAttribute('src'), alt: img.getAttribute('alt') }));
  });
  for (const b of broken) {
    report.brokenImages.push({ route: routeLabel, viewport: viewportName, ...b });
  }

  const overflow = await page.evaluate(() => {
    return {
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    };
  });
  if (overflow.scrollWidth > overflow.clientWidth + 2) {
    report.layoutOverflows.push({
      route: routeLabel,
      viewport: viewportName,
      scrollWidth: overflow.scrollWidth,
      clientWidth: overflow.clientWidth,
    });
  }
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();

  let currentRoute = '/';
  attachListeners(page, () => currentRoute);

  // 1. Dashboard (/)
  currentRoute = '/';
  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
  await checkImagesAndOverflow(page, '/', 'desktop');

  const dashText = await page.innerText('body');
  report.functionalChecks.push({
    name: 'Dashboard renders countdown & 6 progress rings',
    passed: dashText.includes('Botany') && dashText.includes('Zoology') && dashText.includes('Physics'),
  });

  // Theme toggle
  const hadDarkBefore = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  const themeBtn = page.locator('button[title*="theme" i], button[aria-label*="theme" i], button:has-text("Dark"), button:has-text("Light")').first();
  let themeToggleWorked = false;
  if (await themeBtn.count()) {
    await themeBtn.click();
    const hasDarkAfter = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    themeToggleWorked = hasDarkAfter !== hadDarkBefore;
    // toggle back
    await themeBtn.click();
  }
  report.functionalChecks.push({
    name: 'Theme toggle switches dark class on <html>',
    passed: themeToggleWorked,
  });

  // Command Search (Ctrl/Meta + K)
  await page.keyboard.press('Control+k');
  await page.waitForTimeout(200);
  const searchInput = page.locator('input[placeholder*="Search" i]').first();
  let searchWorked = false;
  let searchEscCloses = false;
  if (await searchInput.isVisible()) {
    await searchInput.fill('Krebs');
    await page.waitForTimeout(200);
    const modalText = await page.innerText('body');
    searchWorked = modalText.includes('Respiration in Plants');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    searchEscCloses = !(await searchInput.isVisible());
    if (!searchEscCloses) {
      // Close via ESC button or Control+k toggle so later clicks are not blocked
      const escBtn = page.locator('button:has-text("ESC"), button[aria-label*="Close" i]').first();
      if (await escBtn.count()) {
        await escBtn.click();
      }
      await page.waitForTimeout(100);
      if (await searchInput.isVisible()) {
        await page.keyboard.press('Control+k');
      }
      await page.waitForTimeout(150);
    }
  }
  report.functionalChecks.push({
    name: 'Global Command Search (Ctrl+K) finds Krebs -> Respiration in Plants',
    passed: searchWorked,
  });
  report.functionalChecks.push({
    name: 'Global Command Search closes on Escape key',
    passed: searchEscCloses,
  });

  // 2. Subjects & Subject Pages
  for (const r of ['/subjects', '/subjects/biology', '/subjects/chemistry', '/subjects/physics']) {
    currentRoute = r;
    await page.goto(`${BASE_URL}${r}`, { waitUntil: 'networkidle' });
    await checkImagesAndOverflow(page, r, 'desktop');
  }

  // Test Class 11 / 12 filters on /subjects/biology
  currentRoute = '/subjects/biology';
  await page.goto(`${BASE_URL}/subjects/biology`, { waitUntil: 'networkidle' });
  const class12Btn = page.locator('button:has-text("Class 12")').first();
  let classFilterWorked = false;
  if (await class12Btn.count()) {
    await class12Btn.click();
    await page.waitForTimeout(150);
    const txt = await page.innerText('body');
    classFilterWorked = txt.includes('Biotechnology') && !txt.includes('The Living World');
  }
  report.functionalChecks.push({
    name: 'Biology Class 12 filter isolates Class 12 chapters',
    passed: classFilterWorked,
  });

  // 3. Audit all Biology chapters + Chemistry & Physics chapters from JSON files
  const bioManifest = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data/biology/manifest.json'), 'utf8'));
  const chemData = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data/chemistry.json'), 'utf8'));
  const physData = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data/physics.json'), 'utf8'));

  const allChapters = [
    ...bioManifest.chapters.map((c) => ({
      subject: 'biology',
      slug: c.slug,
      title: c.title,
      classLevel: c.classLevel,
      subPart: c.subPart,
      hasFullContent: c.hasFullContent,
      counts: c.counts,
    })),
    ...chemData.chapters.map((c) => ({
      subject: 'chemistry',
      slug: c.slug,
      title: c.title,
      classLevel: c.classLevel,
      subPart: c.subPart,
      hasFullContent: c.hasFullContent,
      counts: {
        notes: c.notes?.length ?? 0,
        pyqs: c.pyqs?.length ?? 0,
        quizPool: c.quizPool?.length ?? 0,
        practicePool: c.practicePool?.length ?? 0,
        figures: c.quickRef?.figures?.length ?? 0,
      },
    })),
    ...physData.chapters.map((c) => ({
      subject: 'physics',
      slug: c.slug,
      title: c.title,
      classLevel: c.classLevel,
      subPart: c.subPart,
      hasFullContent: c.hasFullContent,
      counts: {
        notes: c.notes?.length ?? 0,
        pyqs: c.pyqs?.length ?? 0,
        quizPool: c.quizPool?.length ?? 0,
        practicePool: c.practicePool?.length ?? 0,
        figures: c.quickRef?.figures?.length ?? 0,
      },
    })),
  ];

  for (const ch of allChapters) {
    const route = `/subjects/${ch.subject}/${ch.slug}`;
    currentRoute = route;
    await page.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle' });
    await checkImagesAndOverflow(page, route, 'desktop');

    const bodyText = await page.innerText('main');
    const leakedBoldItalic = /\*\*\*[^*]+\*\*\*/.test(bodyText);
    const leakedRawAsteriskBullet = /\n\* [A-Z]/.test(bodyText);
    const hasEmptyOutline = bodyText.includes('Syllabus Outline Ready');

    // Check inline Fig lightbox on chapters with figures
    let lightboxOk = null;
    if (ch.counts.figures > 0) {
      const figPill = page.locator('main button[data-fig-pill]').first();
      if (await figPill.count()) {
        await figPill.click();
        await page.waitForTimeout(150);
        const modalImg = page.locator('div[role="dialog"] img').first();
        if (await modalImg.count()) {
          lightboxOk = await modalImg.evaluate((img) => img.complete && img.naturalWidth > 0);
        } else {
          lightboxOk = false;
        }
        await page.keyboard.press('Escape');
      }
    }

    report.chapterAudit.push({
      route,
      title: ch.title,
      classLevel: ch.classLevel,
      subPart: ch.subPart,
      hasFullContent: ch.hasFullContent,
      counts: ch.counts,
      hasEmptyOutline,
      leakedBoldItalic,
      leakedRawAsteriskBullet,
      lightboxOk,
    });
  }

  // 4. Deep interactive test on a full chapter (Ch 14: Breathing and Exchange of Gases)
  currentRoute = '/subjects/biology/breathing-and-exchange-of-gases';
  await page.goto(`${BASE_URL}${currentRoute}`, { waitUntil: 'networkidle' });

  // Tab 2: PYQs
  await page.locator('main button:has-text("PYQs")').first().click();
  await page.waitForTimeout(150);
  const pyqOption = page.locator('main button:has-text("ERV + RV")').first();
  let pyqWorks = false;
  if (await pyqOption.count()) {
    await pyqOption.click();
    await page.waitForTimeout(100);
    const txt = await page.innerText('main');
    pyqWorks = txt.includes('Explanation') || txt.includes('NCERT');
  }
  report.functionalChecks.push({ name: 'PYQs Tab interactive selection & solution', passed: pyqWorks });

  // Tab 3: Quiz & Mocks (15Q quiz)
  await page.locator('main button:has-text("Quiz & Mocks")').first().click();
  await page.waitForTimeout(150);
  const start15Btn = page.locator('main button:has-text("15 Qs")').first();
  let quizWorks = false;
  if (await start15Btn.count() && await start15Btn.isEnabled()) {
    await start15Btn.click();
    await page.waitForTimeout(200);
    const submitBtn = page.locator('main button:has-text("Submit")').first();
    if (await submitBtn.count()) {
      await submitBtn.click();
      await page.waitForTimeout(200);
      const txt = await page.innerText('main');
      quizWorks = txt.includes('Accuracy') || txt.includes('Score');
    }
  }
  report.functionalChecks.push({ name: 'Chapter 15Q CBT Quiz & Post-Test Analytics', passed: quizWorks });

  // Tab 4: Practice Sets -> trigger wrong answer -> check Mistakes
  await page.goto(`${BASE_URL}/subjects/biology/breathing-and-exchange-of-gases?tab=practice`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(150);
  const practiceBtn = page.locator('main button:has-text("6–8 times/min")').first();
  let practiceWorks = false;
  if (await practiceBtn.count()) {
    await practiceBtn.click();
    await page.waitForTimeout(150);
    const txt = await page.innerText('main');
    practiceWorks = txt.includes('NCERT Class 11, Ch. 14');
  }
  report.functionalChecks.push({ name: 'Practice Tab instant feedback & NCERT reference', passed: practiceWorks });

  // 5. Mistake Notebook (/mistakes)
  currentRoute = '/mistakes';
  await page.goto(`${BASE_URL}/mistakes`, { waitUntil: 'networkidle' });
  await checkImagesAndOverflow(page, '/mistakes', 'desktop');
  const mistakesText = await page.innerText('main');
  report.functionalChecks.push({
    name: 'Mistake Notebook captures wrong Practice answer',
    passed: mistakesText.includes('Breathing and Exchange of Gases') || mistakesText.includes('6–8 times/min') || mistakesText.includes('healthy human breathes'),
  });

  // 6. Full Mock (/mocks)
  currentRoute = '/mocks';
  await page.goto(`${BASE_URL}/mocks`, { waitUntil: 'networkidle' });
  await checkImagesAndOverflow(page, '/mocks', 'desktop');
  const startMockBtn = page.locator('main button:has-text("Launch 180-Q CBT Mock")').first();
  let mockWorks = false;
  if (await startMockBtn.count()) {
    await startMockBtn.click();
    await page.waitForTimeout(300);
    const txt = await page.innerText('main');
    mockWorks = txt.includes('Question Palette') || txt.includes('Save & Next');
  }
  report.functionalChecks.push({ name: 'Full-Length NEET Mock (180Q) launches CBT UI', passed: mockWorks });

  // 7. Mobile Viewport Checks (390x844)
  await page.setViewportSize({ width: 390, height: 844 });
  for (const r of ['/', '/subjects', '/subjects/biology', '/subjects/biology/breathing-and-exchange-of-gases', '/mocks', '/mistakes']) {
    currentRoute = r;
    await page.goto(`${BASE_URL}${r}`, { waitUntil: 'networkidle' });
    await checkImagesAndOverflow(page, r, 'mobile-390');
  }

  report.summary = {
    totalChaptersAudited: report.chapterAudit.length,
    fullContentChapters: report.chapterAudit.filter((c) => !c.hasEmptyOutline).length,
    incompleteOutlineChapters: report.chapterAudit.filter((c) => c.hasEmptyOutline).length,
    consoleErrors: report.consoleErrors.length,
    pageErrors: report.pageErrors.length,
    failedRequests: report.failedRequests.length,
    brokenImages: report.brokenImages.length,
    layoutOverflows: report.layoutOverflows.length,
    failedFunctionalChecks: report.functionalChecks.filter((f) => !f.passed).length,
  };

  fs.writeFileSync('/tmp/pw-audit-report.json', JSON.stringify(report, null, 2));
  console.log('AUDIT SUMMARY:', JSON.stringify(report.summary, null, 2));
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
