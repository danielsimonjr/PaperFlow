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
- [ ] **M2: Refactor PaperFlow UI shell, inspector, command palette, notifications, and editor surfaces onto fourJS**
- [ ] **M3: Bundle offline assets (PDF.js worker/cmaps/standard_fonts, Tesseract worker/WASM/eng.traineddata, local fonts, icons) & build Windows NSIS + portable installers**
- [ ] **M4: Web app + PWA (`/paperflow/editor/`), landing page (`site/paperflow/index.html`), and deploy workflow**
- [ ] **M5: Tests, verification, docs/architecture regeneration, CHANGELOG, and `RESULT.md`**
