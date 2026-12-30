// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { PluginOption } from 'vite';
import {
  createPwaOptions,
  createViteConfig,
  DEFAULT_WEB_BUILD_BASE,
  normalizeBasePath,
} from '../../../vite.config';

function flattenPluginNames(plugins: PluginOption[] | undefined): string[] {
  const names: string[] = [];
  const visit = (item: PluginOption): void => {
    if (!item || typeof item === 'boolean') return;
    if (Array.isArray(item)) {
      item.forEach(visit);
      return;
    }
    if (typeof item === 'object' && 'name' in item && typeof item.name === 'string') {
      names.push(item.name);
    }
  };
  (plugins ?? []).forEach(visit);
  return names;
}

describe('vite.config PWA & subpath configuration', () => {
  const savedEnv = {
    ELECTRON: process.env.ELECTRON,
    VITE_BASE_PATH: process.env.VITE_BASE_PATH,
    npm_lifecycle_event: process.env.npm_lifecycle_event,
  };

  beforeEach(() => {
    delete process.env.ELECTRON;
    delete process.env.VITE_BASE_PATH;
    delete process.env.npm_lifecycle_event;
  });

  afterEach(() => {
    for (const [key, value] of Object.entries(savedEnv)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });

  it('normalizes web and Electron base paths consistently', () => {
    expect(normalizeBasePath('/')).toBe('/');
    expect(normalizeBasePath('')).toBe('/');
    expect(normalizeBasePath('./')).toBe('./');
    expect(normalizeBasePath('.')).toBe('./');
    expect(normalizeBasePath('/paperflow/editor')).toBe('/paperflow/editor/');
    expect(normalizeBasePath('/paperflow/editor/')).toBe('/paperflow/editor/');
    expect(normalizeBasePath('paperflow/editor')).toBe('/paperflow/editor/');
  });

  it('uses /paperflow/editor/ base and enables VitePWA for web production builds', () => {
    const config = createViteConfig({ command: 'build' });
    expect(config.base).toBe(DEFAULT_WEB_BUILD_BASE);
    expect(config.base).toBe('/paperflow/editor/');

    const pluginNames = flattenPluginNames(config.plugins);
    expect(pluginNames.some((name) => name.includes('pwa'))).toBe(true);
  });

  it('uses / base for local dev server unless VITE_BASE_PATH is set', () => {
    expect(createViteConfig({ command: 'serve' }).base).toBe('/');

    process.env.VITE_BASE_PATH = '/custom/editor';
    expect(createViteConfig({ command: 'serve' }).base).toBe('/custom/editor/');
    expect(createViteConfig({ command: 'build' }).base).toBe('/custom/editor/');
  });

  it('uses ./ base and disables VitePWA for Electron builds', () => {
    process.env.ELECTRON = 'true';
    const electronConfig = createViteConfig({ command: 'build' });
    expect(electronConfig.base).toBe('./');
    expect(
      flattenPluginNames(electronConfig.plugins).some((name) => name.includes('pwa'))
    ).toBe(false);

    delete process.env.ELECTRON;
    process.env.npm_lifecycle_event = 'electron:build-web';
    const lifecycleElectronConfig = createViteConfig({ command: 'build' });
    expect(lifecycleElectronConfig.base).toBe('./');
    expect(
      flattenPluginNames(lifecycleElectronConfig.plugins).some((name) => name.includes('pwa'))
    ).toBe(false);
  });

  it('configures manifest scope/start_url and Workbox precache for workers and OCR data', () => {
    const pwa = createPwaOptions('/paperflow/editor/');
    const manifest = pwa.manifest;
    expect(manifest).toBeTruthy();
    if (!manifest || typeof manifest === 'boolean') {
      throw new Error('Expected PWA manifest object');
    }

    expect(manifest.id).toBe('/paperflow/editor/');
    expect(manifest.scope).toBe('/paperflow/editor/');
    expect(manifest.start_url).toBe('/paperflow/editor/');
    expect(manifest.icons?.map((icon) => icon.src)).toEqual([
      'icons/icon-192.png',
      'icons/icon-512.png',
      'icons/maskable-icon.png',
    ]);

    const workbox = pwa.workbox;
    expect(workbox).toBeTruthy();
    expect(workbox?.navigateFallback).toBe('/paperflow/editor/index.html');
    expect(workbox?.maximumFileSizeToCacheInBytes).toBe(6 * 1024 * 1024);

    // Precache patterns cover app shell, JS workers/LSTM cores, and eng.traineddata.gz
    expect(workbox?.globPatterns).toContain('**/*.{js,css,html,ico,png,svg,woff2}');
    expect(workbox?.globPatterns).toContain('tesseract/lang-data/eng.traineddata.gz');

    // Ignores exclude bulk PDF.js cmaps/fonts and legacy non-LSTM cores, NOT workers or LSTM cores
    const ignores = workbox?.globIgnores ?? [];
    expect(ignores).toContain('pdfjs/**');
    expect(ignores).toContain('tesseract/core/tesseract-core.wasm.js');
    expect(ignores).toContain('tesseract/core/tesseract-core-simd.wasm.js');
    expect(ignores).toContain('tesseract/core/tesseract-core-relaxedsimd.wasm.js');
    expect(ignores).not.toContain('tesseract/**');
    expect(ignores.some((pattern) => pattern.includes('lstm'))).toBe(false);
    expect(ignores.some((pattern) => pattern.includes('worker'))).toBe(false);

    // Runtime caching keeps CacheFirst rules for /pdfjs/ and /tesseract/
    const runtimeCaching = workbox?.runtimeCaching ?? [];
    const pdfjsRule = runtimeCaching.find(
      (rule) => rule.urlPattern instanceof RegExp && rule.urlPattern.test('/paperflow/editor/pdfjs/cmaps/test.bcmap')
    );
    const tesseractRule = runtimeCaching.find(
      (rule) =>
        rule.urlPattern instanceof RegExp &&
        rule.urlPattern.test('/paperflow/editor/tesseract/core/tesseract-core.wasm.js')
    );
    expect(pdfjsRule?.handler).toBe('CacheFirst');
    expect(tesseractRule?.handler).toBe('CacheFirst');
  });
});
