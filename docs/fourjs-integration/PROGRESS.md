# fourJS Integration Progress Log

Branch: `agy/fourjs-refactor` (PaperFlow) & `agy/paperflow-editor-landing` (danielsimonjr.github.io)
fourJS reference commit: `c238ae9` (`danielsimonjr/fourJS` `main`)

## Milestones

- [x] **M0: Discovery & Architecture Planning**
  - Audited `PaperFlow`, `fourJS-ref` (`c238ae9`), and `site` (`danielsimonjr.github.io`).
  - Verified baseline `bun install --frozen-lockfile`, `oxlint`, `tsc --noEmit`, and `repo-tools` doc gates pass.
  - Determined that direct `github:danielsimonjr/fourJS` git dependency fails (private monorepo root, untracked `dist/`, no `prepare` script, `workspace:*` protocol), and published npm `@danielsimonjr/fourjs-ui@0.4.0` lags `main` (missing `SceneEditorSession` from `#1873`/`#1874`).
  - Selected **pinned vendored `.tgz` tarballs** under `vendor/fourjs/` built cleanly from `fourJS-ref` `c238ae9` preserving `@fourjs/*` package names — works 100% offline, on CI (`bun install --frozen-lockfile`), and in `electron-builder`, without polluting `repo-tools` source census.
- [x] **M1: Vendor pinned fourJS packages (`@fourjs/core`, `@fourjs/ui`, and transitive deps)**
  - Added reproducible `scripts/vendor-fourjs.mjs` compiling the 8 packages (`core`, `math`, `wasm-kernels`, `geometry`, `scene`, `input`, `text`, `ui`) from `fourJS-ref` (`c238ae9`) into `vendor/fourjs/*.tgz` (~1.42 MiB total) + `vendor/fourjs/MANIFEST.json`.
  - Wired `@fourjs/*` in `package.json` (`dependencies` + `overrides`) and updated `tsconfig.json` (`target: "ES2022"`).
  - Verified `bun install --frozen-lockfile`, runtime imports (`EventEmitter`, `mountUI`, `SceneEditorSession`, `createEditor`), `oxlint`, `tsc --noEmit`, and `repo-tools check`.
  - Authored `docs/fourjs-integration/README.md` and `docs/fourjs-integration/FOURJS_CHANGES_NEEDED.md`.
- [x] **M2: Refactor PaperFlow UI shell, inspector, command palette, notifications, and editor surfaces onto fourJS**
  - Added `@fourjs/core` runtime layer (`src/lib/fourjs/{events,units,editorSession,commands,index}.ts`) backed by `EventEmitter`, `Disposable`, `FourError`, `resolveUnitSystem`/`formatLength`, `SceneEditorSession`, and `CommandPaletteModel`.
  - Added `@fourjs/ui` & `@fourjs/ui/editor` components (`src/components/fourjs/{FourUIHost,FourOptionGroup,FourNotificationHost,FourCommandPalette,EditorInspector,FourCodeEditorModal,index}.tsx`) and theme tokens (`src/styles/fourjs-theme.css`).
  - Refactored `Sidebar.tsx` (fourJS `OptionGroup` tabs + live annotations list), `Header.tsx` (wired Save/Download + Command Palette & Inspector toggles), `Toolbar.tsx` (OCR + Code Inspector triggers), `Editor.tsx` (unified shell with right Inspector, Command Palette, Code Editor modal, OCR dialog, and `MessageBoard` notifications), and `PDFRenderer` (`Disposable` + lifecycle events).
  - Verified: `tsc --noEmit`, `oxlint src`, `repo-tools docs check src` (1884/1884), `vitest` (192 files / 2,702 passed), `bun run build`, and `bun run electron:compile`.
- [x] **M3: Bundle offline assets (PDF.js worker/cmaps/standard_fonts, Tesseract worker/WASM/eng.traineddata, local fonts, icons) & build Windows NSIS + portable installers**
  - Installed `@fontsource/inter`, `@fontsource/caveat`, and `@tesseract.js-data/eng` (`bun audit --audit-level=high`: 0 high/critical).
  - Removed Google Fonts CDN links from `index.html`; bundled Inter & Caveat locally in `src/main.tsx`.
  - Created `scripts/sync-offline-assets.mjs` syncing PDF.js cmaps/standard fonts and Tesseract worker/WASM cores/`eng.traineddata.gz` into `public/` (gitignored, hooked into `build` & `electron:build*`), plus generated PWA/favicon/Windows ICO icons (`public/icons/`, `public/favicon.ico`, `build/icon.ico`, `public/robots.txt`).
  - Added `src/lib/offline/offlineAssets.ts` and wired local paths into `PDFRenderer`, `OCREngine`, and `ScanOCR` (with unit tests in `tests/unit/offline/offlineAssets.test.ts`).
  - Updated Electron `PRODUCTION_CSP` & `public/_headers` with `'wasm-unsafe-eval'`, enabled both Windows `nsis` and `portable` x64 targets in `electron-builder.yml` (fixing `build/installer.nsh`), built both Windows `.exe` installers locally, and verified live offline launch of `release/win-unpacked/PaperFlow.exe` (0 external requests, 0 errors, local WASM + Tesseract worker + PDF.js assets verified).
- [ ] **M4: Web app + PWA (`/paperflow/editor/`), landing page (`site/paperflow/index.html`), and deploy workflow**
- [ ] **M5: Tests, verification, docs/architecture regeneration, CHANGELOG, and `RESULT.md`**
