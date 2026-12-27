import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

interface TextbookEntry {
  bookCode: string;
  label: string;
  url: string;
}

const NCERT_BOOKS: TextbookEntry[] = [
  // Biology (Class 11 & 12)
  { bookCode: 'kebo1dd', label: 'Class 11 Biology', url: 'https://ncert.nic.in/textbook/pdf/kebo1dd.zip' },
  { bookCode: 'lebo1dd', label: 'Class 12 Biology', url: 'https://ncert.nic.in/textbook/pdf/lebo1dd.zip' },
  // Chemistry (Class 11 & 12)
  { bookCode: 'kech1dd', label: 'Class 11 Chemistry Part 1', url: 'https://ncert.nic.in/textbook/pdf/kech1dd.zip' },
  { bookCode: 'kech2dd', label: 'Class 11 Chemistry Part 2', url: 'https://ncert.nic.in/textbook/pdf/kech2dd.zip' },
  { bookCode: 'lech1dd', label: 'Class 12 Chemistry Part 1', url: 'https://ncert.nic.in/textbook/pdf/lech1dd.zip' },
  { bookCode: 'lech2dd', label: 'Class 12 Chemistry Part 2', url: 'https://ncert.nic.in/textbook/pdf/lech2dd.zip' },
  // Physics (Class 11 & 12)
  { bookCode: 'keph1dd', label: 'Class 11 Physics Part 1', url: 'https://ncert.nic.in/textbook/pdf/keph1dd.zip' },
  { bookCode: 'keph2dd', label: 'Class 11 Physics Part 2', url: 'https://ncert.nic.in/textbook/pdf/keph2dd.zip' },
  { bookCode: 'leph1dd', label: 'Class 12 Physics Part 1', url: 'https://ncert.nic.in/textbook/pdf/leph1dd.zip' },
  { bookCode: 'leph2dd', label: 'Class 12 Physics Part 2', url: 'https://ncert.nic.in/textbook/pdf/leph2dd.zip' },
];

const CHAPTER_PDF_REGEX = /[a-z]+\d(0[1-9]|1[0-9]|2[0-9])\.pdf$/i;

async function downloadFile(url: string, destPath: string): Promise<void> {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; NEETPulse-AutoFetch/1.0)' },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} downloading ${url}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(destPath, buf);
}

async function main() {
  const pdfRoot = path.join(process.cwd(), 'pdf');
  const zipRoot = path.join(pdfRoot, '_zips');
  fs.mkdirSync(zipRoot, { recursive: true });

  console.log('📥 Starting NCERT Textbook Auto-Downloader...');

  for (const book of NCERT_BOOKS) {
    const bookDir = path.join(pdfRoot, book.bookCode);
    const zipPath = path.join(zipRoot, `${book.bookCode}.zip`);

    const existingChapters = fs.existsSync(bookDir)
      ? fs.readdirSync(bookDir).filter((f) => CHAPTER_PDF_REGEX.test(f))
      : [];

    if (existingChapters.length > 0) {
      console.log(`⏭️  ${book.label} (${book.bookCode}): ${existingChapters.length} chapter PDFs already present.`);
      continue;
    }

    fs.mkdirSync(bookDir, { recursive: true });

    if (!fs.existsSync(zipPath)) {
      console.log(`⬇️  Downloading ${book.label} (${book.url})...`);
      try {
        await downloadFile(book.url, zipPath);
      } catch (err) {
        console.warn(`⚠️  Failed to download ${book.bookCode}:`, err instanceof Error ? err.message : err);
        continue;
      }
    } else {
      console.log(`📦 Using cached ZIP: ${zipPath}`);
    }

    try {
      execFileSync('unzip', ['-o', '-q', zipPath, '-d', bookDir]);
      // Remove non-chapter files (prelims, answer keys, appendices)
      const files = fs.readdirSync(bookDir);
      let kept = 0;
      for (const f of files) {
        const full = path.join(bookDir, f);
        if (f.toLowerCase().endsWith('.pdf') && CHAPTER_PDF_REGEX.test(f)) {
          kept++;
        } else if (fs.statSync(full).isFile()) {
          fs.unlinkSync(full);
        }
      }
      console.log(`✅ Extracted ${kept} chapter PDFs for ${book.label} -> pdf/${book.bookCode}/`);
    } catch (err) {
      console.warn(`⚠️  Failed to unzip ${book.bookCode}:`, err instanceof Error ? err.message : err);
    }
  }

  console.log('🎉 NCERT auto-fetch complete.');
}

main().catch((err) => {
  console.error('❌ Fatal error in auto-fetch-ncert:', err);
  process.exit(1);
});
