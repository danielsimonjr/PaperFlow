import { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  MessageBoard,
  type BoardMessage,
  type BrowserElement,
  type BrowserView,
  type UIWidget,
} from '@fourjs/ui';
import {
  paperflowEvents,
  type NotificationTone,
} from '@lib/fourjs/events';
import { FourUIHost } from './FourUIHost';

/**
 * Props for `FourNotificationHost`.
 */
export interface FourNotificationHostProps {
  /** Edge placement passed to `@fourjs/ui`'s `MessageBoard`. Defaults to `'bottom'`. */
  placement?: 'top' | 'bottom';
  /** Fade duration in seconds. Defaults to `0.25`. */
  fadeOutSec?: number;
}

/**
 * Non-blocking notification toast host powered by `@fourjs/ui`'s `MessageBoard`
 * and subscribed to `paperflowEvents` (`notification` channel).
 */
export function FourNotificationHost({
  placement = 'bottom',
  fadeOutSec = 0.25,
}: FourNotificationHostProps) {
  const viewRef = useRef<BrowserView | null>(null);
  const tonesRef = useRef<WeakMap<BoardMessage, NotificationTone>>(new WeakMap());
  const activeMessagesRef = useRef<Set<BoardMessage>>(new Set());
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const board = useMemo(
    () =>
      new MessageBoard({
        placement,
        fadeOutSec,
        accessibility: {
          role: 'status',
          label: 'Notifications',
        },
      }),
    [placement, fadeOutSec]
  );

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const ensureTimer = useCallback(() => {
    if (timerRef.current !== null) {
      return;
    }
    timerRef.current = setInterval(() => {
      if (activeMessagesRef.current.size === 0) {
        stopTimer();
        return;
      }
      viewRef.current?.update(0.2);
      for (const msg of Array.from(activeMessagesRef.current)) {
        if (msg.closed) {
          activeMessagesRef.current.delete(msg);
        }
      }
      if (activeMessagesRef.current.size === 0) {
        stopTimer();
      }
    }, 200);
  }, [stopTimer]);

  useEffect(() => {
    const activeMessages = activeMessagesRef.current;
    return () => {
      stopTimer();
      activeMessages.clear();
      board.dispose();
    };
  }, [board, stopTimer]);

  useEffect(() => {
    const unsubscribe = paperflowEvents.on('notification', (payload) => {
      const msg = board.show({
        message: payload.message,
        durationSec: payload.durationSec ?? 4,
        onClose: () => {
          activeMessagesRef.current.delete(msg);
          viewRef.current?.update(0);
          if (activeMessagesRef.current.size === 0) {
            stopTimer();
          }
        },
      });

      tonesRef.current.set(msg, payload.tone);
      activeMessagesRef.current.add(msg);

      msg.closerButton?.on('uiactivate', () => {
        viewRef.current?.update(0);
      });

      viewRef.current?.update(0);
      const el = viewRef.current?.element(msg);
      if (el) {
        el.setAttribute('data-tone', payload.tone);
      }

      if ((payload.durationSec ?? 4) > 0) {
        ensureTimer();
      }
    });

    return () => {
      unsubscribe();
    };
  }, [board, ensureTimer, stopTimer]);

  const decorate = useCallback((widget: UIWidget, element: BrowserElement) => {
    const tone = tonesRef.current.get(widget as BoardMessage);
    if (tone) {
      element.setAttribute('data-tone', tone);
    }
  }, []);

  const handleMounted = useCallback((view: BrowserView | null) => {
    viewRef.current = view;
  }, []);

  return (
    <FourUIHost
      widget={board}
      decorate={decorate}
      onMounted={handleMounted}
      className="pf-four-notifications"
      testId="four-notification-host"
      ariaLabel="PaperFlow notifications"
    />
  );
}
