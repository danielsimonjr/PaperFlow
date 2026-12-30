import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { disposeAll, type Disposable } from '@fourjs/core';
import {
  SceneEditorSession,
  type IEvent,
  type SceneEditorProject,
  type SceneEditorSnapshot,
} from '@fourjs/ui/editor';
import { useAnnotationStore } from '@stores/annotationStore';
import { useDocumentStore } from '@stores/documentStore';
import { useUIStore } from '@stores/uiStore';
import type { Annotation } from '@/types';

/**
 * Immutable document and viewport settings tracked inside the fourJS editor session.
 */
export interface PaperFlowDocumentSettings {
  readonly zoom: number;
  readonly viewMode: 'single' | 'continuous' | 'spread';
  readonly darkMode: boolean;
  readonly pageCount: number;
}

/**
 * Immutable annotation item stored in a `@fourjs/ui/editor` `SceneEditorSession`.
 */
export interface PaperFlowAnnotationItem {
  readonly id: string;
  readonly type: Annotation['type'];
  readonly pageIndex: number;
  readonly color: string;
  readonly opacity: number;
  readonly content?: string;
  readonly annotation: Annotation;
}

/**
 * Options for creating a `PaperFlowEditorSession`.
 */
export interface PaperFlowEditorSessionOptions {
  readonly name?: string;
  readonly annotations?: readonly Annotation[];
  readonly settings?: PaperFlowDocumentSettings;
  readonly historyLimit?: number;
}

/**
 * Read-only view snapshot exposed by `usePaperFlowEditorSession`.
 */
export interface PaperFlowEditorSessionView {
  readonly name: string;
  readonly items: readonly PaperFlowAnnotationItem[];
  readonly selected: PaperFlowAnnotationItem | null;
  readonly settings: PaperFlowDocumentSettings;
  readonly history: readonly SceneEditorSnapshot<
    PaperFlowAnnotationItem,
    PaperFlowDocumentSettings
  >[];
  readonly historyIndex: number;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
}

const DEFAULT_SETTINGS: PaperFlowDocumentSettings = {
  zoom: 100,
  viewMode: 'single',
  darkMode: false,
  pageCount: 0,
};

/**
 * Converts a PaperFlow `Annotation` into an immutable `PaperFlowAnnotationItem`.
 */
export function toPaperFlowAnnotationItem(
  annotation: Annotation
): PaperFlowAnnotationItem {
  return Object.freeze({
    id: annotation.id,
    type: annotation.type,
    pageIndex: annotation.pageIndex,
    color: annotation.color,
    opacity: annotation.opacity,
    content: annotation.content,
    annotation: Object.freeze({ ...annotation }),
  });
}

function buildProject(
  name: string,
  annotations: readonly Annotation[],
  settings: PaperFlowDocumentSettings
): SceneEditorProject<PaperFlowAnnotationItem, PaperFlowDocumentSettings> {
  return {
    name,
    items: annotations.map(toPaperFlowAnnotationItem),
    settings,
  };
}

/**
 * Revision timeline and document-settings controller backed by `@fourjs/ui/editor`'s
 * `SceneEditorSession` and implementing `@fourjs/core`'s `Disposable`.
 */
export class PaperFlowEditorSession implements Disposable {
  private readonly session: SceneEditorSession<
    PaperFlowAnnotationItem,
    PaperFlowDocumentSettings
  >;
  private readonly disposables: Disposable[] = [];
  private disposed = false;

  /**
   * Event fired whenever revisions, selection, or settings change in this session.
   */
  readonly onDidChange: IEvent<void>;

  constructor(options: PaperFlowEditorSessionOptions = {}) {
    const project = buildProject(
      options.name ?? 'Untitled Document',
      options.annotations ?? [],
      options.settings ?? DEFAULT_SETTINGS
    );
    this.session = new SceneEditorSession(project, options.historyLimit ?? 50);
    this.onDidChange = this.session.onDidChange;
  }

  /**
   * Current document/project name tracked by the session.
   */
  get name(): string {
    return this.session.name;
  }

  /**
   * Current immutable annotation items in display order.
   */
  get items(): readonly PaperFlowAnnotationItem[] {
    return this.session.items;
  }

  /**
   * Currently selected annotation item, or `null` when unselected.
   */
  get selected(): PaperFlowAnnotationItem | null {
    return this.session.selected;
  }

  /**
   * Current document settings snapshot.
   */
  get settings(): PaperFlowDocumentSettings {
    return this.session.settings ?? DEFAULT_SETTINGS;
  }

  /**
   * Retained revision snapshots in chronological order.
   */
  get history(): readonly SceneEditorSnapshot<
    PaperFlowAnnotationItem,
    PaperFlowDocumentSettings
  >[] {
    return this.session.history;
  }

  /**
   * Zero-based index of the active snapshot in `history`.
   */
  get historyIndex(): number {
    return this.session.historyIndex;
  }

  /**
   * Whether an earlier revision is available to restore via `undo()`.
   */
  get canUndo(): boolean {
    return this.session.canUndo;
  }

  /**
   * Whether a later revision is available to restore via `redo()`.
   */
  get canRedo(): boolean {
    return this.session.canRedo;
  }

  /**
   * Records a named revision snapshot of annotations and optional document settings.
   */
  recordRevision(
    annotations: readonly Annotation[],
    label: string,
    selectedId?: string | null,
    settings?: PaperFlowDocumentSettings
  ): void {
    const nextSettings = settings ?? this.settings;
    const project = buildProject(this.name, annotations, nextSettings);
    const resolvedSelection =
      selectedId !== undefined &&
      selectedId !== null &&
      project.items.some((item) => item.id === selectedId)
        ? selectedId
        : null;
    this.session.replace(project, resolvedSelection, label);
  }

  /**
   * Appends a single annotation as an undoable revision and selects it.
   */
  addAnnotation(annotation: Annotation, label?: string): void {
    this.session.add(
      toPaperFlowAnnotationItem(annotation),
      label ?? `Add ${annotation.type}`
    );
  }

  /**
   * Replaces an existing annotation by ID as an undoable revision.
   */
  updateAnnotation(annotation: Annotation, label?: string): void {
    this.session.update(
      toPaperFlowAnnotationItem(annotation),
      label ?? `Update ${annotation.type}`
    );
  }

  /**
   * Removes an annotation by ID as an undoable revision.
   */
  removeAnnotation(id: string, label?: string): void {
    this.session.remove(id, label ?? 'Delete annotation');
  }

  /**
   * Selects a known annotation item by ID or clears selection with `null`.
   */
  select(id: string | null): void {
    if (id === null) {
      this.session.select(null);
      return;
    }
    const exists = this.session.items.some((item) => item.id === id);
    this.session.select(exists ? id : null);
  }

  /**
   * Updates the project name without recording an undo step.
   */
  rename(name: string): void {
    const nextName = name.trim();
    if (nextName && nextName !== this.session.name) {
      this.session.rename(nextName);
    }
  }

  /**
   * Updates document viewport settings as an undoable configuration revision.
   */
  configure(settings: PaperFlowDocumentSettings, label?: string): void {
    this.session.configure(settings, label);
  }

  /**
   * Restores the previous revision when available.
   */
  undo(): void {
    this.session.undo();
  }

  /**
   * Restores the next revision when available.
   */
  redo(): void {
    this.session.redo();
  }

  /**
   * Jumps directly to a specific revision index within `history`.
   */
  goTo(index: number): void {
    this.session.goTo(index);
  }

  /**
   * Clears retained undo/redo steps while preserving current items and settings.
   */
  clearHistory(): void {
    this.session.clearHistory();
  }

  /**
   * Returns a shallow, frozen view snapshot of the current session state.
   */
  getViewSnapshot(): PaperFlowEditorSessionView {
    return Object.freeze({
      name: this.name,
      items: this.items,
      selected: this.selected,
      settings: this.settings,
      history: this.history,
      historyIndex: this.historyIndex,
      canUndo: this.canUndo,
      canRedo: this.canRedo,
    });
  }

  /**
   * Releases the underlying `SceneEditorSession` and all attached disposables.
   */
  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    const toDispose: Disposable[] = [...this.disposables, this.session];
    this.disposables.length = 0;
    disposeAll(toDispose);
  }
}

/**
 * Factory creating a new `PaperFlowEditorSession`.
 */
export function createPaperFlowEditorSession(
  options?: PaperFlowEditorSessionOptions
): PaperFlowEditorSession {
  return new PaperFlowEditorSession(options);
}

// ---------------------------------------------------------------------------
// Shared store-bridged session singleton for React hooks
// ---------------------------------------------------------------------------

let sharedSession: PaperFlowEditorSession | null = null;
let sharedSnapshot: PaperFlowEditorSessionView | null = null;
let bridgeSubscribers = 0;
let bridgeUnsubscribers: Array<() => void> = [];
let applyingFromSession = false;

function readCurrentDocumentSettings(): PaperFlowDocumentSettings {
  const doc = useDocumentStore.getState();
  const ui = useUIStore.getState();
  return {
    zoom: doc.zoom,
    viewMode: doc.viewMode,
    darkMode: ui.darkMode,
    pageCount: doc.pageCount,
  };
}

function getOrCreateSharedSession(): PaperFlowEditorSession {
  if (!sharedSession) {
    const doc = useDocumentStore.getState();
    const annotations = useAnnotationStore.getState().annotations;
    sharedSession = createPaperFlowEditorSession({
      name: doc.fileName ?? 'Untitled Document',
      annotations,
      settings: readCurrentDocumentSettings(),
    });
    sharedSnapshot = sharedSession.getViewSnapshot();
    sharedSession.onDidChange(() => {
      if (sharedSession) {
        sharedSnapshot = sharedSession.getViewSnapshot();
      }
    });
  }
  return sharedSession;
}

function describeAnnotationDiff(
  prev: readonly Annotation[],
  next: readonly Annotation[]
): string {
  if (next.length === 0 && prev.length > 0) {
    return 'Clear annotations';
  }
  if (next.length === prev.length + 1) {
    const added = next[next.length - 1];
    return added ? `Add ${added.type}` : 'Add annotation';
  }
  if (next.length === prev.length - 1) {
    return 'Delete annotation';
  }
  if (next.length === prev.length) {
    return 'Update annotation';
  }
  return `Sync ${next.length} annotations`;
}

function applySessionToStores(session: PaperFlowEditorSession): void {
  applyingFromSession = true;
  try {
    const restoredAnnotations = session.items.map((item) => ({
      ...item.annotation,
    }));
    const restoredSelectedId = session.selected?.id ?? null;
    useAnnotationStore.setState({
      annotations: restoredAnnotations,
      selectedId: restoredSelectedId,
    });
  } finally {
    applyingFromSession = false;
  }
}

function attachStoreBridge(): () => void {
  bridgeSubscribers += 1;
  const session = getOrCreateSharedSession();

  if (bridgeSubscribers === 1) {
    const unsubAnnotations = useAnnotationStore.subscribe((state, prevState) => {
      if (applyingFromSession || !sharedSession) {
        return;
      }
      if (state.annotations !== prevState.annotations) {
        const label = describeAnnotationDiff(
          prevState.annotations,
          state.annotations
        );
        sharedSession.recordRevision(
          state.annotations,
          label,
          state.selectedId,
          readCurrentDocumentSettings()
        );
      } else if (state.selectedId !== prevState.selectedId) {
        sharedSession.select(state.selectedId);
      }
    });

    const unsubDocument = useDocumentStore.subscribe((state, prevState) => {
      if (applyingFromSession || !sharedSession) {
        return;
      }
      if (state.fileName && state.fileName !== prevState.fileName) {
        sharedSession.rename(state.fileName);
      }
      if (
        state.zoom !== prevState.zoom ||
        state.viewMode !== prevState.viewMode ||
        state.pageCount !== prevState.pageCount
      ) {
        sharedSession.configure(
          readCurrentDocumentSettings(),
          state.pageCount !== prevState.pageCount
            ? `Document (${state.pageCount} pages)`
            : state.viewMode !== prevState.viewMode
              ? `View mode: ${state.viewMode}`
              : `Zoom ${state.zoom}%`
        );
      }
    });

    const unsubUI = useUIStore.subscribe((state, prevState) => {
      if (applyingFromSession || !sharedSession) {
        return;
      }
      if (state.darkMode !== prevState.darkMode) {
        sharedSession.configure(
          readCurrentDocumentSettings(),
          state.darkMode ? 'Dark theme' : 'Light theme'
        );
      }
    });

    bridgeUnsubscribers = [unsubAnnotations, unsubDocument, unsubUI];
  }

  return () => {
    bridgeSubscribers = Math.max(0, bridgeSubscribers - 1);
    if (bridgeSubscribers === 0) {
      for (const unsub of bridgeUnsubscribers) {
        unsub();
      }
      bridgeUnsubscribers = [];
    }
    void session;
  };
}

/**
 * Returns the shared store-bridged `PaperFlowEditorSession` instance.
 */
export function getSharedPaperFlowEditorSession(): PaperFlowEditorSession {
  return getOrCreateSharedSession();
}

/**
 * Resets and disposes the shared `PaperFlowEditorSession` (intended for tests and document resets).
 */
export function resetSharedPaperFlowEditorSession(): void {
  for (const unsub of bridgeUnsubscribers) {
    unsub();
  }
  bridgeUnsubscribers = [];
  bridgeSubscribers = 0;
  if (sharedSession) {
    sharedSession.dispose();
    sharedSession = null;
  }
  sharedSnapshot = null;
}

/**
 * Return type of `usePaperFlowEditorSession`.
 */
export interface UsePaperFlowEditorSessionResult
  extends PaperFlowEditorSessionView {
  readonly session: PaperFlowEditorSession;
  readonly undo: () => void;
  readonly redo: () => void;
  readonly goTo: (index: number) => void;
  readonly select: (id: string | null) => void;
  readonly recordRevision: (label: string) => void;
  readonly configure: (
    settings: PaperFlowDocumentSettings,
    label?: string
  ) => void;
}

function subscribeToSharedSession(onStoreChange: () => void): () => void {
  const session = getOrCreateSharedSession();
  const sub = session.onDidChange(() => {
    sharedSnapshot = session.getViewSnapshot();
    onStoreChange();
  });
  return () => {
    sub.dispose();
  };
}

function getSharedSessionSnapshot(): PaperFlowEditorSessionView {
  const session = getOrCreateSharedSession();
  if (!sharedSnapshot) {
    sharedSnapshot = session.getViewSnapshot();
  }
  return sharedSnapshot;
}

/**
 * React hook bridging `@fourjs/ui/editor`'s `SceneEditorSession` with PaperFlow's
 * annotation, document, and UI stores via `useSyncExternalStore`.
 */
export function usePaperFlowEditorSession(): UsePaperFlowEditorSessionResult {
  const session = getOrCreateSharedSession();
  const snapshot = useSyncExternalStore(
    subscribeToSharedSession,
    getSharedSessionSnapshot,
    getSharedSessionSnapshot
  );

  useEffect(() => {
    return attachStoreBridge();
  }, []);

  const undo = useCallback(() => {
    const active = getOrCreateSharedSession();
    if (!active.canUndo) {
      return;
    }
    active.undo();
    applySessionToStores(active);
  }, []);

  const redo = useCallback(() => {
    const active = getOrCreateSharedSession();
    if (!active.canRedo) {
      return;
    }
    active.redo();
    applySessionToStores(active);
  }, []);

  const goTo = useCallback((index: number) => {
    const active = getOrCreateSharedSession();
    if (index < 0 || index >= active.history.length) {
      return;
    }
    active.goTo(index);
    applySessionToStores(active);
  }, []);

  const select = useCallback((id: string | null) => {
    const active = getOrCreateSharedSession();
    active.select(id);
    useAnnotationStore.getState().selectAnnotation(id);
  }, []);

  const recordRevision = useCallback((label: string) => {
    const active = getOrCreateSharedSession();
    const { annotations, selectedId } = useAnnotationStore.getState();
    active.recordRevision(
      annotations,
      label,
      selectedId,
      readCurrentDocumentSettings()
    );
  }, []);

  const configure = useCallback(
    (settings: PaperFlowDocumentSettings, label?: string) => {
      const active = getOrCreateSharedSession();
      active.configure(settings, label);
    },
    []
  );

  return {
    ...snapshot,
    session,
    undo,
    redo,
    goTo,
    select,
    recordRevision,
    configure,
  };
}
