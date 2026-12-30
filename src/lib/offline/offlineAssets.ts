/**
 * Offline Runtime Asset URL Resolution
 *
 * Resolves local URLs for PDF.js (worker, CMaps, standard fonts) and
 * Tesseract.js (worker, WASM cores, language traineddata) across Electron
 * (`file://` / `./`), root web (`/`), and subpath web (`/paperflow/editor/`)
 * deployments without any runtime CDN requests.
 */

/**
 * Options controlling how offline asset base and absolute URLs are resolved.
 */
export interface AssetResolutionOptions {
  /** Override base URL (defaults to `import.meta.env.BASE_URL` or `'/'`). */
  baseUrl?: string;
  /** Override Electron / `file:` protocol detection. */
  isElectron?: boolean;
  /** Override the current page URL used to compute absolute worker asset URLs. */
  locationHref?: string;
}

/**
 * Local PDF.js runtime asset configuration.
 */
export interface PdfJsAssetConfig {
  /** URL of the local PDF.js web worker script. */
  workerSrc: string;
  /** Trailing-slash URL of the local PDF.js CMap directory. */
  cMapUrl: string;
  /** Indicates CMaps are stored in binary-packed `.bcmap` format. */
  cMapPacked: true;
  /** Trailing-slash URL of the local PDF.js standard fonts directory. */
  standardFontDataUrl: string;
}

/**
 * Local Tesseract.js runtime asset configuration.
 */
export interface TesseractAssetConfig {
  /** URL of the local Tesseract.js worker script. */
  workerPath: string;
  /** URL of the local directory containing `tesseract-core-*.wasm.js` bundles. */
  corePath: string;
  /** URL of the local directory containing `*.traineddata.gz` language files. */
  langPath: string;
  /** Disables `blob:` worker bootstrapping so local `file://` and strict CSP work cleanly. */
  workerBlobURL: false;
  /** Indicates local language files are gzip-compressed (`.traineddata.gz`). */
  gzip: true;
}

function ensureTrailingSlash(value: string): string {
  return value.endsWith('/') ? value : `${value}/`;
}

function detectElectron(options?: AssetResolutionOptions): boolean {
  if (typeof options?.isElectron === 'boolean') {
    return options.isElectron;
  }
  if (options?.locationHref?.startsWith('file:')) {
    return true;
  }
  if (typeof window !== 'undefined') {
    const win = window as Window & { electron?: unknown };
    if (typeof win.electron !== 'undefined') {
      return true;
    }
    if (window.location?.protocol === 'file:') {
      return true;
    }
  }
  return false;
}

function getEffectiveLocationHref(
  options: AssetResolutionOptions | undefined,
  isElectron: boolean
): string | undefined {
  if (options?.locationHref) {
    return options.locationHref;
  }
  if (typeof window === 'undefined' || !window.location?.href) {
    return undefined;
  }
  const href = window.location.href;
  if (href === 'about:blank') {
    return undefined;
  }
  // Avoid resolving mocked Electron relative paths against an http:// test location
  if (options?.isElectron !== undefined && isElectron !== href.startsWith('file:')) {
    return undefined;
  }
  return href;
}

function resolveMaybeAbsoluteUrl(relativeOrRootPath: string, locationHref?: string): string {
  if (!locationHref) {
    return relativeOrRootPath;
  }
  try {
    return new URL(relativeOrRootPath, locationHref).href;
  } catch {
    return relativeOrRootPath;
  }
}

/**
 * Resolves the normalized trailing-slash asset base URL for the current runtime.
 *
 * Returns `'./'` under Electron / `file:` protocol (unless an explicit `baseUrl`
 * is provided), or the configured Vite `BASE_URL` (e.g. `'/'` or `'/paperflow/editor/'`)
 * on web deployments.
 *
 * @param options Optional overrides for testing or custom deployment environments.
 * @returns Normalized base URL ending with `'/'`.
 */
export function resolveAssetBaseUrl(options?: AssetResolutionOptions): string {
  if (options?.baseUrl !== undefined && options.baseUrl.length > 0) {
    return ensureTrailingSlash(options.baseUrl);
  }

  if (detectElectron(options)) {
    return './';
  }

  const envBase =
    typeof import.meta !== 'undefined' &&
    typeof import.meta.env !== 'undefined' &&
    typeof import.meta.env.BASE_URL === 'string' &&
    import.meta.env.BASE_URL.length > 0
      ? import.meta.env.BASE_URL
      : '/';

  return ensureTrailingSlash(envBase);
}

/**
 * Builds local offline asset paths for PDF.js worker, CMaps, and standard fonts.
 *
 * @param options Optional overrides for base URL or runtime environment.
 * @returns PDF.js asset configuration pointing exclusively to bundled local files.
 */
export function getPdfJsAssetConfig(options?: AssetResolutionOptions): PdfJsAssetConfig {
  const base = resolveAssetBaseUrl(options);
  return {
    workerSrc: `${base}pdf.worker.min.js`,
    cMapUrl: `${base}pdfjs/cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${base}pdfjs/standard_fonts/`,
  };
}

/**
 * Builds local offline asset paths for Tesseract.js OCR worker, WASM cores, and language data.
 *
 * When a valid page URL is available, paths are resolved to absolute URLs against the
 * page URL so relative fetches inside `tesseract/worker.min.js` always target the
 * correct directory under both `file://` (Electron) and web subpath deployments.
 *
 * @param options Optional overrides for base URL, runtime environment, or page URL.
 * @returns Tesseract.js worker options pointing exclusively to bundled local files.
 */
export function getTesseractAssetConfig(options?: AssetResolutionOptions): TesseractAssetConfig {
  const isElectron = detectElectron(options);
  const base = resolveAssetBaseUrl(options);
  const locationHref = getEffectiveLocationHref(options, isElectron);

  return {
    workerPath: resolveMaybeAbsoluteUrl(`${base}tesseract/worker.min.js`, locationHref),
    corePath: resolveMaybeAbsoluteUrl(`${base}tesseract/core`, locationHref),
    langPath: resolveMaybeAbsoluteUrl(`${base}tesseract/lang-data`, locationHref),
    workerBlobURL: false,
    gzip: true,
  };
}
