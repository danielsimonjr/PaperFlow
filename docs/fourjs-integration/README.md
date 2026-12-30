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
