import { describe, it, expect } from 'vitest';
import {
  resolveAssetBaseUrl,
  getPdfJsAssetConfig,
  getTesseractAssetConfig,
} from '@/lib/offline/offlineAssets';

describe('offlineAssets', () => {
  describe('resolveAssetBaseUrl', () => {
    it('returns ./ for Electron file:// runtime', () => {
      expect(resolveAssetBaseUrl({ isElectron: true })).toBe('./');
      expect(
        resolveAssetBaseUrl({
          locationHref: 'file:///C:/Program%20Files/PaperFlow/resources/app.asar/dist/index.html#/',
        })
      ).toBe('./');
    });

    it('returns / for root web deployment', () => {
      expect(resolveAssetBaseUrl({ isElectron: false, baseUrl: '/' })).toBe('/');
    });

    it('normalizes trailing slash for subpath web deployment', () => {
      expect(resolveAssetBaseUrl({ isElectron: false, baseUrl: '/paperflow/editor' })).toBe(
        '/paperflow/editor/'
      );
      expect(resolveAssetBaseUrl({ isElectron: false, baseUrl: '/paperflow/editor/' })).toBe(
        '/paperflow/editor/'
      );
    });
  });

  describe('getPdfJsAssetConfig', () => {
    it('resolves relative local paths for Electron (file:)', () => {
      const config = getPdfJsAssetConfig({ isElectron: true });
      expect(config).toEqual({
        workerSrc: './pdf.worker.min.js',
        cMapUrl: './pdfjs/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: './pdfjs/standard_fonts/',
      });
    });

    it('resolves root-relative local paths for root web (/)', () => {
      const config = getPdfJsAssetConfig({ isElectron: false, baseUrl: '/' });
      expect(config).toEqual({
        workerSrc: '/pdf.worker.min.js',
        cMapUrl: '/pdfjs/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: '/pdfjs/standard_fonts/',
      });
    });

    it('resolves subpath-prefixed local paths for subpath web (/paperflow/editor/)', () => {
      const config = getPdfJsAssetConfig({
        isElectron: false,
        baseUrl: '/paperflow/editor/',
      });
      expect(config).toEqual({
        workerSrc: '/paperflow/editor/pdf.worker.min.js',
        cMapUrl: '/paperflow/editor/pdfjs/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: '/paperflow/editor/pdfjs/standard_fonts/',
      });
    });
  });

  describe('getTesseractAssetConfig', () => {
    it('resolves absolute file:// URLs for Electron runtime', () => {
      const config = getTesseractAssetConfig({
        isElectron: true,
        locationHref:
          'file:///C:/Program%20Files/PaperFlow/resources/app.asar/dist/index.html#/',
      });
      expect(config).toEqual({
        workerPath:
          'file:///C:/Program%20Files/PaperFlow/resources/app.asar/dist/tesseract/worker.min.js',
        corePath:
          'file:///C:/Program%20Files/PaperFlow/resources/app.asar/dist/tesseract/core',
        langPath:
          'file:///C:/Program%20Files/PaperFlow/resources/app.asar/dist/tesseract/lang-data',
        workerBlobURL: false,
        gzip: true,
      });
    });

    it('returns relative ./ paths for Electron when no file:// locationHref is available', () => {
      const config = getTesseractAssetConfig({ isElectron: true });
      expect(config).toEqual({
        workerPath: './tesseract/worker.min.js',
        corePath: './tesseract/core',
        langPath: './tesseract/lang-data',
        workerBlobURL: false,
        gzip: true,
      });
    });

    it('resolves absolute origin URLs for root web (/)', () => {
      const config = getTesseractAssetConfig({
        isElectron: false,
        baseUrl: '/',
        locationHref: 'https://paperflow.example/editor/doc-42',
      });
      expect(config).toEqual({
        workerPath: 'https://paperflow.example/tesseract/worker.min.js',
        corePath: 'https://paperflow.example/tesseract/core',
        langPath: 'https://paperflow.example/tesseract/lang-data',
        workerBlobURL: false,
        gzip: true,
      });
    });

    it('resolves absolute subpath URLs for subpath web (/paperflow/editor/)', () => {
      const config = getTesseractAssetConfig({
        isElectron: false,
        baseUrl: '/paperflow/editor/',
        locationHref: 'https://danielsimonjr.github.io/paperflow/editor/view/123',
      });
      expect(config).toEqual({
        workerPath: 'https://danielsimonjr.github.io/paperflow/editor/tesseract/worker.min.js',
        corePath: 'https://danielsimonjr.github.io/paperflow/editor/tesseract/core',
        langPath: 'https://danielsimonjr.github.io/paperflow/editor/tesseract/lang-data',
        workerBlobURL: false,
        gzip: true,
      });
    });

    it('never references external CDN domains', () => {
      for (const config of [
        getTesseractAssetConfig({ isElectron: true }),
        getTesseractAssetConfig({ isElectron: false, baseUrl: '/', locationHref: 'https://app.local/' }),
        getTesseractAssetConfig({
          isElectron: false,
          baseUrl: '/paperflow/editor/',
          locationHref: 'https://app.local/paperflow/editor/',
        }),
      ]) {
        const joined = `${config.workerPath} ${config.corePath} ${config.langPath}`;
        expect(joined).not.toMatch(/jsdelivr|unpkg|cdnjs|fonts\.googleapis/);
      }
    });
  });
});
