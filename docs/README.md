# Documentation index

Active documents. Completed plans live in [archive/](archive/).

## Website

The PaperFlow web presence spans three case-sensitive GitHub Pages paths:

- [Landing page](https://danielsimonjr.com/paperflow/) (`danielsimonjr/danielsimonjr.github.io` -> `paperflow/`)
- [Web Editor (PWA)](https://danielsimonjr.com/paperflow/editor/) — built with `bun run build:web` and deployed via `bun run deploy:site-editor` or [Deploy Editor workflow](../.github/workflows/deploy-editor.yml)
- [Project docs & API reference](https://danielsimonjr.com/PaperFlow/) and [feature/API reference](https://danielsimonjr.com/PaperFlow/api/) — generated from the README and `src/core/features.ts` using `repo-tools map`.

Run these commands at the root of a Git checkout.

```sh
bun install --frozen-lockfile
bun run docs:site
npm run test -- --run tests/unit/scripts/site.test.ts
```

Serve `site/` with a static HTTP server. Open `/` and `/api/`.
The [Site workflow](../.github/workflows/site.yml) runs on pushes to `main` and manual requests on `main`.
A separate job checks the read-only build's output and packages only the two HTML files.
The deployment job sends the artifact to GitHub Pages.
A final job compares the live pages with the generated files.
Use GitHub Actions as the Pages source after merge.
The web application has a separate build in `dist/`.

## Use the app

- [Installation](installation.md)
- [Keyboard shortcuts](keyboard-shortcuts.md)
- [Core features](core-features.md)
- [User guide](user-guide/README.md)

## Project documents

- [Development guide](development/DEVELOPMENT_GUIDE.md)
- [Performance targets](PERFORMANCE.md)
- [Security](SECURITY.md)
- [Releasing](releasing.md)
- [QA checklist](testing/QA_CHECKLIST.md)
- [Cross-platform test results](testing/cross-platform-results.md)

## Plans and roadmap

Status marks in these files were verified against the code on 2026-12-28.

- [Roadmap](roadmap/FUTURE_FEATURES.md)
- [Phase 2 development plan](planning/PHASE_2_DEVELOPMENT_PLAN.md) — partly shipped
- [Phase 3 development plan](planning/PHASE_3_DEVELOPMENT_PLAN.md) — partly shipped
- [Phase 4 development plan](planning/PHASE_4_DEVELOPMENT_PLAN.md) — open, nothing shipped
- [Phase 3 dependency graph](planning/PHASE_3_DEPENDENCY_GRAPH.md) — historical
- [Phase 4 dependency graph](planning/PHASE_4_DEPENDENCY_GRAPH.md)
- Sprint TODOs: `planning/sprints/PHASE_X_SPRINT_Y_TODO.json` (statuses lag the code; the plans above
  carry the verified state)

## Architecture

Start with the [overview](architecture/OVERVIEW.md) and [system architecture](architecture/ARCHITECTURE.md).
Trace a request through the [components](architecture/COMPONENTS.md), [data flow](architecture/DATAFLOW.md) and [API](architecture/API.md).

Run `npm run tools:deps` to regenerate the [architecture reports](architecture/) with the pinned version of `repo-tools map`.
The alias `npm run tools:deps:full` includes the same tests.
Run `repo-tools check . --docs=docs/architecture` to compare the verification tables with a fresh graph.

- [fourJS integration](fourjs-integration/README.md) — vendoring strategy (`vendor/fourjs/*.tgz`), package graph, and `/paperflow/editor/` PWA deployment; see also [integration progress](fourjs-integration/PROGRESS.md) and [upstream fourJS changes needed](fourjs-integration/FOURJS_CHANGES_NEEDED.md)
- [Dependency graph](architecture/DEPENDENCY_GRAPH.md), [file inventory](architecture/FILE_INVENTORY.md) and [direct test imports](architecture/TEST_COVERAGE.md)
- [Duplicate symbols](architecture/duplicate-symbols.md) and [unused exports](architecture/unused-analysis.md)
- [Electron architecture](architecture/electron-architecture.md), [IPC](architecture/ipc-patterns.md) and [offline storage](architecture/offline-first.md)
- [Enterprise features](architecture/enterprise-features.md) and [license checks](architecture/license-anti-piracy-only.md)
- [Electron notes](electron/) — architecture, development, ipc, file-system, auto-update,
  tray-notifications
- [Design set](design/) — OVERVIEW, ARCHITECTURE, DATAFLOW, API, PRODUCT_REQUIREMENTS

## Legal, security and releases

- [Privacy](legal/PRIVACY.md) · [Terms](legal/TERMS.md)
- [style-src migration audit](security/style-src-migration-audit.md) — open migration
- [v3.0.0-alpha.1 build notes](releases/v3.0.0-alpha.md) — build record, never published as a release

## Archive

- [archive/](archive/) — completed plans
  - [Phase 1 development plan](archive/PHASE_1_DEVELOPMENT_PLAN.md) — completed; evidence in the file header
