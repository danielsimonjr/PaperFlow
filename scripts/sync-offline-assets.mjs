/**
 * Synchronizes offline runtime assets (PDF.js CMaps/standard fonts and Tesseract.js
 * worker, WASM cores, and English traineddata) from node_modules into public/.
 *
 * Run via `bun run sync:assets` (also wired into `build`, `electron:build-web`, and
 * `electron:build`). Output directories `public/pdfjs/` and `public/tesseract/` are
 * gitignored and deterministically regenerated before every build.
 */

import { copyFileSync, cpSync, existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = resolve(__dirname, '..');
const NODE_MODULES = join(ROOT, 'node_modules');
const PUBLIC_DIR = join(ROOT, 'public');

/**
 * Tesseract.js v7 browser worker loads one of these self-contained `.wasm.js`
 * bundles depending on CPU SIMD / Relaxed-SIMD support and LSTM vs legacy OEM.
 */
const TESSERACT_CORE_FILES = [
  'tesseract-core-lstm.wasm.js',
  'tesseract-core-simd-lstm.wasm.js',
  'tesseract-core-relaxedsimd-lstm.wasm.js',
  'tesseract-core.wasm.js',
  'tesseract-core-simd.wasm.js',
  'tesseract-core-relaxedsimd.wasm.js',
];

function assertExists(filePath, label) {
  if (!existsSync(filePath)) {
    throw new Error(
      `[sync-offline-assets] Missing ${label}: ${filePath}. Run 'bun install' first.`
    );
  }
}

function syncDirectory(srcDir, destDir, label) {
  assertExists(srcDir, label);
  rmSync(destDir, { recursive: true, force: true });
  mkdirSync(dirname(destDir), { recursive: true });
  cpSync(srcDir, destDir, { recursive: true });
}

function syncFile(srcFile, destFile, label) {
  assertExists(srcFile, label);
  mkdirSync(dirname(destFile), { recursive: true });
  copyFileSync(srcFile, destFile);
}

function main() {
  const pdfjsDest = join(PUBLIC_DIR, 'pdfjs');
  const tesseractDest = join(PUBLIC_DIR, 'tesseract');

  // 1. PDF.js CMaps and standard fonts
  syncDirectory(
    join(NODE_MODULES, 'pdfjs-dist', 'cmaps'),
    join(pdfjsDest, 'cmaps'),
    'pdfjs-dist cmaps'
  );
  syncDirectory(
    join(NODE_MODULES, 'pdfjs-dist', 'standard_fonts'),
    join(pdfjsDest, 'standard_fonts'),
    'pdfjs-dist standard_fonts'
  );

  // 2. Tesseract.js worker, WASM cores, and English traineddata
  rmSync(tesseractDest, { recursive: true, force: true });

  syncFile(
    join(NODE_MODULES, 'tesseract.js', 'dist', 'worker.min.js'),
    join(tesseractDest, 'worker.min.js'),
    'tesseract.js worker.min.js'
  );

  const coreSrcDir = join(NODE_MODULES, 'tesseract.js-core');
  const coreDestDir = join(tesseractDest, 'core');
  mkdirSync(coreDestDir, { recursive: true });
  for (const filename of TESSERACT_CORE_FILES) {
    syncFile(
      join(coreSrcDir, filename),
      join(coreDestDir, filename),
      `tesseract.js-core/${filename}`
    );
  }

  // Use LSTM best_int model (matches tesseract.js v7 default for OEM.LSTM_ONLY / OEM.DEFAULT)
  const engDataSrc = join(
    NODE_MODULES,
    '@tesseract.js-data',
    'eng',
    '4.0.0_best_int',
    'eng.traineddata.gz'
  );
  syncFile(
    engDataSrc,
    join(tesseractDest, 'lang-data', 'eng.traineddata.gz'),
    '@tesseract.js-data/eng traineddata'
  );

  const engSizeMB = (statSync(engDataSrc).size / (1024 * 1024)).toFixed(2);
  console.log(
    `[sync-offline-assets] Synced PDF.js (cmaps, standard_fonts) and Tesseract.js (worker, ${TESSERACT_CORE_FILES.length} WASM cores, eng.traineddata.gz ${engSizeMB} MB) to public/`
  );
}

main();
