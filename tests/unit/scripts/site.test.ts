import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { CORE_FEATURES, OPTIONAL_MODULES } from '../../../src/core/features';

it('builds repeatable project pages from the source catalog and API', () => {
  const out = mkdtempSync(join(tmpdir(), 'paperflow-site-'));
  function build() {
    execFileSync('bun', ['run', 'docs:site', out]);
    return ['index.html', 'api/index.html'].map((path) =>
      readFileSync(join(out, path), 'utf8')
    );
  }

  try {
    const pages = build();
    expect(build()).toEqual(pages);
    const [home, api] = pages.map((html) =>
      new DOMParser().parseFromString(html, 'text/html')
    );
    expect(home.querySelector('h1')?.textContent).toBe('PaperFlow');
    expect(home.body.textContent).toContain('bun install --frozen-lockfile');
    expect(home.body.textContent).toContain('npm run dev');
    expect(home.querySelector('a[href="api/"]')).not.toBeNull();
    expect(api.querySelector('a[href="../"]')).not.toBeNull();
    for (const page of [home, api]) {
      const coffee = page.querySelector(
        'a[href="https://buymeacoffee.com/danielsimonjr"]'
      );
      expect(coffee?.textContent).toBe('Buy me a coffee');
      expect(coffee?.getAttribute('target')).toBe('_blank');
      expect(coffee?.getAttribute('rel')).toBe('noopener');
      expect(
        page.querySelector(
          '[href^="/"],[src^="/"],[href*="npmjs.com"],script[src]'
        )
      ).toBeNull();
    }
    const text = api.body.textContent;
    for (const feature of CORE_FEATURES)
      expect(text).toContain(feature.summary);
    for (const module of OPTIONAL_MODULES) {
      expect(text).toContain(module.name);
      expect(text).toContain(module.notice ?? module.summary);
    }
    expect(text).toContain('getCoreFeature(id: CoreFeatureId): CoreFeature');
    expect(text).toContain(
      'pdfToScreen(point: Point, context: TransformContext): Point'
    );
    expect(
      api.querySelector('a[href*="src/utils/coordinates.ts#L"]')
    ).not.toBeNull();
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}, 60_000);
