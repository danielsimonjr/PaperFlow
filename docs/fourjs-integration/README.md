# fourJS Integration & Vendoring Guide

PaperFlow consumes `@fourjs/core`, `@fourjs/ui`, and `@fourjs/ui/editor` (along with their 6 transitive workspace packages) as pinned `.tgz` tarballs committed under `vendor/fourjs/`.

## Why Pinned Vendored Tarballs (`vendor/fourjs/*.tgz`)

We evaluated three consumption strategies against `danielsimonjr/fourJS` (`main` at commit `c238ae90b092f970e09a0628b24a4a158812e1ee`):

| Option | Result | Why |
| --- | --- | --- |
| `github:danielsimonjr/fourJS` (direct git dependency) | Blocked | The repository root is `"private": true` (`fourjs-monorepo`), `packages/*/dist/` is untracked in git, there is no root `prepare` build script, and intra-repo dependencies use `"workspace:*"` which cannot resolve outside the fourJS workspace. |
| npm registry `@danielsimonjr/fourjs-ui@0.4.0` | Insufficient | The published npm release lags `main` and is missing `SceneEditorSession` (added in upstream `#1873`/`#1874`). It also rewrites package scopes to `@danielsimonjr/fourjs-*` via `tools/apply-publish-names.mjs`. |
| **Pinned vendored tarballs (`vendor/fourjs/*.tgz`)** | **Selected** | Compiles the exact 8 packages cleanly from a pinned commit, strips `scripts`/`devDependencies`, rewrites `"workspace:*"` to exact versions, preserves canonical `@fourjs/*` imports, and records SHA-256 checksums in `vendor/fourjs/MANIFEST.json`. |

### Operational Guarantees

- **Deterministic CI (`bun install --frozen-lockfile`)**: Both `dependencies` and `overrides` in `package.json` point directly to `file:./vendor/fourjs/fourjs-<name>-<version>.tgz`. No network access to npm or GitHub is required to install fourJS packages, and `bun.lock` stays completely reproducible.
- **Offline Electron & Web/PWA builds**: Vite, TypeScript (`tsc -b` / `tsc --noEmit`), and `electron-builder` bundle directly from `node_modules/@fourjs/*` with zero external runtime dependencies.
- **Clean `repo-tools` census**: Storing prebuilt `.tgz` archives under `vendor/fourjs/` avoids checking raw TypeScript source trees into `src/`, keeping `bunx repo-tools check . --docs=docs/architecture` clean and unaffected by third-party engine files.
- **TypeScript compatibility**: PaperFlow's `tsconfig.json` targets `ES2022` with `lib: ["ES2022", "DOM", "DOM.Iterable"]` to match fourJS's `ES2022` declarations.

## Vendored Package Graph

All 8 packages are compiled in topological order (total ~1.45 MiB compressed, zero external npm runtime dependencies):

| Package | Version | Tarball | Direct `@fourjs/*` Dependencies |
| --- | --- | --- | --- |
| `@fourjs/core` | `0.2.2` | `vendor/fourjs/fourjs-core-0.2.2.tgz` | — |
| `@fourjs/math` | `0.3.1` | `vendor/fourjs/fourjs-math-0.3.1.tgz` | — |
| `@fourjs/wasm-kernels` | `0.1.0` | `vendor/fourjs/fourjs-wasm-kernels-0.1.0.tgz` | — |
| `@fourjs/geometry` | `0.5.1` | `vendor/fourjs/fourjs-geometry-0.5.1.tgz` | `core`, `math`, `wasm-kernels` |
| `@fourjs/scene` | `0.3.1` | `vendor/fourjs/fourjs-scene-0.3.1.tgz` | `core`, `math` |
| `@fourjs/input` | `0.3.3` | `vendor/fourjs/fourjs-input-0.3.3.tgz` | `core`, `geometry`, `math`, `scene` |
| `@fourjs/text` | `1.0.1` | `vendor/fourjs/fourjs-text-1.0.1.tgz` | `core`, `geometry`, `math` |
| `@fourjs/ui` | `0.4.0` | `vendor/fourjs/fourjs-ui-0.4.0.tgz` | `core`, `math`, `scene`, `input`, `text` |

Full provenance (upstream git SHA, build timestamp, byte sizes, and SHA-256 digests) is recorded in [`vendor/fourjs/MANIFEST.json`](../../vendor/fourjs/MANIFEST.json).

## Updating Vendored Packages

The build script [`scripts/vendor-fourjs.mjs`](../../scripts/vendor-fourjs.mjs) is completely read-only with respect to the fourJS checkout: it copies `tsconfig.base.json`, `types/`, and the 8 package directories into a temporary directory under `os.tmpdir()`, compiles them with PaperFlow's local `typescript/bin/tsc` (`tsc -b tsconfig.build.json`), packs clean tarballs, updates `MANIFEST.json`, and deletes the temp directory in a `finally` block.

To update from a local checkout of `danielsimonjr/fourJS`:

```bash
# 1. Build fresh tarballs and regenerate vendor/fourjs/MANIFEST.json
bun scripts/vendor-fourjs.mjs --source <path-to-fourJS>

# 2. If any package version changed, update the file:./vendor/fourjs/*.tgz
#    paths in both `dependencies` and `overrides` in package.json.

# 3. Reinstall and verify lockfile integrity
bun install
bun install --frozen-lockfile

# 4. Verify runtime entry points and static checks
bun -e "import * as c from '@fourjs/core'; import * as u from '@fourjs/ui'; import * as e from '@fourjs/ui/editor'; console.log(typeof c.EventEmitter, typeof u.mountUI, typeof e.SceneEditorSession, typeof e.createEditor)"
bun run typecheck
bun run lint
bunx repo-tools check . --docs=docs/architecture
```

> Note: `@fourjs/wasm-kernels` commits its prebuilt `src/*-binary.ts` modules upstream, so no AssemblyScript toolchain is required during vendoring.

## Web/PWA Build & GitHub Pages Deploy

PaperFlow's web editor is published as a standalone offline-first Progressive Web App under `danielsimonjr.com`. GitHub Pages paths are **case-sensitive**, so the three PaperFlow URLs remain cleanly separated:

| URL | Source Repository & Path | Purpose |
| --- | --- | --- |
| `https://danielsimonjr.com/paperflow/` | `danielsimonjr/danielsimonjr.github.io` -> `paperflow/` | Product landing page (features, desktop downloads, Buy Me a Coffee support link, CTA to editor). |
| `https://danielsimonjr.com/paperflow/editor/` | `danielsimonjr/danielsimonjr.github.io` -> `paperflow/editor/` | Live PaperFlow offline-first web & PWA editor (`VITE_BASE_PATH=/paperflow/editor/`). |
| `https://danielsimonjr.com/PaperFlow/` | `danielsimonjr/PaperFlow` -> `.github/workflows/site.yml` | Existing PaperFlow repository docs & API reference (unchanged). |

### Subpath & Offline PWA Configuration

- **Vite Base Path (`vite.config.ts`)**: Production web builds default to `base: '/paperflow/editor/'` (overridable via `VITE_BASE_PATH`), dev server (`vite`) defaults to `'/'`, and Electron builds (`ELECTRON=true` or `electron:*` scripts) use `base: './'` with the PWA plugin disabled.
- **Router Basename (`src/main.tsx`)**: Web builds pass `basename` derived from `import.meta.env.BASE_URL` (e.g. `'/paperflow/editor'`) to React Router's `BrowserRouter`, while Electron keeps `HashRouter`.
- **PWA Manifest & Service Worker (`VitePWA`)**:
  - Manifest sets `id`, `scope`, and `start_url` to `base` (`/paperflow/editor/`) with relative icon paths (`icons/icon-192.png`, `icons/icon-512.png`, `icons/maskable-icon.png`).
  - Workbox sets `navigateFallback: '/paperflow/editor/index.html'` and `maximumFileSizeToCacheInBytes: 6 * 1024 * 1024` (6 MiB).
  - **Precached for immediate offline use**: app shell (`**/*.{js,css,html,ico,png,svg,woff2}`), `pdf.worker.min.js`, `tesseract/worker.min.js`, all three LSTM WASM cores (`tesseract/core/tesseract-core-lstm.wasm.js`, `tesseract/core/tesseract-core-simd-lstm.wasm.js`, `tesseract/core/tesseract-core-relaxedsimd-lstm.wasm.js`), and English OCR traineddata (`tesseract/lang-data/eng.traineddata.gz`).
  - **Runtime `CacheFirst` (excluded from precache)**: bulk `pdfjs/{cmaps,standard_fonts}/**` and legacy non-LSTM Tesseract cores (`tesseract-core{,-simd,-relaxedsimd}.wasm.js`). Per `tesseract.js/src/createWorker.js` and `worker-script/browser/getCore.js`, both `OEM.LSTM_ONLY` (`1`, used by PaperFlow) and `OEM.DEFAULT` (`3`) select the `*-lstm.wasm.js` core matching the browser's Relaxed-SIMD, SIMD, or baseline WASM capability.

### Manual & Automated Deployment

1. **Committed local snapshot (`site/paperflow/editor/`)**:
   ```bash
   # Builds PaperFlow with VITE_BASE_PATH=/paperflow/editor/ and mirrors dist/ into ../site/paperflow/editor
   # (omitting Cloudflare-only _headers and verifying manifest, SW, PDF.js worker, and Tesseract assets)
   bun run deploy:site-editor
   ```
   You can also pass `--skip-build` or `--target <dir>` to `scripts/deploy-site-editor.mjs`.

2. **Automated GitHub Actions workflow (`.github/workflows/deploy-editor.yml`)**:
   - Triggers on pushes to `main` touching web/editor sources or `workflow_dispatch`.
   - Runs `bun install --frozen-lockfile` and `bun run build:web`, and uploads `dist/` as the `paperflow-editor-dist` workflow artifact.
   - When the `SITE_DEPLOY_TOKEN` repository secret (a fine-grained PAT with `contents: write` on `danielsimonjr/danielsimonjr.github.io`) is configured, the workflow checks out `danielsimonjr/danielsimonjr.github.io`, mirrors `dist/` into `paperflow/editor/`, and commits/pushes if files changed.
   - When `SITE_DEPLOY_TOKEN` is not set, the workflow logs a notice and skips the cross-repo push without failing.
