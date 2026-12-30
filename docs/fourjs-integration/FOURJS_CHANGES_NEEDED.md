# Upstream fourJS Changes Needed for External Consumers

This document records concrete upstream improvements to `danielsimonjr/fourJS` (observed against commit `c238ae9`) that would remove vendoring friction and reduce glue code for application consumers such as PaperFlow.

## 1. Release `@danielsimonjr/fourjs-ui@0.5.0` with `SceneEditorSession`

- **Current gap**: Published `@danielsimonjr/fourjs-ui@0.4.0` on npm lags `main` and omits `SceneEditorSession`, `SceneEditorProject`, and `SceneEditorSnapshot` (landed in `#1873`/`#1874`), as well as recent `@fourjs/ui/editor` updates.
- **Requested change**: Cut a coordinated release (`0.5.0` for `ui` and any updated transitive packages) so consumers can install `SceneEditorSession` and the full `@fourjs/ui/editor` surface from npm without building local tarballs.
- **Impact**: Eliminates the primary reason PaperFlow must vendor from a git checkout instead of installing a released version.

## 2. Optional React Adapter & DOM Slot Mounting Inside `UIWidget` Panels

- **Current gap**: `mountUI()` reconciles its own DOM subtree (`BrowserView`) from `UIWidget` instances (`Panel`, `Tabs`, `FloatingWindow`, `Modal`, `MessageBoard`, etc.), and `BrowserOptions.decorate` only runs once on element creation. There is no first-class `SlotWidget` / `HostContainerWidget` that lets a host mount an existing React portal or external DOM/canvas layer (e.g., a PDF.js page canvas + text layer + annotation SVG) inside a `Panel` or `FloatingWindow` without the reconciler disturbing child nodes.
- **Requested change**:
  - Add a `DOMSlot` / `MountPoint` widget (or `mountUI` contract preserving child nodes inside a designated `data-four="slot"` widget) with explicit mount/unmount lifecycle hooks.
  - Optionally ship a thin `@fourjs/ui-react` (or `@fourjs/ui/react`) adapter with hooks (`useSceneEditorSession`, `useFourUI`, `<FourPanelHost>`) to bridge React state and `EventSignal` / `EventEmitter` subscriptions cleanly.
- **Impact**: Lets hybrid applications adopt fourJS layout shells, dialogs, floating windows, and inspectors incrementally alongside specialized rendering surfaces.

## 3. Docking / Split-Pane Layouts & Inspector Primitives in `@fourjs/ui`

- **Current gap**: `@fourjs/ui` provides `Panel` (flex), `GridPanel`, `ConstraintPanel`, `FloatingWindow`, `Tabs`, `ScrollView`, `List`, `VirtualList`, `Menu`, `Modal`, `MessageBoard`, and basic form inputs (`Button`, `TextInput`, `Slider`, `Toggle`, `Checkbox`, `RadioButton`, `OptionGroup`). Desktop-class document and scene editors also rely heavily on:
  - Resizable `SplitPane` / docking containers with min/max bounds, collapse toggles, and serializable layout state.
  - Structured inspector primitives: collapsible `Accordion` / `DisclosureSection`, `PropertyRow`, `NumberInput` (step/min/max/units/scrub), `Select` / `Combobox`, `ColorPicker`, and `Toolbar` / `ToolbarSeparator`.
  - A `CommandPalette` UI widget in `@fourjs/ui` wired directly to `CommandPaletteModel` from `@fourjs/ui/editor`.
- **Requested change**: Add these higher-level editor shell primitives to `@fourjs/ui` (and support them in `mountUI()`).
- **Impact**: Reduces bespoke application-side DOM/CSS boilerplate for every editor built on fourJS.

## 4. Ship `.css` Subpath Exports & Explicit Theme Mode Overrides

- **Current gap**: `uiTheme` (`@fourjs/ui`) and `EDITOR_BASE_CSS` (`@fourjs/ui/editor`) are exported only as JavaScript strings. Furthermore, `uiTheme` switches dark mode exclusively via `@media (prefers-color-scheme: dark)` rather than also honoring an explicit theme attribute (such as `[data-four-theme="dark"]` / `[data-four-theme="light"]`).
- **Requested change**:
  - Export static stylesheet entry points (`@fourjs/ui/theme.css`, `@fourjs/ui/editor.css`) alongside the JS string exports so bundlers (Vite, Tailwind/PostCSS, CSP-strict Electron apps without `'unsafe-inline'` style injection) can import and hash them statically.
  - Support explicit theme overrides (`[data-four="root"][data-theme="dark"]` / `[data-theme="light"]`) in `uiTheme` so apps with a manual light/dark toggle do not need to duplicate the dark palette CSS variables.
- **Impact**: Enables strict Content Security Policy (no runtime `<style>` injection required) and seamless integration with app-controlled theme switchers.

## 5. Package Consumption & Build Graph Ergonomics

- **Current gap**:
  - Direct git dependencies (`github:danielsimonjr/fourJS`) are unusable because the repo root is private, `dist/` is gitignored, there is no `prepare` script, and internal manifests use `"workspace:*"`.
  - Workspace package names (`@fourjs/*`) differ from published npm names (`@danielsimonjr/fourjs-*`), requiring import rewrites whenever a consumer switches between local/vendored builds and npm registry releases.
  - `packages/geometry/tsconfig.build.json` omits `../wasm-kernels/tsconfig.build.json` from its `references` array even though `packages/geometry/package.json` depends on `@fourjs/wasm-kernels`, which breaks strict isolated `tsc -b` builds unless patched.
- **Requested change**:
  - Add `{ "path": "../wasm-kernels/tsconfig.build.json" }` to `packages/geometry/tsconfig.build.json`.
  - Either publish under `@fourjs/*` directly (if the npm org scope becomes available) or document a supported switch path / `@danielsimonjr/fourjs-*` alias convention.
  - If git/snapshot consumption is ever desired, provide a reproducible `pack-subset` script or release branch with prebuilt artifacts; otherwise explicitly document npm releases as the supported consumption channel.
- **Impact**: Makes isolated builds (`tsc -b`), CI caching, and upgrading from vendored tarballs to published npm packages frictionless.
