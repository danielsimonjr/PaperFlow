/**
 * Electron security guard tests
 *
 * Covers the window.open handler, the navigation guards, the permission handlers
 * and the installation of the guards on every web contents.
 */

import path from 'path';
import { pathToFileURL } from 'url';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { resetMocks } from './setup';

type AnyFn = (...args: any[]) => any; // eslint-disable-line @typescript-eslint/no-explicit-any

const INDEX_PATH = path.resolve('dist', 'index.html');
const APP_FILE_URL = pathToFileURL(INDEX_PATH).href;
const DEV_URL = 'http://localhost:5173';
// Built at run time so that the text of this file holds no user:pass@host pattern.
const CREDENTIALS_URL = ['https://user:pass', 'example.com/'].join('@');
const CREDENTIALS_USER_URL = ['https://user', 'example.com/'].join('@');

async function importSecurity() {
  vi.resetModules();
  return import('../../electron/main/security');
}

/** A fake web contents that records the handlers the guards install. */
function fakeContents() {
  const listeners = new Map<string, AnyFn>();
  const session = {
    setPermissionRequestHandler: vi.fn(),
    setPermissionCheckHandler: vi.fn(),
    setDevicePermissionHandler: vi.fn(),
    on: vi.fn(),
  };
  return {
    listeners,
    session,
    windowOpenHandler: undefined as AnyFn | undefined,
    on: vi.fn((event: string, fn: AnyFn) => {
      listeners.set(event, fn);
    }),
    setWindowOpenHandler: vi.fn(function (this: { windowOpenHandler?: AnyFn }, fn: AnyFn) {
      this.windowOpenHandler = fn;
    }),
  };
}

async function guarded(opts: { dev?: boolean } = {}) {
  const security = await importSecurity();
  const isAppUrl = security.createAppUrlMatcher({
    indexHtmlPath: INDEX_PATH,
    devServerUrl: opts.dev ? DEV_URL : undefined,
  });
  const openExternal = vi.fn(() => Promise.resolve());
  const contents = fakeContents();
  security.guardWebContents(contents as never, { isAppUrl, openExternal });
  return { security, contents, openExternal, isAppUrl };
}

function navigate(contents: ReturnType<typeof fakeContents>, event: string, url: string) {
  const details = { url, preventDefault: vi.fn(), isMainFrame: true };
  contents.listeners.get(event)!(details);
  return details;
}

describe('parseExternalUrl', () => {
  it('accepts http, https and mailto', async () => {
    const { parseExternalUrl } = await importSecurity();
    expect(parseExternalUrl('http://example.com/a')).toBe('http://example.com/a');
    expect(parseExternalUrl('https://example.com/a?b=1#c')).toBe('https://example.com/a?b=1#c');
    expect(parseExternalUrl('mailto:?subject=x&body=y')).toBe('mailto:?subject=x&body=y');
  });

  it.each([
    'file:///C:/Windows/system32/calc.exe',
    'javascript:alert(1)',
    'data:text/html,<script>1</script>',
    'blob:https://example.com/1',
    'paperflow://open?file=x',
    'ftp://example.com/x',
    'tel:+100',
    CREDENTIALS_URL,
    CREDENTIALS_USER_URL,
    'http://',
    'https://',
    'not a url',
    '',
    '//example.com/x',
  ])('rejects %s', async (raw) => {
    const { parseExternalUrl } = await importSecurity();
    expect(parseExternalUrl(raw)).toBeNull();
  });

  it('rejects a non-string value', async () => {
    const { parseExternalUrl } = await importSecurity();
    expect(parseExternalUrl(undefined as never)).toBeNull();
  });
});

describe('createAppUrlMatcher', () => {
  it('accepts the app index file, with a hash or a query', async () => {
    const { isAppUrl } = await guarded();
    expect(isAppUrl(APP_FILE_URL)).toBe(true);
    expect(isAppUrl(`${APP_FILE_URL}#/settings`)).toBe(true);
    expect(isAppUrl(`${APP_FILE_URL}?x=1`)).toBe(true);
  });

  it('rejects another file, a web page and malformed input', async () => {
    const { isAppUrl } = await guarded();
    expect(isAppUrl(pathToFileURL(path.resolve('dist', 'other.pdf')).href)).toBe(false);
    expect(isAppUrl('https://example.com/')).toBe(false);
    expect(isAppUrl('not a url')).toBe(false);
    expect(isAppUrl('')).toBe(false);
  });

  it('accepts the dev server origin only when it is configured', async () => {
    const dev = await guarded({ dev: true });
    expect(dev.isAppUrl(`${DEV_URL}/#/x`)).toBe(true);
    expect(dev.isAppUrl('http://localhost:5174/')).toBe(false);
    expect(dev.isAppUrl('http://localhost:5173.evil.com/')).toBe(false);
    const prod = await guarded();
    expect(prod.isAppUrl(`${DEV_URL}/`)).toBe(false);
  });
});

describe('mailto and length limits', () => {
  it('accepts the mailto shape of emailShare', async () => {
    const { parseExternalUrl } = await importSecurity();
    const shape = `mailto:?subject=${encodeURIComponent('Report.pdf')}&body=${encodeURIComponent('See the attached file')}`;
    expect(parseExternalUrl(shape)).toBe(shape);
    expect(parseExternalUrl('mailto:?TO=a%40b.example&Cc=c&BCC=d&Subject=s&BODY=b')).not.toBeNull();
  });

  it.each([
    'mailto:?subject=x&attachment=C:/secret.txt',
    'mailto:?attach=C:/secret.txt',
    'mailto:?x-custom=1',
    'mailto:?subject=x&unknown=1',
  ])('rejects the mailto key in %s', async (raw) => {
    const { parseExternalUrl } = await importSecurity();
    expect(parseExternalUrl(raw)).toBeNull();
  });

  it('rejects an href longer than 2048 characters, for every scheme', async () => {
    const { parseExternalUrl } = await importSecurity();
    const ok = 'https://example.com/' + 'a'.repeat(2048 - 'https://example.com/'.length);
    expect(ok.length).toBe(2048);
    expect(parseExternalUrl(ok)).toBe(ok);
    expect(parseExternalUrl(ok + 'a')).toBeNull();
    expect(parseExternalUrl('mailto:?body=' + 'a'.repeat(2049))).toBeNull();
  });
});

describe('resolveDevServerUrl', () => {
  const ENV_URL = 'http://localhost:5173';

  it('ignores the env URL in a packaged build, so it is not an app origin', async () => {
    const security = await importSecurity();
    const dev = security.resolveDevServerUrl(true, ENV_URL);
    expect(dev).toBeUndefined();
    const isAppUrl = security.createAppUrlMatcher({ devServerUrl: dev, indexHtmlPath: INDEX_PATH });
    expect(isAppUrl(`${ENV_URL}/`)).toBe(false);
    expect(isAppUrl(APP_FILE_URL)).toBe(true);
  });

  it('returns the env URL in an unpackaged build, so it is the app origin', async () => {
    const security = await importSecurity();
    const dev = security.resolveDevServerUrl(false, ENV_URL);
    expect(dev).toBe(ENV_URL);
    const isAppUrl = security.createAppUrlMatcher({ devServerUrl: dev, indexHtmlPath: INDEX_PATH });
    expect(isAppUrl(`${ENV_URL}/#/x`)).toBe(true);
  });

  it('returns nothing for an empty or missing value', async () => {
    const { resolveDevServerUrl } = await importSecurity();
    expect(resolveDevServerUrl(false, undefined)).toBeUndefined();
    expect(resolveDevServerUrl(false, '')).toBeUndefined();
  });

  it('uses one value for loadURL and for the matcher in index.ts', async () => {
    const { readFileSync } = await import('fs');
    const source = readFileSync(path.resolve('electron/main/index.ts'), 'utf8');
    expect(source).toMatch(/resolveDevServerUrl\(app\.isPackaged, process\.env\['VITE_DEV_SERVER_URL'\]\)/);
    expect(source.match(/process\.env\['VITE_DEV_SERVER_URL'\]/g)).toHaveLength(1);
    expect(source).toMatch(/loadURL\(DEV_SERVER_URL\)/);
    expect(source).toMatch(/devServerUrl: DEV_SERVER_URL/);
  });
});

describe('device selection', () => {
  it('denies the device permission and the device pickers', async () => {
    const { contents } = await guarded();
    expect(contents.session.setDevicePermissionHandler).toHaveBeenCalledTimes(1);
    const handler = contents.session.setDevicePermissionHandler.mock.calls[0]![0] as AnyFn;
    expect(handler({ deviceType: 'hid' })).toBe(false);
    expect(handler({ deviceType: 'usb' })).toBe(false);
    for (const eventName of ['select-hid-device', 'select-usb-device', 'select-serial-port']) {
      const call = contents.session.on.mock.calls.find((c: unknown[]) => c[0] === eventName);
      expect(call, eventName).toBeDefined();
      const event = { preventDefault: vi.fn() };
      const callback = vi.fn();
      (call![1] as AnyFn)(event, {}, callback);
      expect(event.preventDefault).toHaveBeenCalledTimes(1);
      expect(callback).toHaveBeenCalledWith('');
    }
  });
});

describe('shell open-external over IPC', () => {
  async function invokeOpenExternal(url: string) {
    vi.resetModules();
    const setup = await import('./setup');
    setup.resetMocks();
    const handlers = new Map<string, AnyFn>();
    const ipc = { handle: (channel: string, fn: AnyFn) => handlers.set(channel, fn), on: vi.fn(), removeHandler: vi.fn() };
    const { setupShellHandlers } = await import('../../electron/ipc/shellHandlers');
    setupShellHandlers(ipc as never);
    const handler = handlers.get('shell-open-external');
    expect(handler).toBeDefined();
    const result = await handler!({}, url);
    return { result, openExternal: setup.mockShell.openExternal };
  }

  it('opens an https URL through the one scheme list', async () => {
    const { result, openExternal } = await invokeOpenExternal('https://example.com/a');
    expect(result.success).toBe(true);
    expect(openExternal).toHaveBeenCalledTimes(1);
    expect(openExternal).toHaveBeenCalledWith('https://example.com/a');
  });

  it.each([
    'tel:+10000000000',
    'file:///D:/docs/secret.pdf',
    'javascript:alert(1)',
    CREDENTIALS_URL,
    'mailto:?attachment=x',
    'not a url',
  ])('denies %s', async (url) => {
    const { result, openExternal } = await invokeOpenExternal(url);
    expect(result.success).toBe(false);
    expect(openExternal).not.toHaveBeenCalled();
  });
});

describe('window.open handler', () => {
  let ctx: Awaited<ReturnType<typeof guarded>>;
  const open = (url: string) => ctx.contents.windowOpenHandler!({ url });

  beforeEach(async () => {
    resetMocks();
    ctx = await guarded();
  });

  it.each(['http://example.com/a', 'https://example.com/a', 'mailto:?subject=hello'])(
    'opens %s in the system browser once and denies the window',
    (url) => {
      expect(open(url)).toEqual({ action: 'deny' });
      expect(ctx.openExternal).toHaveBeenCalledTimes(1);
      expect(ctx.openExternal).toHaveBeenCalledWith(url);
    }
  );

  it.each([
    'file:///C:/Windows/system32/calc.exe',
    'javascript:alert(1)',
    'data:text/html,hi',
    'blob:https://example.com/1',
    'paperflow://open?file=x',
    CREDENTIALS_URL,
    'http://',
    'not a url',
    '',
  ])('denies %s and does not call openExternal', (url) => {
    expect(open(url)).toEqual({ action: 'deny' });
    expect(ctx.openExternal).not.toHaveBeenCalled();
  });

  it('denies the window when openExternal rejects', async () => {
    ctx.openExternal.mockImplementationOnce(() => Promise.reject(new Error('no handler')));
    expect(open('https://example.com/')).toEqual({ action: 'deny' });
    await Promise.resolve();
  });
});

describe('navigation guards', () => {
  let ctx: Awaited<ReturnType<typeof guarded>>;

  beforeEach(async () => {
    resetMocks();
    ctx = await guarded({ dev: true });
  });

  it('allows navigation of the app to itself', () => {
    expect(navigate(ctx.contents, 'will-navigate', APP_FILE_URL).preventDefault).not.toHaveBeenCalled();
    expect(navigate(ctx.contents, 'will-navigate', `${DEV_URL}/#/x`).preventDefault).not.toHaveBeenCalled();
    expect(ctx.openExternal).not.toHaveBeenCalled();
  });

  it('prevents navigation to another origin and opens http and https outside', () => {
    const d = navigate(ctx.contents, 'will-navigate', 'https://example.com/x');
    expect(d.preventDefault).toHaveBeenCalledTimes(1);
    expect(ctx.openExternal).toHaveBeenCalledTimes(1);
    expect(ctx.openExternal).toHaveBeenCalledWith('https://example.com/x');
    const h = navigate(ctx.contents, 'will-navigate', 'http://example.com/y');
    expect(h.preventDefault).toHaveBeenCalledTimes(1);
    expect(ctx.openExternal).toHaveBeenCalledTimes(2);
  });

  it.each([
    'file:///D:/docs/secret.pdf',
    'javascript:alert(1)',
    'data:text/html,hi',
    'paperflow://open?file=x',
    CREDENTIALS_URL,
    'not a url',
  ])('prevents navigation to %s without opening it', (url) => {
    const d = navigate(ctx.contents, 'will-navigate', url);
    expect(d.preventDefault).toHaveBeenCalledTimes(1);
    expect(ctx.openExternal).not.toHaveBeenCalled();
  });

  it('prevents a redirect away from the app and does not open it', () => {
    const d = navigate(ctx.contents, 'will-redirect', 'https://example.com/r');
    expect(d.preventDefault).toHaveBeenCalledTimes(1);
    expect(ctx.openExternal).not.toHaveBeenCalled();
    expect(navigate(ctx.contents, 'will-redirect', APP_FILE_URL).preventDefault).not.toHaveBeenCalled();
  });

  it('prevents a subframe navigation away from the app and does not open it', () => {
    const details = { url: 'https://example.com/f', preventDefault: vi.fn(), isMainFrame: false };
    ctx.contents.listeners.get('will-frame-navigate')!(details);
    expect(details.preventDefault).toHaveBeenCalledTimes(1);
    expect(ctx.openExternal).not.toHaveBeenCalled();
    expect(navigate(ctx.contents, 'will-frame-navigate', APP_FILE_URL).preventDefault).not.toHaveBeenCalled();
  });

  it('prevents a main frame navigation by the frame event and opens http outside once', () => {
    const d = navigate(ctx.contents, 'will-frame-navigate', 'https://example.com/m');
    expect(d.preventDefault).toHaveBeenCalledTimes(1);
    expect(ctx.openExternal).toHaveBeenCalledTimes(1);
  });

  it('opens one navigation once when both navigation events report it', () => {
    navigate(ctx.contents, 'will-frame-navigate', 'https://example.com/both');
    navigate(ctx.contents, 'will-navigate', 'https://example.com/both');
    expect(ctx.openExternal).toHaveBeenCalledTimes(1);
  });

  it('opens a legacy-signature navigation event (url as second argument)', () => {
    const event = { preventDefault: vi.fn() };
    ctx.contents.listeners.get('will-navigate')!(event, 'https://example.com/legacy');
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
    expect(ctx.openExternal).toHaveBeenCalledWith('https://example.com/legacy');
  });

  it('prevents attaching a webview', () => {
    const event = { preventDefault: vi.fn() };
    ctx.contents.listeners.get('will-attach-webview')!(event);
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
  });
});

describe('permission handlers', () => {
  type Ctx = Awaited<ReturnType<typeof guarded>>;
  let ctx: Ctx;

  function request(permission: string, url: string, extra: Record<string, unknown> = {}): boolean {
    const handler = ctx.contents.session.setPermissionRequestHandler.mock.calls[0]![0] as AnyFn;
    let granted: boolean | undefined;
    handler({}, permission, (g: boolean) => (granted = g), { requestingUrl: url, ...extra });
    return granted as boolean;
  }

  function check(permission: string, url: string, extra: Record<string, unknown> = {}): boolean {
    const handler = ctx.contents.session.setPermissionCheckHandler.mock.calls[0]![0] as AnyFn;
    return handler({}, permission, new URL(url).origin, { requestingUrl: url, ...extra });
  }

  beforeEach(async () => {
    resetMocks();
    ctx = await guarded();
  });

  it('installs both handlers on the session of the contents', () => {
    expect(ctx.contents.session.setPermissionRequestHandler).toHaveBeenCalledTimes(1);
    expect(ctx.contents.session.setPermissionCheckHandler).toHaveBeenCalledTimes(1);
  });

  it.each(['clipboard-sanitized-write', 'fullscreen'])('grants %s to the app only', (permission) => {
    expect(request(permission, APP_FILE_URL)).toBe(true);
    expect(check(permission, APP_FILE_URL)).toBe(true);
    expect(request(permission, 'https://example.com/')).toBe(false);
    expect(check(permission, 'https://example.com/')).toBe(false);
  });

  it('grants a video-only media request to the app and denies audio', () => {
    expect(request('media', APP_FILE_URL, { mediaTypes: ['video'] })).toBe(true);
    expect(request('media', APP_FILE_URL, { mediaTypes: ['video', 'audio'] })).toBe(false);
    expect(request('media', APP_FILE_URL, { mediaTypes: ['audio'] })).toBe(false);
    expect(request('media', APP_FILE_URL, {})).toBe(false);
    expect(request('media', 'https://example.com/', { mediaTypes: ['video'] })).toBe(false);
    expect(check('media', APP_FILE_URL, { mediaType: 'video' })).toBe(true);
    expect(check('media', APP_FILE_URL, { mediaType: 'audio' })).toBe(false);
    expect(check('media', APP_FILE_URL, { mediaType: 'unknown' })).toBe(false);
    expect(check('media', 'https://example.com/', { mediaType: 'video' })).toBe(false);
  });

  it.each([
    'clipboard-read',
    'notifications',
    'geolocation',
    'openExternal',
    'midiSysex',
    'hid',
    'usb',
    'pointerLock',
    'fileSystem',
    'unknown-future-permission',
  ])('denies the unlisted permission %s even for the app', (permission) => {
    expect(request(permission, APP_FILE_URL)).toBe(false);
    expect(check(permission, APP_FILE_URL)).toBe(false);
  });

  it('denies a request without a requesting URL', () => {
    const handler = ctx.contents.session.setPermissionRequestHandler.mock.calls[0]![0] as AnyFn;
    let granted: boolean | undefined;
    handler({}, 'fullscreen', (g: boolean) => (granted = g), {});
    expect(granted).toBe(false);
  });

  it('the check handler answers the same as the request handler for every listed case', () => {
    const cases: Array<[string, string]> = [
      ['clipboard-sanitized-write', APP_FILE_URL],
      ['clipboard-sanitized-write', 'https://example.com/'],
      ['fullscreen', APP_FILE_URL],
      ['clipboard-read', APP_FILE_URL],
      ['notifications', 'https://example.com/'],
    ];
    for (const [permission, url] of cases) {
      expect(check(permission, url)).toBe(request(permission, url));
    }
  });
});

describe('applySecurityDefaults', () => {
  beforeEach(() => resetMocks());

  async function load() {
    const security = await importSecurity();
    // The session object that the module under test sees after vi.resetModules().
    const electron = (await import('electron')) as unknown as { session: { defaultSession: Record<string, AnyFn> } };
    return { security, defaultSession: electron.session.defaultSession };
  }

  it('installs both permission handlers and the device handler on the default session', async () => {
    const { security, defaultSession } = await load();
    security.applySecurityDefaults(() => true);
    expect(defaultSession.setPermissionRequestHandler).toHaveBeenCalledTimes(1);
    expect(defaultSession.setPermissionCheckHandler).toHaveBeenCalledTimes(1);
    expect(defaultSession.setDevicePermissionHandler).toHaveBeenCalledTimes(1);
  });

  it('does not install a certificate verify proc, so Chromium verifies every certificate', async () => {
    const { security, defaultSession } = await load();
    defaultSession.setCertificateVerifyProc = vi.fn();
    security.applySecurityDefaults(() => true);
    expect(defaultSession.setCertificateVerifyProc).not.toHaveBeenCalled();
  });
});

describe('installSecurityGuards', () => {
  beforeEach(() => resetMocks());

  it('guards a window created after startup', async () => {
    const security = await importSecurity();
    const electron = (await import('electron')) as unknown as { app: { on: ReturnType<typeof vi.fn> } };
    electron.app.on.mockClear();
    security.installSecurityGuards({ indexHtmlPath: INDEX_PATH });
    const call = electron.app.on.mock.calls.find((c: unknown[]) => c[0] === 'web-contents-created');
    expect(call).toBeDefined();
    const listener = call![1] as AnyFn;

    const late = fakeContents();
    listener({}, late);
    expect(late.setWindowOpenHandler).toHaveBeenCalledTimes(1);
    expect(late.listeners.has('will-navigate')).toBe(true);
    expect(late.listeners.has('will-redirect')).toBe(true);
    expect(late.listeners.has('will-frame-navigate')).toBe(true);
    expect(late.listeners.has('will-attach-webview')).toBe(true);
    expect(late.session.setPermissionRequestHandler).toHaveBeenCalledTimes(1);
    expect(late.session.setPermissionCheckHandler).toHaveBeenCalledTimes(1);

    const later = fakeContents();
    listener({}, later);
    expect(later.setWindowOpenHandler).toHaveBeenCalledTimes(1);
  });

  it('guards a web contents that has no getWebPreferences method (Electron 42 has none)', async () => {
    const security = await importSecurity();
    const contents = fakeContents();
    expect(() =>
      security.guardWebContents(contents as never, { isAppUrl: () => false, openExternal: vi.fn() })
    ).not.toThrow();
    expect(contents.setWindowOpenHandler).toHaveBeenCalledTimes(1);
  });
});

describe('validateWebPreferences', () => {
  it('accepts the secure preferences and the Electron defaults', async () => {
    const { validateWebPreferences } = await importSecurity();
    expect(validateWebPreferences({ contextIsolation: true, nodeIntegration: false, sandbox: true })).toBe(true);
    expect(validateWebPreferences({ plugins: true })).toBe(true);
    expect(validateWebPreferences(undefined)).toBe(true);
  });

  it.each([
    { contextIsolation: false },
    { nodeIntegration: true },
    { nodeIntegrationInWorker: true },
    { sandbox: false },
    { webviewTag: true },
    { allowRunningInsecureContent: true },
  ])('warns and returns false for %o', async (prefs) => {
    const { validateWebPreferences } = await importSecurity();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(validateWebPreferences(prefs)).toBe(false);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe('main process wiring', () => {
  it('installs the guards before the app is ready and before any window is created', async () => {
    const { readFileSync } = await import('fs');
    const source = readFileSync(path.resolve('electron/main/index.ts'), 'utf8');
    const install = source.indexOf('installSecurityGuards(appLocation)');
    const ready = source.indexOf('await app.whenReady()');
    const defaults = source.indexOf('applySecurityDefaults(createAppUrlMatcher(appLocation))');
    const create = source.indexOf('await createMainWindow()');
    expect(install).toBeGreaterThan(-1);
    expect(install).toBeLessThan(ready);
    expect(defaults).toBeGreaterThan(ready);
    expect(defaults).toBeLessThan(create);
  });
});

describe('security config', () => {
  it('keeps the external schemes and the permissions in one exported object', async () => {
    const { SECURITY_CONFIG } = await importSecurity();
    expect(SECURITY_CONFIG.externalSchemes).toEqual(['http:', 'https:', 'mailto:']);
    expect(SECURITY_CONFIG.permissions.map((p: { name: string }) => p.name).sort()).toEqual([
      'clipboard-sanitized-write',
      'fullscreen',
      'media',
    ]);
    for (const p of SECURITY_CONFIG.permissions) {
      expect(p.evidence.length).toBeGreaterThan(0);
    }
  });
});
