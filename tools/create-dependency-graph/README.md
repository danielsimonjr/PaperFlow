# create-dependency-graph

PaperFlow repository tool. Scans the TypeScript codebase and regenerates the dependency
documentation in `docs/architecture/`.

## Usage

```bash
npx tsx tools/create-dependency-graph/create-dependency-graph.ts [--root=<path>] [--include-tests|-t] [--help]
```

There is no npm script for this tool; run it with `tsx` as shown. After a build the package bin
`create-dependency-graph` also works (`node dist/create-dependency-graph.js`).

## Output

- `docs/architecture/DEPENDENCY_GRAPH.md` - Markdown documentation
- `docs/architecture/dependency-graph.json` - JSON data structure
- `docs/architecture/dependency-graph.yaml` - YAML data structure

## Features

- Scans all TypeScript files in `src/`
- Parses imports and exports
- Categorizes files into logical modules
- Detects circular dependencies
- Generates statistics (file count, export count, etc.)
- Produces human-readable Markdown plus machine-readable JSON and YAML

## Generated documentation includes

- External dependencies (npm packages)
- Node.js built-in dependencies
- Internal dependencies (relative imports)
- Exported classes, interfaces, functions, constants
- Circular dependency analysis
- Visual dependency graph (Mermaid diagram)
- Summary statistics

## Adding new tools

1. Create a new `.ts` file in this directory.
2. Document the tool in this README and in `tools/README.md`.
3. Run typecheck before committing: `npm run typecheck`.
