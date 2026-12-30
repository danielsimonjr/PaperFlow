import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Code2,
  FileText,
  History,
  Redo2,
  SlidersHorizontal,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { Slider, type BrowserView } from '@fourjs/ui';
import { TextProperties } from '@components/editor/TextProperties';
import { HIGHLIGHT_COLORS } from '@components/annotations/SelectionPopup';
import { DRAWING_COLORS } from '@components/annotations/drawingColors';
import { useAnnotationStore } from '@stores/annotationStore';
import { useDocumentStore } from '@stores/documentStore';
import { useOCRStore } from '@stores/ocrStore';
import { useTextStore } from '@stores/textStore';
import { useUIStore } from '@stores/uiStore';
import {
  formatPdfLength,
  formatPdfPageDimensions,
  type PdfDisplayUnit,
} from '@lib/fourjs/units';
import { usePaperFlowEditorSession } from '@lib/fourjs/editorSession';
import {
  notify,
  paperflowEvents,
  type CodeEditorModalMode,
  type InspectorTab,
} from '@lib/fourjs/events';
import { cn } from '@utils/cn';
import { FourOptionGroup, type FourOptionItem } from './FourOptionGroup';
import { FourUIHost } from './FourUIHost';

const INSPECTOR_TABS: readonly FourOptionItem<InspectorTab>[] = [
  {
    value: 'properties',
    label: 'Properties',
    title: 'Selection Properties',
    testId: 'inspector-tab-properties',
  },
  {
    value: 'document',
    label: 'Document',
    title: 'Document Info & Units',
    testId: 'inspector-tab-document',
  },
  {
    value: 'history',
    label: 'History',
    title: 'Revision History',
    testId: 'inspector-tab-history',
  },
];

const UNIT_OPTIONS: readonly FourOptionItem<PdfDisplayUnit>[] = [
  { value: 'pt', label: 'pt', title: 'Points (1/72 in)', testId: 'unit-pt' },
  { value: 'in', label: 'in', title: 'Inches', testId: 'unit-in' },
  { value: 'mm', label: 'mm', title: 'Millimeters', testId: 'unit-mm' },
  { value: 'cm', label: 'cm', title: 'Centimeters', testId: 'unit-cm' },
];

const ANNOTATION_LABELS: Record<string, string> = {
  highlight: 'Highlight',
  underline: 'Underline',
  strikethrough: 'Strikethrough',
  note: 'Sticky Note',
  drawing: 'Drawing',
  shape: 'Shape',
  stamp: 'Stamp',
  eraser: 'Eraser',
};

interface FourOpacitySliderProps {
  value: number;
  onChange: (opacity: number) => void;
}

function FourOpacitySlider({ value, onChange }: FourOpacitySliderProps) {
  const viewRef = useRef<BrowserView | null>(null);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const slider = useMemo(
    () =>
      new Slider({
        min: 0.1,
        max: 1,
        step: 0.05,
        value,
        accessibility: {
          role: 'slider',
          label: 'Annotation opacity',
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => {
    const unsubscribe = slider.on('uivaluechange', (event) => {
      const next = Math.round(event.current * 100) / 100;
      viewRef.current?.update(0);
      onChangeRef.current(next);
    });
    return () => {
      unsubscribe();
      slider.dispose();
    };
  }, [slider]);

  useEffect(() => {
    if (Math.abs(slider.value - value) > 0.001) {
      slider.value = value;
      viewRef.current?.update(0);
    }
  }, [slider, value]);

  const handleMounted = useCallback((view: BrowserView | null) => {
    viewRef.current = view;
  }, []);

  return (
    <FourUIHost
      widget={slider}
      onMounted={handleMounted}
      className="pf-four-slider"
      testId="inspector-opacity-slider"
    />
  );
}

/**
 * Props for the collapsible right-hand `EditorInspector` panel.
 */
export interface EditorInspectorProps {
  /** Whether the inspector panel is visible. */
  isOpen: boolean;
  /** Controlled active tab (defaults to `'properties'` when uncontrolled). */
  activeTab?: InspectorTab;
  /** Callback invoked when the active tab changes. */
  onTabChange?: (tab: InspectorTab) => void;
  /** Callback invoked when the close button is clicked. */
  onClose: () => void;
  /** Optional callback to open the fourJS code editor modal in the given mode. */
  onOpenCodeEditor?: (mode: CodeEditorModalMode) => void;
}

interface PageDimensionsSnapshot {
  readonly rendererRef: unknown;
  readonly pageNumber: number;
  readonly width: number;
  readonly height: number;
  readonly rotation: number;
}

/**
 * Collapsible right-hand Inspector panel for PaperFlow's Editor shell.
 * Powered by `@fourjs/ui` (`OptionGroup`, `Slider`), `@fourjs/core` (`UnitSystem`),
 * and `@fourjs/ui/editor` (`SceneEditorSession` revision timeline).
 */
export function EditorInspector({
  isOpen,
  activeTab: controlledTab,
  onTabChange,
  onClose,
  onOpenCodeEditor,
}: EditorInspectorProps) {
  const [internalTab, setInternalTab] = useState<InspectorTab>('properties');
  const [unit, setUnit] = useState<PdfDisplayUnit>('in');
  const [pageDimensions, setPageDimensions] =
    useState<PageDimensionsSnapshot | null>(null);

  const activeTab = controlledTab ?? internalTab;

  const handleTabChange = useCallback(
    (next: InspectorTab) => {
      setInternalTab(next);
      onTabChange?.(next);
    },
    [onTabChange]
  );

  // Store selectors
  const annotations = useAnnotationStore((state) => state.annotations);
  const selectedAnnotationId = useAnnotationStore((state) => state.selectedId);
  const updateAnnotation = useAnnotationStore((state) => state.updateAnnotation);
  const deleteAnnotation = useAnnotationStore((state) => state.deleteAnnotation);
  const selectAnnotation = useAnnotationStore((state) => state.selectAnnotation);

  const textBoxes = useTextStore((state) => state.textBoxes);
  const selectedTextId = useTextStore((state) => state.selectedId);

  const fileName = useDocumentStore((state) => state.fileName);
  const documentInfo = useDocumentStore((state) => state.documentInfo);
  const pageCount = useDocumentStore((state) => state.pageCount);
  const currentPage = useDocumentStore((state) => state.currentPage);
  const zoom = useDocumentStore((state) => state.zoom);
  const renderer = useDocumentStore((state) => state.renderer);

  const ocrResultsSize = useOCRStore((state) => state.results.size);
  const editorTool = useUIStore((state) => state.activeTool);
  const annotationTool = useAnnotationStore((state) => state.activeTool);

  const session = usePaperFlowEditorSession();

  const selectedAnnotation = useMemo(
    () => annotations.find((item) => item.id === selectedAnnotationId) ?? null,
    [annotations, selectedAnnotationId]
  );

  const selectedTextBox = useMemo(
    () => textBoxes.find((item) => item.id === selectedTextId) ?? null,
    [textBoxes, selectedTextId]
  );

  useEffect(() => {
    if (!isOpen || !renderer || currentPage < 1) {
      return;
    }
    let cancelled = false;
    renderer
      .getPageInfo(currentPage)
      .then((info) => {
        if (!cancelled) {
          setPageDimensions({
            rendererRef: renderer,
            pageNumber: currentPage,
            width: info.width,
            height: info.height,
            rotation: info.rotation,
          });
        }
      })
      .catch(() => {
        // Ignore page lookup errors when switching documents
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, renderer, currentPage]);

  const activeDimensions =
    pageDimensions &&
    pageDimensions.rendererRef === renderer &&
    pageDimensions.pageNumber === currentPage
      ? pageDimensions
      : null;

  const openCodeModal = useCallback(
    (mode: CodeEditorModalMode) => {
      if (onOpenCodeEditor) {
        onOpenCodeEditor(mode);
      } else {
        paperflowEvents.emit('editor:code-open', { mode });
      }
    },
    [onOpenCodeEditor]
  );

  const handleColorChange = useCallback(
    (color: string) => {
      if (!selectedAnnotation) {
        return;
      }
      updateAnnotation(selectedAnnotation.id, { color });
      paperflowEvents.emit('annotation:changed', {
        action: 'update',
        count: annotations.length,
        annotationId: selectedAnnotation.id,
      });
    },
    [annotations.length, selectedAnnotation, updateAnnotation]
  );

  const handleOpacityChange = useCallback(
    (opacity: number) => {
      if (!selectedAnnotation) {
        return;
      }
      updateAnnotation(selectedAnnotation.id, { opacity });
    },
    [selectedAnnotation, updateAnnotation]
  );

  const handleDeleteAnnotation = useCallback(() => {
    if (!selectedAnnotation) {
      return;
    }
    const id = selectedAnnotation.id;
    deleteAnnotation(id);
    selectAnnotation(null);
    paperflowEvents.emit('annotation:changed', {
      action: 'delete',
      count: Math.max(0, annotations.length - 1),
      annotationId: id,
    });
    notify('Annotation deleted', 'info');
  }, [annotations.length, deleteAnnotation, selectAnnotation, selectedAnnotation]);

  if (!isOpen) {
    return null;
  }

  const swatches =
    selectedAnnotation?.type === 'drawing' ? DRAWING_COLORS : HIGHLIGHT_COLORS;

  return (
    <aside
      data-testid="editor-inspector"
      aria-label="Document Inspector"
      className="flex w-72 shrink-0 flex-col border-l border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-950"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-200 px-3 py-2 dark:border-gray-800">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-300">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>Inspector</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          title="Close Inspector"
          aria-label="Close Inspector"
          data-testid="inspector-close-btn"
          className="rounded p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-800 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-200"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* fourJS OptionGroup Tab Strip */}
      <div className="border-b border-gray-200 p-2 dark:border-gray-800">
        <FourOptionGroup
          options={INSPECTOR_TABS}
          value={activeTab}
          onChange={handleTabChange}
          ariaLabel="Inspector sections"
          testId="inspector-tabs"
        />
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-3 text-sm">
        {activeTab === 'properties' && (
          <div className="space-y-4" data-testid="inspector-properties-pane">
            {selectedAnnotation ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-gray-900 dark:text-gray-100">
                    {ANNOTATION_LABELS[selectedAnnotation.type] ??
                      selectedAnnotation.type}
                  </span>
                  <span className="rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                    Page {selectedAnnotation.pageIndex + 1}
                  </span>
                </div>

                {/* Color swatches */}
                <div>
                  <span className="mb-2 block text-xs font-medium text-gray-500 dark:text-gray-400">
                    Color
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {swatches.map((swatch) => (
                      <button
                        key={swatch.value}
                        type="button"
                        title={swatch.name}
                        aria-label={`Set color ${swatch.name}`}
                        onClick={() => handleColorChange(swatch.value)}
                        className={cn(
                          'h-6 w-6 rounded-full border border-gray-300 transition-transform hover:scale-110 dark:border-gray-600',
                          selectedAnnotation.color === swatch.value &&
                            'ring-2 ring-primary-500 ring-offset-2 dark:ring-offset-gray-950'
                        )}
                        style={{ backgroundColor: swatch.value }}
                      />
                    ))}
                  </div>
                </div>

                {/* Opacity via @fourjs/ui Slider */}
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                    <span>Opacity</span>
                    <span data-testid="inspector-opacity-value">
                      {Math.round(selectedAnnotation.opacity * 100)}%
                    </span>
                  </div>
                  <FourOpacitySlider
                    value={selectedAnnotation.opacity}
                    onChange={handleOpacityChange}
                  />
                </div>

                {/* Content preview */}
                {selectedAnnotation.content && (
                  <div>
                    <span className="mb-1 block text-xs font-medium text-gray-500 dark:text-gray-400">
                      Content
                    </span>
                    <p className="line-clamp-4 rounded-md bg-gray-50 p-2 text-xs text-gray-700 dark:bg-gray-900 dark:text-gray-300">
                      {selectedAnnotation.content}
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleDeleteAnnotation}
                  data-testid="inspector-delete-annotation"
                  className="flex w-full items-center justify-center gap-1.5 rounded-md bg-red-50 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-100 dark:bg-red-900/20 dark:text-red-400 dark:hover:bg-red-900/30"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Annotation
                </button>
              </div>
            ) : selectedTextBox ? (
              <TextProperties textBox={selectedTextBox} />
            ) : (
              <div className="space-y-3 rounded-lg border border-dashed border-gray-200 p-4 text-xs text-gray-500 dark:border-gray-800 dark:text-gray-400">
                <p className="font-medium text-gray-700 dark:text-gray-300">
                  No selection
                </p>
                <p>
                  Select an annotation or text box to inspect and adjust its
                  properties.
                </p>
                <div className="space-y-1 border-t border-gray-200 pt-2 dark:border-gray-800">
                  <div className="flex justify-between">
                    <span>Active tool</span>
                    <span className="font-medium capitalize text-gray-800 dark:text-gray-200">
                      {annotationTool ?? editorTool}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Annotations</span>
                    <span className="font-medium text-gray-800 dark:text-gray-200">
                      {annotations.length}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'document' && (
          <div className="space-y-4" data-testid="inspector-document-pane">
            {/* Metadata */}
            <div className="space-y-2 rounded-lg border border-gray-200 p-3 text-xs dark:border-gray-800">
              <div className="flex items-center gap-1.5 font-medium text-gray-800 dark:text-gray-200">
                <FileText className="h-3.5 w-3.5" />
                <span>Document Metadata</span>
              </div>
              <dl className="space-y-1.5 text-gray-600 dark:text-gray-400">
                <div className="flex justify-between gap-2">
                  <dt>File</dt>
                  <dd className="truncate font-medium text-gray-900 dark:text-gray-100">
                    {fileName ?? 'None'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Title</dt>
                  <dd className="truncate font-medium text-gray-900 dark:text-gray-100">
                    {documentInfo?.title ?? '—'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Author</dt>
                  <dd className="truncate font-medium text-gray-900 dark:text-gray-100">
                    {documentInfo?.author ?? '—'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Creator</dt>
                  <dd className="truncate font-medium text-gray-900 dark:text-gray-100">
                    {documentInfo?.creator ?? '—'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Pages</dt>
                  <dd className="font-medium text-gray-900 dark:text-gray-100">
                    {pageCount > 0 ? `${currentPage} / ${pageCount}` : '0'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Zoom</dt>
                  <dd className="font-medium text-gray-900 dark:text-gray-100">
                    {zoom}%
                  </dd>
                </div>
              </dl>
            </div>

            {/* Page Dimensions formatted via @fourjs/core UnitSystem */}
            <div className="space-y-2 rounded-lg border border-gray-200 p-3 text-xs dark:border-gray-800">
              <div className="flex items-center justify-between">
                <span className="font-medium text-gray-800 dark:text-gray-200">
                  Page Size
                </span>
                <span className="text-[11px] text-gray-400">fourJS Units</span>
              </div>
              <FourOptionGroup
                options={UNIT_OPTIONS}
                value={unit}
                onChange={setUnit}
                ariaLabel="Dimension unit"
                testId="inspector-unit-selector"
              />
              {activeDimensions ? (
                <div className="space-y-1 pt-1 text-gray-600 dark:text-gray-400">
                  <div className="flex justify-between">
                    <span>Dimensions</span>
                    <span
                      className="font-mono font-medium text-gray-900 dark:text-gray-100"
                      data-testid="inspector-page-dimensions"
                    >
                      {formatPdfPageDimensions(
                        activeDimensions.width,
                        activeDimensions.height,
                        unit
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Width</span>
                    <span className="font-mono text-gray-800 dark:text-gray-200">
                      {formatPdfLength(activeDimensions.width, unit)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Height</span>
                    <span className="font-mono text-gray-800 dark:text-gray-200">
                      {formatPdfLength(activeDimensions.height, unit)}
                    </span>
                  </div>
                </div>
              ) : (
                <p
                  className="pt-1 text-gray-500 dark:text-gray-400"
                  data-testid="inspector-page-dimensions"
                >
                  {formatPdfPageDimensions(612, 792, unit)} (Letter default)
                </p>
              )}
            </div>

            {/* Source / Code Inspector Actions */}
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => openCodeModal('annotations-json')}
                data-testid="open-annotations-json-btn"
                className="flex w-full items-center justify-center gap-2 rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"
              >
                <Code2 className="h-3.5 w-3.5" />
                Inspect Annotations JSON
              </button>
              <button
                type="button"
                onClick={() =>
                  openCodeModal(ocrResultsSize > 0 ? 'ocr-text' : 'page-text')
                }
                data-testid="open-ocr-text-btn"
                className="flex w-full items-center justify-center gap-2 rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"
              >
                <FileText className="h-3.5 w-3.5" />
                {ocrResultsSize > 0
                  ? `Inspect OCR Text (${ocrResultsSize} pages)`
                  : 'Inspect Page / OCR Text'}
              </button>
            </div>
          </div>
        )}

        {activeTab === 'history' && (
          <div className="space-y-3" data-testid="inspector-history-pane">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-gray-700 dark:text-gray-300">
                <History className="h-3.5 w-3.5" />
                <span>
                  Revision {session.historyIndex + 1} / {session.history.length}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={session.undo}
                  disabled={!session.canUndo}
                  title="Undo revision"
                  data-testid="inspector-undo-btn"
                  className="rounded border border-gray-200 p-1 text-gray-600 hover:bg-gray-100 disabled:opacity-40 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={session.redo}
                  disabled={!session.canRedo}
                  title="Redo revision"
                  data-testid="inspector-redo-btn"
                  className="rounded border border-gray-200 p-1 text-gray-600 hover:bg-gray-100 disabled:opacity-40 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
                >
                  <Redo2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <ul className="space-y-1" aria-label="Revision history">
              {session.history.map((snapshot, index) => {
                const isCurrent = index === session.historyIndex;
                return (
                  <li key={`${index}-${snapshot.label}`}>
                    <button
                      type="button"
                      onClick={() => session.goTo(index)}
                      data-testid={`history-revision-${index}`}
                      aria-current={isCurrent ? 'step' : undefined}
                      className={cn(
                        'flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs transition-colors',
                        isCurrent
                          ? 'bg-primary-50 font-medium text-primary-900 dark:bg-primary-900/30 dark:text-primary-200'
                          : 'text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800'
                      )}
                    >
                      <span className="truncate">{snapshot.label}</span>
                      <span className="ml-2 shrink-0 text-[11px] opacity-70">
                        {snapshot.items.length} items
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </aside>
  );
}
