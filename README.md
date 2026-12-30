# PaperFlow

**A focused PDF reader, with everything else optional**

[![Windows](https://img.shields.io/badge/Windows-10%2F11-blue?logo=windows)](https://github.com/danielsimonjr/PaperFlow/releases)
[![macOS](https://img.shields.io/badge/macOS-12%2B-black?logo=apple)](https://github.com/danielsimonjr/PaperFlow/releases)
[![Linux](https://img.shields.io/badge/Linux-Ubuntu%2FDebian%2FFedora-orange?logo=linux)](https://github.com/danielsimonjr/PaperFlow/releases)
[![PWA](https://img.shields.io/badge/PWA-Installable-purple?logo=pwa)](vite.config.ts)

**Website** [Landing page](https://danielsimonjr.com/paperflow/) | [Web Editor (PWA)](https://danielsimonjr.com/paperflow/editor/) | [Docs & API reference](https://danielsimonjr.com/PaperFlow/) | [Buy me a coffee](https://buymeacoffee.com/danielsimonjr)

PaperFlow is an offline-first PDF reader and editor for the browser and the desktop. Open a local PDF, mark up a page, run local OCR, inspect annotations, and place a signature with zero external CDN dependencies. The app combines React, PDF.js, and the [fourJS](docs/fourjs-integration/README.md) UI/editor runtime (`@fourjs/core`, `@fourjs/ui`, `@fourjs/ui/editor`). The desktop build adds an Electron shell with Windows NSIS and portable installers. Optional modules stay off until you enable them in Settings.

## Features

- **Read.** Navigate with thumbnails or the table of contents. Zoom, fit or rotate a page. Use PDF dark mode to invert the page colors.
- **Annotate.** Highlight selected text, add notes or draw on a page. Move a drawing or change its color.
- **Sign.** Draw a signature, import an image or capture a signature with a camera. Apply the signature, then click the page to place it.
- **Output.** Open the image export or print dialog.

The [feature catalog](src/core/features.ts) defines the default reader and optional modules. The [core feature guide](docs/core-features.md) explains which tools belong to each group.

## Installation

Use a Git checkout with Node.js and Bun. CI uses Node.js 20 and Bun 1.4.2.
The root [package](package.json) is private. Install the dependencies from `bun.lock`.

```sh
git clone https://github.com/danielsimonjr/PaperFlow.git
cd PaperFlow
bun install --frozen-lockfile
```

## Quick start

```sh
npm run dev
```

Open the local URL that Vite prints. Drop a PDF on the reader.
Open the pages sidebar, select a page and choose a zoom level.
Select text with the highlight tool. Choose **Fit to width** to follow changes to the viewer size.

For the desktop app, stop the web server and run `npm run electron:dev`.
See [Releases](https://github.com/danielsimonjr/PaperFlow/releases) for published builds and
[the desktop build configuration](electron-builder.yml) for packaging targets.

## Usage and API

Search the [generated reference](https://danielsimonjr.com/PaperFlow/api/) for a feature, module or TypeScript function.
The examples use the repository source. Run each block from the root of the checkout with Bun.

Check the catalog before you add a command to the reader.

```sh
bun -e "import { getCoreFeature, defaultOptionalModuleFlags } from './src/core/features.ts'; console.log(getCoreFeature('highlight').name, defaultOptionalModuleFlags().comparison)"
# Highlight false
```

PDF points start at the bottom left. Screen coordinates start at the top left.
Convert a point at double scale on a page with a height of 100 PDF points.

```sh
bun -e "import { pdfToScreen } from './src/utils/coordinates.ts'; const p = pdfToScreen({ x: 10, y: 20 }, { scale: 2, pageHeight: 100 }); console.log(p.x, p.y)"
# 20 160
```

### Optional modules

Settings controls comparison, file watch, kiosk, LAN, scanner, batch, enterprise and license modules.
Each module starts disabled. [The catalog](src/core/features.ts) lists the associated stores and limitations.

### Known limits

- Placed signatures appear on the page during the session. They do not change the PDF file.
- The Scanner dialog lists sample devices and cannot scan.
- Batch shows the dashboard and cannot create or run jobs.
- The license check validates the key format only. No feature depends on a license.
- Settings does not read the organization policy.
- PaperFlow does not implement redaction. Drawing over text leaves the underlying content in the PDF.
- The hardware-key sign-in screens are not mounted in the app.

See [TODO.md](TODO.md) for work in progress.

## Architecture

| Path | Responsibility |
| --- | --- |
| [src/core](src/core/) | Reader features and optional module defaults |
| [src/components](src/components/) | React viewer, sidebar, annotations and tools |
| [src/components/fourjs](src/components/fourjs/) | `@fourjs/ui` and `@fourjs/ui/editor` shell components (inspector, command palette, code/JSON inspector, notifications, option groups) |
| [src/lib/fourjs](src/lib/fourjs/) | `@fourjs/core` lifecycle events, unit formatting, `SceneEditorSession` history, and `CommandPaletteModel` registry |
| [src/stores](src/stores/) | Zustand state for documents, annotations, history and settings |
| [src/lib/pdf](src/lib/pdf/) | PDF.js rendering and pdf-lib save operations |
| [src/lib/offline](src/lib/offline/) | Offline storage, sync queue, and local runtime asset URL resolution |
| [src/utils/coordinates.ts](src/utils/coordinates.ts) | Conversion between PDF points and screen coordinates |
| [src/modules/optional](src/modules/optional/) | Optional module entry points |
| [vendor/fourjs](vendor/fourjs/) | Pinned `@fourjs/*` packages vendored from `fourJS@c238ae9` (`MANIFEST.json`) |
| [electron](electron/) | Main process, preload scripts and IPC |
| [tests](tests/) | Vitest suites and Playwright browser and desktop tests |
| [scripts](scripts/) | Offline asset sync, fourJS vendoring, PWA deployment, and project site generation |

PaperFlow integrates `@fourjs/core`, `@fourjs/ui`, and `@fourjs/ui/editor` as pinned offline tarballs under `vendor/fourjs/`. See the [fourJS integration & vendoring guide](docs/fourjs-integration/README.md) for the package graph, shell integration, and `/paperflow/editor/` PWA deployment.

The web build uses Vite and `vite-plugin-pwa` targeting `/paperflow/editor/` with precached offline PDF.js and Tesseract OCR assets. The Electron renderer uses relative asset paths (`./`) with the PWA plugin disabled. The preload scripts connect the renderer to the main process. See the [Offline architecture](docs/architecture/offline-first.md) and [Electron architecture](docs/architecture/electron-architecture.md).

## Development

Run the project checks from the repository root.

```sh
bun run sync:assets
bun run lint
bun run typecheck
bun run build:web
bun run test -- --run
bun run docs:site
```

The web PWA builds to `dist/` (default base `/paperflow/editor/`). The [website build](docs/README.md#website) writes a separate `site/` directory.
Run `npm run preview` to serve the production web build, or `bun run electron:build` to package the desktop app.

### Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start web development server |
| `bun run sync:assets` | Copy local PDF.js CMaps/standard fonts and Tesseract worker/WASM/`eng.traineddata.gz` into `public/` |
| `bun run build` | Sync offline assets, typecheck, and build production bundle |
| `bun run build:web` | Sync offline assets and build `/paperflow/editor/` web PWA bundle |
| `bun run deploy:site-editor` | Build and mirror the `/paperflow/editor/` PWA into `../site/paperflow/editor` |
| `npm run preview` | Preview production web build |
| `npm run lint` | Run oxlint (`oxlint src`) |
| `npm run typecheck` | Run TypeScript type checking |
| `npm run test -- --run` | Run the Vitest suites once |
| `npm run tools:deps` | Refresh the [architecture reports](docs/architecture/), including test imports |
| `bun run docs:site` | Generate the website and reference in `site/` |
| `npm run test:unit` | Run unit tests only |
| `npm run test:integration` | Run integration tests |
| `npm run test:e2e` | Run end-to-end tests (web) |
| `npm run test:e2e-electron` | Run end-to-end tests (desktop) |
| `npm run test:coverage` | Run tests with coverage report |
| `npm run electron:dev` | Start Electron development mode |
| `bun run electron:build` | Sync offline assets, compile renderer/main/preload, and build desktop installers |
| `npm run electron:preview` | Preview desktop app build |

## Documentation

- [Documentation index](docs/README.md)
- [Architecture overview](docs/architecture/OVERVIEW.md) and [data flow](docs/architecture/DATAFLOW.md)
- [fourJS Integration & Vendoring Guide](docs/fourjs-integration/README.md)
- [Product Roadmap](docs/roadmap/FUTURE_FEATURES.md)
- [Phase 1 Development Plan (archived)](docs/archive/PHASE_1_DEVELOPMENT_PLAN.md)
- [Phase 2 Development Plan](docs/planning/PHASE_2_DEVELOPMENT_PLAN.md)
- [Phase 3 Development Plan](docs/planning/PHASE_3_DEVELOPMENT_PLAN.md)
- [Offline Architecture](docs/architecture/offline-first.md)
- [Electron Architecture](docs/architecture/electron-architecture.md)

## Contributing

Read [CLAUDE.md](CLAUDE.md) for project conventions. Add a test for changes in behavior.
Run the development checks before you commit.
Record changes under **Unreleased** in the [changelog](CHANGELOG.md).
Use a commit subject such as `feat(viewer): add continuous scroll mode`.

## License

[MIT](LICENSE). See the [terms of service](docs/legal/TERMS.md) for the web service.

## Acknowledgments

- [fourJS](https://github.com/danielsimonjr/fourJS) - Core runtime, UI widgets, and editor session primitives
- [PDF.js](https://mozilla.github.io/pdf.js/) - Mozilla's PDF rendering library
- [pdf-lib](https://pdf-lib.js.org/) - PDF manipulation library
- [Electron](https://www.electronjs.org/) - Cross-platform desktop framework
- [Radix UI](https://www.radix-ui.com/) - Accessible component primitives
- [Lucide](https://lucide.dev/) - Beautiful icons
- [Tesseract.js](https://tesseract.projectnaptha.com/) - OCR engine
