# PaperFlow Architecture Overview

---

## What Is This?

PaperFlow is a PDF reader for web and desktop. The React app renders pages with PDF.js.
Electron adds a desktop shell. The [feature catalog](../../src/core/features.ts) defines the default reader and the optional modules.
The optional modules start disabled. See the [core feature guide](../core-features.md) for their status.

| Metric | Value |
|--------|-------|
| Codebase Size | 809 source files across the repository (see Verification) |
| Frontend Framework | React + TypeScript + fourJS (`@fourjs/core`, `@fourjs/ui`, `@fourjs/ui/editor`) |
| Desktop Framework | Electron |
| Cloud Dependencies | Zero (all PDF.js, Tesseract OCR, and font assets bundled locally) |

---

## Key Capabilities

| Reader task | Entry point | Responsibility |
| --- | --- | --- |
| Open a PDF | [File system hook](../../src/hooks/useFileSystem.ts) | Read the selected file and load the document store |
| Save or download a PDF | [Editor file actions](../../src/hooks/useEditorFileActions.ts) | Export the edits before writing a file or starting a download |
| Read a page | [Virtualized viewer](../../src/components/viewer/VirtualizedViewer.tsx) | Select the visible pages and fit them to the viewport |
| Mark up a page | [Page canvas](../../src/components/viewer/PageCanvas.tsx) | Display annotations and signature controls over a rendered page |
| Place a signature | [Signature placer](../../src/components/signatures/SignaturePlacer.tsx) | Convert the click to page coordinates and constrain the placement |

The [optional module catalog](../../src/core/features.ts) records current limitations.
The scanner dialog lists sample devices. The [scanner bridge](../../electron/main/scanner/scannerBridge.ts) uses a mock scanner.
The license module checks the format of a key. No reader feature depends on that check.
The enterprise policy does not control settings. See the [enterprise notes](enterprise-features.md).

---

## Quick Architecture Overview

```
+------------------------------------------------------------------------+
|                           UI LAYER (React)                              |
|  +------------------------------------------------------------------+  |
|  |  Pages: Home, Editor, Settings                                    |  |
|  |  Components: 212 files                                            |  |
|  |    - fourjs/     fourJS inspector, command palette, code modal    |  |
|  |    - viewer/     PDF rendering (PDFViewer, PageCanvas)            |  |
|  |    - annotations/ Markup tools (StickyNote, DrawingCanvas)        |  |
|  |    - forms/      Form fields (TextField, Checkbox, Dropdown)      |  |
|  |    - signatures/ Place and draw (SignaturePlacer, DrawSignature)  |  |
|  |    - batch/      Batch UI (BatchWizard, BatchDashboard)           |  |
|  |    - offline/    Sync indicators (OfflineBanner, ConflictDialog)  |  |
|  |  Hooks: 27 hook files (useSearch, useAutoSave, useOfflineSync)    |  |
|  +------------------------------------------------------------------+  |
+------------------------------------------------------------------------+
                                   |
                                   v
+------------------------------------------------------------------------+
|                        STATE LAYER (Zustand)                            |
|  +------------------------------------------------------------------+  |
|  |  Core Stores:                                                     |  |
|  |    documentStore     - PDF state, renderer, pages, zoom           |  |
|  |    annotationStore   - Highlights, notes, drawings, shapes        |  |
|  |    historyStore      - Undo/redo stack                            |  |
|  |    formStore         - Form field state and values                |  |
|  |    signatureStore    - Saved signatures and placements            |  |
|  |  Desktop Stores:                                                  |  |
|  |    updateStore       - Auto-update state and settings             |  |
|  |    offlineStore      - Offline sync status and queue              |  |
|  |    fileWatchStore    - File watcher events                        |  |
|  |    nativeBatchStore  - Worker thread batch processing             |  |
|  |  Enterprise Stores:                                               |  |
|  |    enterprisePolicyStore - MDM/GPO policy state                   |  |
|  |    licenseStore      - License format and storage                 |  |
|  +------------------------------------------------------------------+  |
+------------------------------------------------------------------------+
                                   |
                                   v
+------------------------------------------------------------------------+
|                       CORE LAYER (Libraries)                            |
|  +------------------------------------------------------------------+  |
|  |  PDF.js (pdfjs-dist)                                              |  |
|  |    - PDF rendering and text extraction                            |  |
|  |    - Page navigation and viewport management                      |  |
|  |                                                                   |  |
|  |  pdf-lib                                                          |  |
|  |    - PDF manipulation (editing, merging, splitting)               |  |
|  |    - Form field embedding and signature embedding                 |  |
|  |                                                                   |  |
|  |  Tesseract.js                                                     |  |
|  |    - Client-side OCR processing                                   |  |
|  |    - Multi-language text recognition                              |  |
|  |                                                                   |  |
|  |  IndexedDB                                                        |  |
|  |    - Local document storage                                       |  |
|  |    - Offline data persistence                                     |  |
|  +------------------------------------------------------------------+  |
+------------------------------------------------------------------------+
                                   |
                    (Desktop only - via IPC)
                                   v
+------------------------------------------------------------------------+
|                       ELECTRON LAYER                                    |
|  +------------------------------------------------------------------+  |
|  |  Main Process (electron/main/)                                    |  |
|  |    - Window management (BrowserWindow lifecycle)                  |  |
|  |    - Native APIs (file system, dialogs, menus)                    |  |
|  |    - IPC handlers for renderer communication                      |  |
|  |    - Auto-updater (electron-updater)                              |  |
|  |                                                                   |  |
|  |  Preload Scripts (electron/preload/)                              |  |
|  |    - contextBridge API exposure                                   |  |
|  |    - Type-safe IPC channel definitions                            |  |
|  |                                                                   |  |
|  |  Worker Threads (electron/workers/)                               |  |
|  |    - Parallel PDF processing                                      |  |
|  |    - Batch operation execution                                    |  |
|  |    - Worker pool management                                       |  |
|  +------------------------------------------------------------------+  |
+------------------------------------------------------------------------+
```

---

## Data Model

### PDFDocument

The [shared types](../../src/types/index.ts) define `PDFDocument`.
The [document store](../../src/stores/documentStore.ts) keeps the renderer, [PDF metadata](../../src/types/pdf.ts), current page and zoom mode.
The zoom mode selects a manual scale, a fit to width or a fit to page.

```typescript
interface PDFDocument {
  id: string;              // Unique identifier (UUID)
  name: string;            // File name
  data: ArrayBuffer;       // Raw PDF binary data
  pageCount: number;       // Total number of pages
  currentPage: number;     // Currently displayed page (1-indexed)
  zoom: number;            // Current zoom level
  rotation: number;        // Document rotation (0, 90, 180, 270)
  modified: boolean;       // Has unsaved changes
  createdAt: Date;         // First opened timestamp
  updatedAt: Date;         // Last modified timestamp
}

interface PDFDocumentInfo {
  numPages: number;
  title?: string;
  author?: string;
  subject?: string;
  keywords?: string;
  creator?: string;
  producer?: string;
}

interface PDFPageInfo {
  pageNumber: number;      // 1-indexed page number
  width: number;           // Page width in PDF points
  height: number;          // Page height in PDF points
  rotation: number;        // Page rotation in degrees
}

type ViewMode = 'single' | 'continuous' | 'spread';
```

### Annotation

The [annotation types](../../src/types/annotations.ts) define `AnyAnnotation`.
The [annotation store](../../src/stores/annotationStore.ts) keeps a list of [`Annotation` records](../../src/types/index.ts).
`getPageAnnotations` filters the list by page index.

```typescript
type AnyAnnotation =
  | HighlightAnnotation
  | NoteAnnotation
  | DrawingAnnotation
  | ShapeAnnotation
  | StampAnnotation;

interface HighlightAnnotation {
  id: string;
  type: 'highlight' | 'underline' | 'strikethrough';
  pageIndex: number;       // 0-indexed page number
  rects: AnnotationRect[]; // PDF coordinates (origin bottom-left)
  color: string;           // Hex color (#FFEB3B)
  opacity: number;         // 0.0 - 1.0
  selectedText?: string;   // Captured text content
  createdAt: Date;
  updatedAt: Date;
}

interface NoteAnnotation {
  id: string;
  type: 'note';
  pageIndex: number;
  position: { x: number; y: number };  // PDF coordinates
  content: string;         // Note text content
  color: string;           // Note icon/background color
  isCollapsed: boolean;    // Collapsed state
  author?: string;         // Author name
  replies?: AnnotationReply[];  // Thread replies
  createdAt: Date;
  updatedAt: Date;
}

interface DrawingAnnotation {
  id: string;
  type: 'drawing';
  pageIndex: number;
  paths: DrawingPath[];    // Freehand stroke paths
  color: string;
  strokeWidth: number;     // Stroke width in points
  createdAt: Date;
  updatedAt: Date;
}

interface ShapeAnnotation {
  id: string;
  type: 'shape';
  pageIndex: number;
  shapeType: 'rectangle' | 'circle' | 'arrow' | 'line';
  bounds: AnnotationRect;  // Bounding box
  color: string;           // Stroke color
  strokeWidth: number;
  fillColor?: string;      // Optional fill
  createdAt: Date;
  updatedAt: Date;
}

interface StampAnnotation {
  id: string;
  type: 'stamp';
  pageIndex: number;
  stampType: 'approved' | 'rejected' | 'confidential' | 'draft' | 'custom';
  position: { x: number; y: number };
  scale: number;           // Stamp size multiplier
  rotation: number;        // Rotation in degrees
  customText?: string;     // Custom stamp text
  createdAt: Date;
  updatedAt: Date;
}

interface AnnotationRect {
  x: number;      // Left edge (PDF coordinates)
  y: number;      // Bottom edge (PDF coordinates)
  width: number;
  height: number;
}

interface AnnotationReply {
  id: string;
  content: string;
  author: string;
  createdAt: Date;
}
```

### FormField

The [form store](../../src/stores/formStore.ts) groups [fields](../../src/types/forms.ts) by page index.
`setFields` saves the original values for a later reset.

```typescript
type FormField =
  | TextFormField
  | NumberFormField
  | CheckboxFormField
  | RadioFormField
  | DropdownFormField
  | SignatureFormField
  | DateFormField;

interface BaseFormField {
  id: string;
  pageIndex: number;
  name: string;            // Field name (must be unique)
  bounds: AnnotationRect;  // Field position and size
  required: boolean;
  readonly: boolean;
  tooltip?: string;        // Hover tooltip text
}

interface TextFormField extends BaseFormField {
  type: 'text';
  value: string;
  maxLength?: number;
  multiline?: boolean;
  format?: 'none' | 'email' | 'phone' | 'zip';
}

interface NumberFormField extends BaseFormField {
  type: 'number';
  value: number | null;
  min?: number;
  max?: number;
  decimalPlaces?: number;
}

interface CheckboxFormField extends BaseFormField {
  type: 'checkbox';
  value: boolean;
  exportValue?: string;    // Value when checked
}

interface RadioFormField extends BaseFormField {
  type: 'radio';
  value: string;
  groupName: string;       // Radio button group identifier
  options: { label: string; value: string }[];
}

interface DropdownFormField extends BaseFormField {
  type: 'dropdown';
  value: string;
  options: string[];
  allowCustom?: boolean;   // Allow freeform entry
}

interface SignatureFormField extends BaseFormField {
  type: 'signature';
  value: string | null;    // Base64-encoded signature image
  signedBy?: string;       // Signer name
  signedAt?: Date;         // Signing timestamp
}

interface DateFormField extends BaseFormField {
  type: 'date';
  value: string | null;    // ISO date string (YYYY-MM-DD)
  format: string;          // Display format (e.g., 'MM/DD/YYYY')
}
```

---

## Directory Structure

See the [generated file inventory](FILE_INVENTORY.md) for paths and dispositions.
Run `npm run tools:deps` to regenerate the reports.
The [test report](TEST_COVERAGE.md) shows direct imports from tests. Line coverage requires a separate test run.

The [inventory data](file-inventory.json) counts parsed source files by path.
Each directory includes its subdirectories and index modules.

| Directory | Files | Where to start |
| --- | ---: | --- |
| `src/` | 490 | [Application entry](../../src/main.tsx) and [routes](../../src/App.tsx) |
| `src/pages/` | 6 | [Editor](../../src/pages/Editor.tsx) |
| `src/components/` | 212 | [Page canvas](../../src/components/viewer/PageCanvas.tsx) |
| `src/hooks/` | 28 | [File operations](../../src/hooks/useFileSystem.ts) |
| `src/stores/` | 26 | [Document state](../../src/stores/documentStore.ts) |
| `src/lib/` | 177 | [Browser storage](../../src/lib/storage/indexeddb.ts) |
| `src/types/` | 12 | [PDF types](../../src/types/pdf.ts) |
| `electron/` | 70 | [Desktop architecture](electron-architecture.md) |
| `electron/main/` | 21 | [Window setup](../../electron/main/index.ts) |
| `electron/preload/` | 2 | [Renderer bridge](../../electron/preload/index.ts) |
| `electron/ipc/` | 14 | [Channel names](../../electron/ipc/channels.ts) |
| `electron/workers/` | 3 | [PDF worker](../../electron/workers/pdfWorker.ts) |
| `tests/` | 224 | [Document store tests](../../tests/unit/stores/documentStore.test.ts) |

---

## Key Design Principles

The reader loads PDFs locally. The [service worker](../../src/sw.ts) handles caching.
The [offline design](offline-first.md) describes the optional synchronization module.

The [main process](../../electron/main/index.ts) configures the browser window.
The window enables context isolation and the sandbox. Node integration stays off.
The [preload bridge](../../electron/preload/index.ts) exposes operations to the renderer.
See the [IPC patterns](ipc-patterns.md) and [IPC types](../../electron/ipc/types.ts).

## Performance Characteristics

The [virtualized viewer](../../src/components/viewer/VirtualizedViewer.tsx) uses the viewport and scroll position to select pages for rendering.
See the [performance targets](../PERFORMANCE.md) for the project goals.

## Storage Files

### IndexedDB Databases

| Database | Source | Object stores |
| --- | --- | --- |
| `paperflow` | [Reader storage](../../src/lib/storage/indexeddb.ts) | `recentFiles`, `documents`, `signatures`, `autoSave` |
| `paperflow-stamps` | [Stamp storage](../../src/lib/storage/stampStorage.ts) | `custom-stamps` |
| `paperflow-offline` | [Offline storage](../../src/lib/offline/offlineStorage.ts) | `documents`, `metadata`, `annotations`, `editHistory`, `settings` |
| `paperflow-queue` | [Offline queue](../../src/lib/offline/offlineQueue.ts) | `queue` |

### localStorage Keys

The [settings store](../../src/stores/settingsStore.ts) uses `paperflow-settings`.
The [shortcut store](../../src/stores/shortcutsStore.ts) uses `paperflow-shortcuts`.

### Desktop File Locations

Electron resolves the application data directory with `app.getPath('userData')`.
The [window state module](../../electron/main/windowState.ts) uses `window-state.json`.
The [recent file module](../../electron/recentFiles.ts) uses `recent-files.json`.
[Auto-save](../../electron/autoSave.ts) and [backup](../../electron/backup.ts) use `recovery/` and `backups/` under the same directory.

---

## Getting Started

See the [installation instructions](../../README.md#installation).
[CI](../../.github/workflows/ci.yml) uses Node.js 20 and Bun 1.4.2.
Run `bun install --frozen-lockfile` from the repository root.

### Development

```bash
# Web development server (http://localhost:5173)
npm run dev

# Desktop development (Electron with hot reload)
npm run electron:dev

```

### Building

```bash
# Web build (outputs to dist/)
npm run build

# Preview web build locally
npm run preview

# Desktop build (outputs to release/)
npm run electron:build

# Platform-specific desktop builds
npm run electron:build -- --win    # Windows (NSIS, MSI)
npm run electron:build -- --mac    # macOS (DMG, universal binary)
npm run electron:build -- --linux  # Linux (AppImage, deb, rpm)
```

### Testing

```bash
# Run all tests
npm run test

# Unit tests only (Vitest)
npm run test:unit

# Integration tests
npm run test:integration

# E2E tests - web (Playwright)
npm run test:e2e

# E2E tests - desktop (Playwright + Electron)
npm run test:e2e-electron

# Coverage report
npm run test:coverage

# Watch mode for development
npm run test:watch

# Run specific test file
npx vitest run tests/unit/stores/documentStore.test.ts
```

### Linting and Type Checking

```bash
# oxlint (oxlint src)
npm run lint

# TypeScript type checking
npm run typecheck
```

---

## Environment Variables

The `electron:build-web` script sets `ELECTRON=true` for the [Vite configuration](../../vite.config.ts).
The [desktop entry point](../../electron/main/index.ts) passes `VITE_DEV_SERVER_URL` and the packaging state to `resolveDevServerUrl`.

---

## Related Documentation

| Document | Description | Path |
|----------|-------------|------|
| [fourJS Integration & Vendoring Guide](../fourjs-integration/README.md) | Vendored `@fourjs/*` package graph, editor shell widgets, and `/paperflow/editor/` PWA deployment | `docs/fourjs-integration/README.md` |
| [Electron Architecture](./electron-architecture.md) | Desktop application architecture, IPC design, security model | `docs/architecture/electron-architecture.md` |
| [IPC Patterns](./ipc-patterns.md) | Inter-process communication patterns and best practices | `docs/architecture/ipc-patterns.md` |
| [Offline-First Architecture](./offline-first.md) | Offline capabilities, sync engine, conflict resolution | `docs/architecture/offline-first.md` |
| [Enterprise Features](./enterprise-features.md) | MDM/GPO integration, licensing, kiosk mode | `docs/architecture/enterprise-features.md` |
| [Development Guide](../../CLAUDE.md) | Coding conventions, commands, commit format | `CLAUDE.md` |

---

## Architecture Decision Records

Key architectural decisions and rationale:

| Decision | Choice | Rationale |
|----------|--------|-----------|
| PDF Rendering | PDF.js | Industry standard, excellent rendering quality, Mozilla-maintained |
| PDF Editing | pdf-lib | Pure JavaScript, no native dependencies, comprehensive API |
| State Management | Zustand | Simpler than Redux, excellent TypeScript support, built-in persistence |
| Desktop Framework | Electron | Cross-platform, web technology reuse, mature ecosystem |
| OCR Engine | Tesseract.js | Client-side processing, no server required, multiple languages |
| Local Storage | IndexedDB | Handles large binary data, structured queries, transactions |
| Service Worker | Workbox | Battle-tested caching strategies, easy configuration |
| Test Framework | Vitest | Native ESM support, faster than Jest, Vite integration |
| E2E Testing | Playwright | Cross-browser, Electron support, better DX than Cypress |

---

## Quick Reference

### Path Aliases

Configured in `vite.config.ts` and `tsconfig.json`:

| Alias | Path |
|-------|------|
| `@/` | `src/` |
| `@components/` | `src/components/` |
| `@hooks/` | `src/hooks/` |
| `@stores/` | `src/stores/` |
| `@lib/` | `src/lib/` |
| `@utils/` | `src/utils/` |
| `@types/` | `src/types/` |

### Naming Conventions

| Type | Convention | Example |
|------|------------|---------|
| Components | PascalCase | `PDFViewer.tsx` |
| Hooks | camelCase with `use` | `useFileSystem.ts` |
| Stores | camelCase with `Store` | `documentStore.ts` |
| Utils | camelCase | `coordinates.ts` |
| Types | PascalCase | `Annotation` |
| Constants | SCREAMING_SNAKE_CASE | `MAX_ZOOM` |
| IPC Channels | UPPER_SNAKE_CASE | `FILE_READ` |

### PDF Coordinate System

PDF coordinates use origin at bottom-left, while screen coordinates use top-left. Conversion utilities in `src/utils/coordinates.ts`:

```typescript
import { pdfToScreen, screenToPdf } from '@utils/coordinates';

// Convert PDF point to screen coordinates
const context = { pageHeight: 792, scale: 1 };
const screenPoint = pdfToScreen({ x: 36, y: 72 }, context);

// Convert screen coordinates to PDF point
const pdfPoint = screenToPdf(screenPoint, context);
```

---

*This document provides a comprehensive overview of the PaperFlow architecture. For implementation details, refer to the specific architecture documents linked in Related Documentation.*

---

## Verification

The table holds the metrics that `repo-tools check` compares with a fresh parse of the repository. The parse covers the whole repository: `src/`, `electron/`, `tests/`, `tools/`, `scripts/`, `cli/`, `server/`, `public/` and the root configuration files. The parse does not cover `docs/` or Markdown files.

Check: `repo-tools check . --docs=docs/architecture`

| Claim | Value | Source |
|---|---|---|
| totalFiles | 809 | repo-tools map (file-inventory.json, whole repository: TypeScript and JavaScript source files) |

The per-folder file counts in the Directory Structure section come from the same `file-inventory.json`. They are not `repo-tools check` metrics.

