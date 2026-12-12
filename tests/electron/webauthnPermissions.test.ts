/**
 * WebAuthn bridge permission handler
 *
 * The handler of setupProtocolHandler replaces the session handler of applySecurityDefaults.
 * It must keep that allowlist and add only the security-key permissions.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { resetMocks } from './setup';

type Handler = (wc: unknown, permission: string, cb: (granted: boolean) => void) => void;

async function captureHandler(): Promise<Handler> {
  vi.resetModules();
  const { WebAuthnBridge } = await import('../../electron/main/security/webauthnBridge');
  let handler: Handler | undefined;
  const window = {
    webContents: { session: { setPermissionRequestHandler: (h: Handler) => { handler = h; } } },
  };
  new WebAuthnBridge().setupProtocolHandler(window as never);
  if (!handler) throw new Error('no permission handler was set');
  return handler;
}

function ask(handler: Handler, permission: string): boolean {
  let granted: boolean | undefined;
  handler({}, permission, (g) => { granted = g; });
  return granted as boolean;
}

describe('WebAuthnBridge permission handler', () => {
  beforeEach(() => resetMocks());

  it('grants the security-key permissions', async () => {
    const h = await captureHandler();
    expect(ask(h, 'hid')).toBe(true);
    expect(ask(h, 'usb')).toBe(true);
  });

  it('keeps the default allowlist of applySecurityDefaults', async () => {
    const h = await captureHandler();
    expect(ask(h, 'fullscreen')).toBe(true);
    expect(ask(h, 'clipboard-sanitized-write')).toBe(true);
  });

  it('denies every other permission', async () => {
    const h = await captureHandler();
    for (const p of ['media', 'geolocation', 'notifications', 'openExternal', 'midiSysex']) {
      expect(ask(h, p)).toBe(false);
    }
  });
});
