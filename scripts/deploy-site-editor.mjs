/**
 * Builds PaperFlow's web/PWA bundle for `/paperflow/editor/` and mirrors `dist/`
 * into the target GitHub Pages directory (default: `../site/paperflow/editor`).
 *
 * Usage:
 *   bun scripts/deploy-site-editor.mjs
 *   bun scripts/deploy-site-editor.mjs --skip-build
 *   bun scripts/deploy-site-editor.mjs --target ../site/paperflow/editor
 *   bun scripts/deploy-site-editor.mjs --skip-build --target site-repo/paperflow/editor
 */

import { spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
} from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = resolve(__dirname, '..');

const EXCLUDED_BASENAMES = new Set(['_headers']);

const REQUIRED_FILES = [
  'index.html',
  'manifest.webmanifest',
  'sw.js',
  'pdf.worker.min.js',
  'tesseract/worker.min.js',
  'tesseract/core/tesseract-core-lstm.wasm.js',
  'tesseract/core/tesseract-core-simd-lstm.wasm.js',
  'tesseract/core/tesseract-core-relaxedsimd-lstm.wasm.js',
  'tesseract/lang-data/eng.traineddata.gz',
];

function parseArgs(argv) {
  let skipBuild = false;
  let target = resolve(ROOT, '..', 'site', 'paperflow', 'editor');
  let source = resolve(ROOT, 'dist');

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--skip-build') {
      skipBuild = true;
    } else if (arg === '--target') {
      const value = argv[i + 1];
      if (!value) {
        throw new Error('Missing value for --target');
      }
      target = resolve(process.cwd(), value);
      i += 1;
    } else if (arg === '--source') {
      const value = argv[i + 1];
      if (!value) {
        throw new Error('Missing value for --source');
      }
      source = resolve(process.cwd(), value);
      i += 1;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return { skipBuild, target, source };
}

function runWebBuild() {
  const bunBin = process.execPath || 'bun';
  console.log('[deploy-site-editor] Running `bun run build:web`...');
  const result = spawnSync(bunBin, ['run', 'build:web'], {
    cwd: ROOT,
    stdio: 'inherit',
    env: process.env,
  });

  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(`build:web failed with exit code ${result.status}`);
  }
}

function measureDirectory(dir) {
  let fileCount = 0;
  let totalBytes = 0;

  function walk(current) {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const fullPath = join(current, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile()) {
        fileCount += 1;
        totalBytes += statSync(fullPath).size;
      }
    }
  }

  walk(dir);
  return { fileCount, totalBytes };
}

function mirrorBuild(sourceDir, targetDir) {
  if (!existsSync(sourceDir)) {
    throw new Error(
      `[deploy-site-editor] Build output directory does not exist: ${sourceDir}`
    );
  }

  rmSync(targetDir, { recursive: true, force: true });
  mkdirSync(targetDir, { recursive: true });

  cpSync(sourceDir, targetDir, {
    recursive: true,
    filter: (srcPath) => !EXCLUDED_BASENAMES.has(basename(srcPath)),
  });
}

function verifyTarget(targetDir) {
  for (const relPath of REQUIRED_FILES) {
    const fullPath = join(targetDir, relPath);
    if (!existsSync(fullPath)) {
      throw new Error(
        `[deploy-site-editor] Verification failed — missing required file: ${relPath}`
      );
    }
    const size = statSync(fullPath).size;
    if (size === 0) {
      throw new Error(
        `[deploy-site-editor] Verification failed — required file is empty: ${relPath}`
      );
    }
  }

  for (const excluded of EXCLUDED_BASENAMES) {
    const excludedPath = join(targetDir, excluded);
    if (existsSync(excludedPath)) {
      throw new Error(
        `[deploy-site-editor] Verification failed — excluded file present in target: ${excluded}`
      );
    }
  }
}

function main() {
  const { skipBuild, target, source } = parseArgs(process.argv.slice(2));

  if (!skipBuild) {
    runWebBuild();
  }

  console.log(`[deploy-site-editor] Mirroring ${source} -> ${target}`);
  mirrorBuild(source, target);
  verifyTarget(target);

  const { fileCount, totalBytes } = measureDirectory(target);
  const totalMiB = (totalBytes / (1024 * 1024)).toFixed(2);
  console.log(
    `[deploy-site-editor] Verified ${REQUIRED_FILES.length} required files (${fileCount} total files, ${totalMiB} MiB) in ${target}`
  );
}

main();
