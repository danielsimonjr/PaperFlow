# Repository tools

Three standalone CLI utilities live in `tools/`. Each has its own `package.json` and is run with
`tsx` from the repository root. None of them is wired into the root `package.json` scripts or into
CI; run them by hand when you need them.

## chunking-for-files

Splits a large file into heading-level chunks with a JSON manifest (markdown, JSON, TypeScript), and
merges the chunks back. Detects edits through content hashes.

```bash
npx tsx tools/chunking-for-files/chunking-for-files.ts split <file> [-o dir] [--level n] [--type t] [--dry-run]
npx tsx tools/chunking-for-files/chunking-for-files.ts merge <manifest.json>
npx tsx tools/chunking-for-files/chunking-for-files.ts status <manifest.json>
```

Package: `chunking-for-files` v1.0.0, no runtime dependencies.

## compress-for-context

Compresses or decompresses files for LLM context windows, with per-format strategies (JSON key
abbreviation, markdown whitespace, code comment removal).

```bash
npx tsx tools/compress-for-context/compress-for-context.ts <input> [options]
```

Options: `-o/--output`, `-f/--format`, `-l/--level`, `-b/--batch`, `-r/--recursive`, `-p/--pattern`,
`-d/--decompress`, `--dry-run`.

Package: `compress-for-context` v1.0.0, no runtime dependencies. Known mismatch: the help banner
prints "v2.0.0" while `package.json` says 1.0.0.

## create-dependency-graph

Scans the TypeScript codebase and regenerates `docs/architecture/DEPENDENCY_GRAPH.md`,
`dependency-graph.json` and `dependency-graph.yaml`. See
[create-dependency-graph/README.md](create-dependency-graph/README.md).

```bash
npx tsx tools/create-dependency-graph/create-dependency-graph.ts [--root=<path>] [--include-tests|-t]
```

Package: `create-dependency-graph` v1.0.0, depends on `js-yaml`.

## Known limits

- The root `package.json` has no script entries for these tools, and no CI workflow runs them.
- `tools/compress-for-context/compress-for-context.ts` reports the wrong version in its help banner.
- `tools/create-dependency-graph/create-dependency-graph.ts` header comment shows a flat path
  (`tools/create-dependency-graph.ts`); the real path is the nested one shown above.
- `tools/chunking-for-files/package.json` still carries the old "DeepThinking MCP" author name.
