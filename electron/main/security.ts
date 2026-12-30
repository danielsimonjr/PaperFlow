/**
 * Security Configuration
 *
 * Sets up Content Security Policy and other security measures
 * for the Electron application.
 */

import { app, BrowserWindow, session, shell } from 'electron';
import type { WebContents, WebPreferences } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';

/**
 * Content Security Policy for production
 *
 * Strict policy: no 'unsafe-inline' or 'unsafe-eval' for scripts. We deliberately
 * keep 'unsafe-inline' for styles only because Tailwind/React inline a small
 * amount of style content; scripts and eval are blocked outright.
 *
 * - Allows scripts only from 'self', 'wasm-unsafe-eval' (local WASM compilation
 *   for Tesseract OCR and fourJS kernels), and blob: (PDF.js worker bootstrap)
 * - Allows blob: URLs for PDF.js worker
 * - Allows data: URLs for fonts and images
 * - Blocks remote code execution and all remote network connections
 */
export const PRODUCTION_CSP = [
  "default-src 'self'",
  // Script: no 'unsafe-inline' / 'unsafe-eval'. 'wasm-unsafe-eval' enables local WASM;
  // blob: needed for PDF.js worker.
  "script-src 'self' 'wasm-unsafe-eval' blob:",
  "worker-src 'self' blob:",
  // Style: 'unsafe-inline' is retained because the renderer uses React inline
  // style={{...}} props (annotation positions, dynamic colors). Removing it
  // breaks the viewer; switching to a nonce/hash strategy is tracked separately.
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

/**
 * Content Security Policy for development
 *
 * More permissive to allow:
 * - Hot module replacement (HMR)
 * - DevTools
 * - Inline scripts and eval (needed for Vite)
 */
export const DEVELOPMENT_CSP = [
  "default-src 'self' http://localhost:* ws://localhost:*",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' http://localhost:* blob:",
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline' http://localhost:*",
  "img-src 'self' data: blob: http://localhost:*",
  "font-src 'self' data: http://localhost:*",
  "connect-src 'self' http://localhost:* ws://localhost:*",
  "frame-src 'none'",
  "object-src 'none'",
].join('; ');

/**
 * Set up Content Security Policy for a window
 *
 * @param window - BrowserWindow to configure
 * @param isDev - Whether running in development mode
 */
export function setupContentSecurityPolicy(window: BrowserWindow, isDev: boolean): void {
  const csp = isDev ? DEVELOPMENT_CSP : PRODUCTION_CSP;

  window.webContents.session.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [csp],
      },
    });
  });
}

/**
 * The one place that names what the web content of the app may do.
 *
 * - externalSchemes: the URL schemes that the app hands to the operating system. Every other
 *   scheme is denied.
 * - permissions: the web permissions that the app origin may get. Every other permission, and
 *   every permission for another origin, is denied. Each entry names the code that needs it.
 */
export const SECURITY_CONFIG = {
  externalSchemes: ['http:', 'https:', 'mailto:'] as readonly string[],
  /** The query keys that a mailto URL may have (lower case). Any other key, such as an attachment, is denied. */
  mailtoKeys: ['to', 'cc', 'bcc', 'subject', 'body'] as readonly string[],
  /** The longest URL, in characters, that the app hands to the operating system. */
  maxExternalUrlLength: 2048,
  permissions: [
    {
      name: 'clipboard-sanitized-write',
      evidence: [
        'src/components/annotations/SelectionPopup.tsx:145 navigator.clipboard.writeText',
        'src/components/ocr/OCRResultsPanel.tsx:45 navigator.clipboard.writeText',
        'src/hooks/useClipboard.ts:47 navigator.clipboard.writeText',
        'src/lib/share/copyLink.ts:7 navigator.clipboard.writeText',
      ],
    },
    {
      name: 'media',
      // Video only: the camera signature tab asks for video and never for audio.
      mediaTypes: ['video'] as readonly string[],
      evidence: [
        'src/components/signatures/CameraSignature.tsx:37 getUserMedia({ video })',
      ],
    },
    {
      name: 'fullscreen',
      evidence: [
        'src/lib/kiosk/kioskMode.ts:386 requestFullscreen',
        'src/stores/kioskStore.ts:159 requestFullscreen',
      ],
    },
  ] as ReadonlyArray<{
    name: string;
    mediaTypes?: readonly string[];
    evidence: readonly string[];
  }>,
};

/**
 * Where the app UI lives: the dev server of a dev run, and the built index file of a production run.
 */
export interface AppLocation {
  /** The Vite dev server URL (VITE_DEV_SERVER_URL) of a dev run. */
  devServerUrl?: string;
  /** The absolute path of the built index.html that the main window loads. */
  indexHtmlPath?: string;
}

/** A function that opens a URL in the system browser or the system mail client. */
export type ExternalOpener = (url: string) => Promise<void> | void;

/** The inputs that the guards of one web contents need. */
export interface GuardDeps {
  isAppUrl: (url: string) => boolean;
  openExternal: ExternalOpener;
}

function normalizeFilePath(filePath: string): string {
  const resolved = path.resolve(filePath);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

/**
 * The dev server URL that the app may load and trust.
 *
 * A packaged build has no dev server, so it ignores the environment value. Use this one value for
 * loadURL and for createAppUrlMatcher.
 */
export function resolveDevServerUrl(
  isPackaged: boolean,
  envUrl: string | undefined
): string | undefined {
  if (isPackaged || !envUrl) return undefined;
  return envUrl;
}

/**
 * Build the function that tells whether a URL is a page of the app itself.
 *
 * A file URL matches only the built index file (a hash or a query does not matter). A web URL
 * matches only the exact origin of the dev server, and only when a dev server is configured.
 */
export function createAppUrlMatcher(location: AppLocation): (url: string) => boolean {
  let devOrigin: string | undefined;
  if (location.devServerUrl) {
    try {
      devOrigin = new URL(location.devServerUrl).origin;
    } catch {
      devOrigin = undefined;
    }
  }
  const indexPath = location.indexHtmlPath ? normalizeFilePath(location.indexHtmlPath) : undefined;

  return (raw: string): boolean => {
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      return false;
    }
    if (url.protocol === 'file:') {
      if (!indexPath) return false;
      try {
        return normalizeFilePath(fileURLToPath(url)) === indexPath;
      } catch {
        return false;
      }
    }
    if (devOrigin && (url.protocol === 'http:' || url.protocol === 'https:')) {
      return url.origin === devOrigin;
    }
    return false;
  };
}

/**
 * Parse a URL that the app may hand to the operating system.
 *
 * The function uses the URL parser. It returns the normalized URL, or null when the scheme is not
 * in SECURITY_CONFIG.externalSchemes, the URL has credentials, a web URL has no host, a mailto URL has a
 * query key that is not in SECURITY_CONFIG.mailtoKeys, the URL is longer than
 * SECURITY_CONFIG.maxExternalUrlLength, or the text is not a URL.
 */
export function parseExternalUrl(raw: string): string | null {
  if (typeof raw !== 'string' || raw === '') return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (!SECURITY_CONFIG.externalSchemes.includes(url.protocol)) return null;
  if (url.username !== '' || url.password !== '') return null;
  if ((url.protocol === 'http:' || url.protocol === 'https:') && url.hostname === '') return null;
  if (url.href.length > SECURITY_CONFIG.maxExternalUrlLength) return null;
  if (url.protocol === 'mailto:') {
    for (const key of url.searchParams.keys()) {
      if (!SECURITY_CONFIG.mailtoKeys.includes(key.toLowerCase())) return null;
    }
  }
  return url.href;
}

/**
 * Decide a permission. Only the app origin may get a permission, and only a permission in
 * SECURITY_CONFIG.permissions. A media permission needs a list of media types, and every type
 * must be in the list of the entry.
 */
export function isPermissionAllowed(
  permission: string,
  requestingUrl: string | undefined,
  isAppUrl: (url: string) => boolean,
  mediaTypes?: readonly string[]
): boolean {
  const entry = SECURITY_CONFIG.permissions.find((p) => p.name === permission);
  if (!entry) return false;
  if (!requestingUrl || !isAppUrl(requestingUrl)) return false;
  if (entry.mediaTypes) {
    return (
      Array.isArray(mediaTypes) &&
      mediaTypes.length > 0 &&
      mediaTypes.every((type) => entry.mediaTypes!.includes(type))
    );
  }
  return true;
}

interface PermissionSession {
  setPermissionRequestHandler: (handler: (...args: any[]) => void) => void; // eslint-disable-line @typescript-eslint/no-explicit-any
  setPermissionCheckHandler: (handler: (...args: any[]) => boolean) => void; // eslint-disable-line @typescript-eslint/no-explicit-any
  setDevicePermissionHandler: (handler: (...args: any[]) => boolean) => void; // eslint-disable-line @typescript-eslint/no-explicit-any
  on: (event: string, listener: (...args: any[]) => void) => unknown; // eslint-disable-line @typescript-eslint/no-explicit-any
}

/**
 * Install the request handler and the check handler of one session. Both answer through
 * isPermissionAllowed, so they always agree. The function also denies every device permission and
 * every device picker (HID, USB and serial).
 */
function installPermissionHandlers(
  targetSession: PermissionSession,
  isAppUrl: (url: string) => boolean
): void {
  targetSession.setPermissionRequestHandler(
    (_webContents: unknown, permission: string, callback: (granted: boolean) => void, details?: { requestingUrl?: string; mediaTypes?: string[] }) => {
      const granted = isPermissionAllowed(permission, details?.requestingUrl, isAppUrl, details?.mediaTypes);
      if (!granted) {
        console.warn(`Denied permission request: ${permission}`);
      }
      callback(granted);
    }
  );
  // The app uses no HID, USB or serial device: grant no device permission and let no picker open.
  targetSession.setDevicePermissionHandler(() => false);
  for (const eventName of ['select-hid-device', 'select-usb-device', 'select-serial-port']) {
    targetSession.on(eventName, (event: { preventDefault: () => void }, _details: unknown, callback: (id: string) => void) => {
      event.preventDefault();
      callback('');
    });
  }
  targetSession.setPermissionCheckHandler(
    (_webContents: unknown, permission: string, _requestingOrigin: string, details?: { requestingUrl?: string; mediaType?: string }) => {
      const mediaType = details?.mediaType;
      const mediaTypes = mediaType === 'video' || mediaType === 'audio' ? [mediaType] : undefined;
      return isPermissionAllowed(permission, details?.requestingUrl, isAppUrl, mediaTypes);
    }
  );
}

/**
 * Apply the session level security settings of the app to the default session.
 *
 * The function installs the permission request handler and the permission check handler. It sets
 * no certificate handler, so Chromium verifies every certificate. It sets no request filter, so
 * the update check keeps working; the Content Security Policy limits the requests of the page.
 */
export function applySecurityDefaults(isAppUrl: (url: string) => boolean): void {
  installPermissionHandlers(session.defaultSession as unknown as PermissionSession, isAppUrl);
}

/**
 * Validate the web preferences that a window is created with.
 *
 * A web contents has no method that returns its preferences, so the check runs on the options
 * before `new BrowserWindow`. An option that is not set has the Electron default, which is secure.
 * The function logs each issue and returns false when it finds one. It does not block the window.
 */
export function validateWebPreferences(options: WebPreferences | undefined): boolean {
  const prefs = options ?? {};
  const issues: string[] = [];

  if (prefs.contextIsolation === false) {
    issues.push('contextIsolation should be enabled');
  }

  if (prefs.nodeIntegration) {
    issues.push('nodeIntegration should be disabled');
  }

  if (prefs.nodeIntegrationInWorker) {
    issues.push('nodeIntegrationInWorker should be disabled');
  }

  if (prefs.sandbox === false) {
    issues.push('sandbox should be enabled');
  }

  if (prefs.webviewTag) {
    issues.push('webviewTag should be disabled');
  }

  if (prefs.allowRunningInsecureContent) {
    issues.push('allowRunningInsecureContent should be disabled');
  }

  if (issues.length > 0) {
    console.warn('Security configuration issues:', issues);
    return false;
  }

  return true;
}

/**
 * Open a URL outside the app. A failure is logged and never thrown.
 */
function openOutside(openExternal: ExternalOpener, url: string): void {
  try {
    Promise.resolve(openExternal(url)).catch((error: unknown) => {
      console.warn(`Could not open ${url} outside the app:`, error);
    });
  } catch (error) {
    console.warn(`Could not open ${url} outside the app:`, error);
  }
}

/**
 * Never create a window from window.open or target=_blank. An http, https or mailto URL goes to
 * the system. Every other URL is denied.
 */
export function preventNewWindows(
  contents: Pick<WebContents, 'setWindowOpenHandler'>,
  openExternal: ExternalOpener
): void {
  contents.setWindowOpenHandler(({ url }) => {
    const safeUrl = parseExternalUrl(url);
    if (safeUrl) {
      openOutside(openExternal, safeUrl);
    } else {
      console.warn(`Blocked window.open for: ${url}`);
    }
    return { action: 'deny' };
  });
}

interface NavigationDetails {
  url?: string;
  isMainFrame?: boolean;
  preventDefault: () => void;
}

/**
 * Prevent navigation away from the app, in the main frame, in a frame and by redirect.
 *
 * A navigation of the main frame to an http, https or mailto URL opens that URL outside the app.
 * Both the will-navigate event and the will-frame-navigate event can report one navigation, so
 * the same URL opens only once within one second. A redirect or a subframe never opens a URL.
 */
export function preventUntrustedNavigation(
  contents: Pick<WebContents, 'on'>,
  isAppUrl: (url: string) => boolean,
  openExternal: ExternalOpener
): void {
  let lastOpened: { url: string; at: number } | undefined;

  const block = (details: NavigationDetails, legacyUrl: unknown, openOutsideApp: boolean): void => {
    const url = details.url ?? (typeof legacyUrl === 'string' ? legacyUrl : '');
    if (isAppUrl(url)) return;
    details.preventDefault();
    if (!openOutsideApp) {
      console.warn(`Blocked navigation to: ${url}`);
      return;
    }
    const safeUrl = parseExternalUrl(url);
    if (!safeUrl) {
      console.warn(`Blocked navigation to: ${url}`);
      return;
    }
    const now = Date.now();
    if (lastOpened && lastOpened.url === safeUrl && now - lastOpened.at < 1000) return;
    lastOpened = { url: safeUrl, at: now };
    openOutside(openExternal, safeUrl);
  };

  contents.on('will-navigate', ((details: NavigationDetails, legacyUrl?: unknown) =>
    block(details, legacyUrl, true)) as never);
  contents.on('will-frame-navigate', ((details: NavigationDetails) =>
    block(details, undefined, details.isMainFrame !== false)) as never);
  contents.on('will-redirect', ((details: NavigationDetails, legacyUrl?: unknown) =>
    block(details, legacyUrl, false)) as never);
}

/**
 * Install every guard on one web contents: the window.open handler, the navigation guards, the
 * webview ban and the permission handlers.
 */
export function guardWebContents(contents: WebContents, deps: GuardDeps): void {
  preventNewWindows(contents, deps.openExternal);
  preventUntrustedNavigation(contents, deps.isAppUrl, deps.openExternal);
  contents.on('will-attach-webview', ((event: { preventDefault: () => void }) => {
    event.preventDefault();
  }) as never);
  installPermissionHandlers(contents.session as unknown as PermissionSession, deps.isAppUrl);
}

/**
 * Guard every web contents of the app, now and later.
 *
 * The listener of web-contents-created runs for each window, hidden window and child contents, so
 * a window that the app creates after startup is guarded too. Call this before the first window
 * is created.
 */
export function installSecurityGuards(location: AppLocation): void {
  const isAppUrl = createAppUrlMatcher(location);
  const openExternal: ExternalOpener = (url) => shell.openExternal(url);
  app.on('web-contents-created', (_event, contents) => {
    guardWebContents(contents, { isAppUrl, openExternal });
  });
}
