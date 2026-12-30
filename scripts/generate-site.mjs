/** Build the reader reference from the feature catalog and TypeScript exports. */
import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CORE_FEATURES,
  OPTIONAL_MODULES,
  getCoreFeature,
} from '../src/core/features.ts';
import { writeSite } from './site.mjs';

const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const pkg = json('package.json');
const github = pkg.repository.url.replace(
  /^git\+|\.git$/g,
  ''
);
const source = (path) => `${github}/blob/main/${path}`;
const readme = readFileSync('README.md', 'utf8').replaceAll('\r\n', '\n');
const pitch = readme.match(/^\*\*(.+?)\*\*$/m)?.[1];
const install = readme.match(
  /^## Installation\n[^#]*?```sh\n([\s\S]+?)\n```$/m
)?.[1];
const quickStart = readme.match(
  /^## Quick start\n\n```sh\n([\s\S]+?)\n```$/m
)?.[1];
if (!pitch || !install || !quickStart)
  throw new Error('Missing README content');

const catalog = 'src/core/features.ts';
const coordinates = 'src/utils/coordinates.ts';

/** Both modules are standalone. Index only their exports, with the original source paths. */
function api() {
  const scratch = mkdtempSync(join(tmpdir(), 'paperflow-api-'));
  try {
    writeFileSync(join(scratch, 'package.json'), JSON.stringify({ name: pkg.name }));
    for (const path of [catalog, coordinates]) {
      mkdirSync(join(scratch, dirname(path)), { recursive: true });
      copyFileSync(path, join(scratch, path));
    }
    writeFileSync(
      join(scratch, 'src/index.ts'),
      "export * from './core/features';\nexport * from './utils/coordinates';\n"
    );
    execFileSync(process.execPath, [
      fileURLToPath(
        import.meta.resolve('@danielsimonjr/repo-tools/dist/cli.js')
      ),
      'map',
      scratch,
      '--api-surface=out/api.json',
      '--out=out',
    ]);
    const { symbols, unresolved } = json(join(scratch, 'out/api.json'));
    if (unresolved.length || !symbols.length) {
      throw new Error('Incomplete reader reference');
    }
    return symbols.map((item) => ({
      group:
        item.declaredIn === catalog
          ? 'Feature catalog API'
          : 'PDF and screen coordinates',
      name: item.name,
      href: source(`${item.declaredIn}#L${item.line}`),
      description: item.summary,
      signature:
        item.kind === 'function'
          ? `${item.name}(${item.params}): ${item.returnType}`
          : `${item.kind} ${item.name}`,
    }));
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

writeSite(process.argv[2] ?? 'site', {
  name: 'PaperFlow',
  pitch,
  github,
  docs: source('docs/README.md'),
  install,
  quickStart,
  features: ['pages-toc-sidebar', 'draw', 'text-notes'].map((id) => {
    const { name, summary } = getCoreFeature(id);
    return [name, summary];
  }),
  entries: [
    ...CORE_FEATURES.map(({ name, id, summary }) => ({
      group: 'Core features',
      name,
      signature: id,
      description: summary,
      href: source(catalog),
    })),
    ...OPTIONAL_MODULES.map(({ name, id, notice, summary }) => ({
      group: 'Optional modules (off by default)',
      name,
      signature: id,
      description: notice ?? summary,
      href: source(catalog),
    })),
    ...api(),
  ],
});
