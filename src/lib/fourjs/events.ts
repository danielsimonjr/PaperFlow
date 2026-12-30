import {
  EventEmitter,
  FourError,
  disposeAll,
  type Disposable,
  type EventListener,
  type Unsubscribe,
} from '@fourjs/core';

/**
 * Visual tone for user-facing notifications routed through the PaperFlow event bus.
 */
export type NotificationTone = 'info' | 'success' | 'warning' | 'error';

/**
 * Active content mode displayed inside the fourJS code editor modal.
 */
export type CodeEditorModalMode = 'annotations-json' | 'ocr-text' | 'page-text';

/**
 * Inspector panel tab identifier.
 */
export type InspectorTab = 'properties' | 'document' | 'history';

/**
 * Typed event map for PaperFlow application lifecycle and editor shell events.
 */
export interface PaperFlowEventMap {
  'document:loaded': {
    fileName?: string;
    numPages: number;
    title?: string;
  };
  'document:saved': {
    fileName: string;
    byteLength: number;
    mode: 'save' | 'download';
  };
  'document:closed': {
    fileName?: string;
  };
  'annotation:changed': {
    action: 'add' | 'update' | 'delete' | 'import' | 'clear';
    count: number;
    annotationId?: string;
  };
  'tool:changed': {
    tool: string;
    category: 'editor' | 'annotation';
  };
  notification: {
    id: string;
    message: string;
    tone: NotificationTone;
    durationSec?: number;
  };
  'command:executed': {
    commandId: string;
    label?: string;
  };
  'inspector:toggle': {
    open?: boolean;
    tab?: InspectorTab;
  };
  'editor:code-open': {
    mode: CodeEditorModalMode;
  };
  'palette:toggle': {
    open?: boolean;
  };
}

/**
 * Typed application event bus built on `@fourjs/core`'s `EventEmitter` and `Disposable`.
 * Tracks owned disposables and enforces post-disposal lifecycle guards with `FourError`.
 */
export class PaperFlowEventBus
  extends EventEmitter<PaperFlowEventMap>
  implements Disposable
{
  private disposed = false;
  private ownedDisposables: Disposable[] = [];

  /**
   * Returns whether this event bus has been disposed.
   */
  get isDisposed(): boolean {
    return this.disposed;
  }

  /**
   * Registers a listener for `type` and returns an idempotent unsubscribe callback.
   */
  override on<K extends keyof PaperFlowEventMap>(
    type: K,
    listener: EventListener<PaperFlowEventMap[K]>
  ): Unsubscribe {
    this.assertNotDisposed('on');
    return super.on(type, listener);
  }

  /**
   * Registers a one-shot listener for `type` and returns an unsubscribe callback.
   */
  override once<K extends keyof PaperFlowEventMap>(
    type: K,
    listener: EventListener<PaperFlowEventMap[K]>
  ): Unsubscribe {
    this.assertNotDisposed('once');
    return super.once(type, listener);
  }

  /**
   * Emits a typed lifecycle event to all registered listeners.
   */
  override emit<K extends keyof PaperFlowEventMap>(
    type: K,
    event: PaperFlowEventMap[K]
  ): void {
    this.assertNotDisposed('emit');
    super.emit(type, event);
  }

  /**
   * Subscribes to `type` and returns a `@fourjs/core` `Disposable` handle suitable for `disposeAll`.
   */
  subscribe<K extends keyof PaperFlowEventMap>(
    type: K,
    listener: EventListener<PaperFlowEventMap[K]>
  ): Disposable {
    const unsubscribe = this.on(type, listener);
    return {
      dispose: () => {
        unsubscribe();
      },
    };
  }

  /**
   * Registers a child `Disposable` to be torn down in reverse order when this bus disposes.
   */
  track<T extends Disposable>(disposable: T): T {
    this.assertNotDisposed('track');
    this.ownedDisposables.push(disposable);
    return disposable;
  }

  /**
   * Disposes all tracked resources and removes every listener from the bus.
   */
  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    const toDispose = this.ownedDisposables;
    this.ownedDisposables = [];
    this.removeAllListeners();
    if (toDispose.length > 0) {
      disposeAll(toDispose);
    }
  }

  private assertNotDisposed(operation: string): void {
    if (this.disposed) {
      throw new FourError(
        'INVALID_APPLICATION_STATE',
        `Cannot call PaperFlowEventBus.${operation}() after dispose().`,
        { context: { operation } }
      );
    }
  }
}

/**
 * Shared singleton event bus for the PaperFlow editor shell and PDF runtime.
 */
export const paperflowEvents = new PaperFlowEventBus();

let nextNotificationSequence = 1;

/**
 * Emits a notification on `paperflowEvents` and returns its generated identifier.
 */
export function notify(
  message: string,
  tone: NotificationTone = 'info',
  durationSec = 4
): string {
  const id = `pf-notice-${nextNotificationSequence++}`;
  if (!paperflowEvents.isDisposed) {
    paperflowEvents.emit('notification', {
      id,
      message,
      tone,
      durationSec,
    });
  }
  return id;
}
