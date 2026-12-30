/**
 * Security configuration tests
 *
 * Covers CSP hardening (no script-src unsafe-inline/unsafe-eval in production);
 * (certificate handling is covered in securityGuards.test.ts: the app sets no certificate handler).
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mockBrowserWindow, resetMocks } from './setup';

// Re-import the module under test fresh per describe block.
async function importSecurity() {
  vi.resetModules();
  return import('../../electron/main/security');
}

describe('Production CSP', () => {
  let capturedHeaders: string | undefined;
  let capturedDevHeaders: string | undefined;

  beforeEach(async () => {
    resetMocks();
    capturedHeaders = undefined;
    capturedDevHeaders = undefined;

    const window = new mockBrowserWindow();
    window.webContents.session.webRequest.onHeadersReceived = vi.fn(
      (handler: (details: { responseHeaders: Record<string, string[]> }, cb: (r: { responseHeaders: Record<string, string[] | string> }) => void) => void) => {
        handler({ responseHeaders: {} }, (result) => {
          capturedHeaders = (result.responseHeaders['Content-Security-Policy'] as string[])[0];
        });
      }
    );

    const devWindow = new mockBrowserWindow();
    devWindow.webContents.session.webRequest.onHeadersReceived = vi.fn(
      (handler: (details: { responseHeaders: Record<string, string[]> }, cb: (r: { responseHeaders: Record<string, string[] | string> }) => void) => void) => {
        handler({ responseHeaders: {} }, (result) => {
          capturedDevHeaders = (result.responseHeaders['Content-Security-Policy'] as string[])[0];
        });
      }
    );

    const { setupContentSecurityPolicy } = await importSecurity();
    setupContentSecurityPolicy(window as unknown as Electron.BrowserWindow, false);
    setupContentSecurityPolicy(devWindow as unknown as Electron.BrowserWindow, true);
  });

  it('production script-src does not allow unsafe-inline', () => {
    expect(capturedHeaders).toBeDefined();
    const scriptDirective = capturedHeaders!.split(';').find((d) => d.trim().startsWith('script-src'));
    expect(scriptDirective).toBeDefined();
    expect(scriptDirective).not.toMatch(/'unsafe-inline'/);
  });

  it('production script-src does not allow unsafe-eval', () => {
    const scriptDirective = capturedHeaders!.split(';').find((d) => d.trim().startsWith('script-src'));
    expect(scriptDirective).not.toMatch(/'unsafe-eval'/);
  });

  it('production script-src allows wasm-unsafe-eval for local WASM without allowing unsafe-eval', () => {
    const scriptDirective = capturedHeaders!.split(';').find((d) => d.trim().startsWith('script-src'));
    expect(scriptDirective).toBeDefined();
    expect(scriptDirective).toMatch(/'wasm-unsafe-eval'/);
    expect(scriptDirective).not.toMatch(/'unsafe-eval'/);
  });

  it('production CSP still includes object-src none and frame-src none', () => {
    expect(capturedHeaders).toMatch(/object-src 'none'/);
    expect(capturedHeaders).toMatch(/frame-src 'none'/);
  });

  it('development CSP is permissive (smoke check that dev/prod differ)', () => {
    expect(capturedDevHeaders).toMatch(/'unsafe-eval'/);
    expect(capturedHeaders).not.toMatch(/'unsafe-eval'/);
  });
});
