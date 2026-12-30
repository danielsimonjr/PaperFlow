import { useEffect, useRef } from 'react';
import {
  mountUI,
  uiTheme,
  type BrowserOptions,
  type BrowserView,
  type UIWidget,
} from '@fourjs/ui';

const STYLE_ELEMENT_ID = 'paperflow-fourjs-ui-theme';

/**
 * Ensures the scoped `@fourjs/ui` default stylesheet (`uiTheme`) is injected once
 * into the target document's `<head>` (or document root in minimal DOM environments).
 */
export function ensureFourUIStyles(doc: Document = document): void {
  if (!doc || doc.getElementById(STYLE_ELEMENT_ID)) {
    return;
  }
  const style = doc.createElement('style');
  style.id = STYLE_ELEMENT_ID;
  style.textContent = uiTheme;
  const target = doc.head ?? doc.documentElement;
  target?.appendChild(style);
}

/**
 * Props for the `FourUIHost` React bridge component.
 */
export interface FourUIHostProps {
  /** Root `@fourjs/ui` widget tree to mount into the host container. */
  widget: UIWidget | null;
  /** Optional version token that triggers a deterministic `view.update()` when changed. */
  syncVersion?: number | string;
  /** Optional CSS class names applied to the outer container `<div>`. */
  className?: string;
  /** Optional element decorator forwarded to `@fourjs/ui`'s `mountUI`. */
  decorate?: BrowserOptions['decorate'];
  /** Optional callback receiving the mounted `BrowserView` handle (and `null` on unmount). */
  onMounted?: (view: BrowserView | null) => void;
  /** Optional test identifier on the host container. */
  testId?: string;
  /** Optional accessible label on the host container. */
  ariaLabel?: string;
}

/**
 * Reusable React bridge that mounts any `@fourjs/ui` `UIWidget` tree via `mountUI`
 * with deterministic manual `view.update()` synchronization and clean disposal on unmount.
 */
export function FourUIHost({
  widget,
  syncVersion = 0,
  className,
  decorate,
  onMounted,
  testId,
  ariaLabel,
}: FourUIHostProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<BrowserView | null>(null);
  const decorateRef = useRef(decorate);
  const onMountedRef = useRef(onMounted);

  useEffect(() => {
    decorateRef.current = decorate;
    onMountedRef.current = onMounted;
  }, [decorate, onMounted]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !widget) {
      return;
    }

    ensureFourUIStyles(host.ownerDocument);

    const view = mountUI(widget, host, {
      styles: false,
      auto: false,
      decorate: (mountedWidget, element) => {
        decorateRef.current?.(mountedWidget, element);
      },
    });

    viewRef.current = view;
    onMountedRef.current?.(view);

    return () => {
      onMountedRef.current?.(null);
      view.dispose();
      viewRef.current = null;
    };
  }, [widget]);

  useEffect(() => {
    viewRef.current?.update(0);
  }, [syncVersion]);

  return (
    <div
      ref={hostRef}
      className={className}
      data-testid={testId}
      aria-label={ariaLabel}
    />
  );
}
