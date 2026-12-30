import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Code2, Copy, X } from 'lucide-react';
import {
  createEditor,
  getDefaultThemeService,
  type CodeEditor,
} from '@fourjs/ui/editor';
import { useAnnotationStore } from '@stores/annotationStore';
import { useDocumentStore } from '@stores/documentStore';
import { useOCRStore } from '@stores/ocrStore';
import { useUIStore } from '@stores/uiStore';
import {
  notify,
  paperflowEvents,
  type CodeEditorModalMode,
} from '@lib/fourjs/events';
import type { Annotation } from '@/types';
import { FourOptionGroup, type FourOptionItem } from './FourOptionGroup';

const MODE_OPTIONS: readonly FourOptionItem<CodeEditorModalMode>[] = [
  {
    value: 'annotations-json',
    label: 'Annotations JSON',
    title: 'Inspect and edit PaperFlow annotations JSON',
    testId: 'code-mode-annotations',
  },
  {
    value: 'ocr-text',
    label: 'OCR Text',
    title: 'Inspect recognized OCR text',
    testId: 'code-mode-ocr',
  },
  {
    value: 'page-text',
    label: 'Page Text',
    title: 'Inspect extracted PDF text for the current page',
    testId: 'code-mode-page',
  },
];

/**
 * Props for `FourCodeEditorModal`.
 */
export interface FourCodeEditorModalProps {
  /** Whether the code editor modal is open. */
  isOpen: boolean;
  /** Currently selected content inspection mode. */
  mode: CodeEditorModalMode;
  /** Optional callback when the user switches inspection mode. */
  onModeChange?: (mode: CodeEditorModalMode) => void;
  /** Callback when the modal should close. */
  onClose: () => void;
}

function isAnnotationRecord(value: unknown): value is Annotation {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    candidate.id.trim().length > 0 &&
    typeof candidate.type === 'string' &&
    typeof candidate.pageIndex === 'number'
  );
}

/**
 * Modal code and text inspection surface powered by `@fourjs/ui/editor`'s `createEditor`
 * and `ThemeService`, supporting live Annotations JSON editing with syntax highlighting
 * as well as read-only OCR and PDF page text inspection.
 */
export function FourCodeEditorModal({
  isOpen,
  mode,
  onModeChange,
  onClose,
}: FourCodeEditorModalProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<CodeEditor | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [extractedPageText, setExtractedPageText] = useState<{
    rendererRef: unknown;
    pageNumber: number;
    text: string;
  } | null>(null);

  const annotations = useAnnotationStore((state) => state.annotations);
  const ocrResults = useOCRStore((state) => state.results);
  const renderer = useDocumentStore((state) => state.renderer);
  const currentPage = useDocumentStore((state) => state.currentPage);
  const darkMode = useUIStore((state) => state.darkMode);

  // Extract page text asynchronously when viewing page-text mode
  useEffect(() => {
    if (!isOpen || mode !== 'page-text' || !renderer) {
      return;
    }
    let cancelled = false;
    renderer
      .getTextContentAsString(currentPage)
      .then((text) => {
        if (!cancelled) {
          setExtractedPageText({
            rendererRef: renderer,
            pageNumber: currentPage,
            text: text || '(No text layer found on this page. Try running OCR.)',
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setExtractedPageText({
            rendererRef: renderer,
            pageNumber: currentPage,
            text: '(Unable to extract text from this page.)',
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, mode, renderer, currentPage]);

  const initialContent = useMemo(() => {
    if (mode === 'annotations-json') {
      return JSON.stringify(annotations, null, 2);
    }
    if (mode === 'ocr-text') {
      if (ocrResults.size === 0) {
        return '// No OCR results yet. Run OCR from the toolbar or Command Palette to extract text.';
      }
      const entries = Array.from(ocrResults.entries()).sort(([a], [b]) => a - b);
      return entries
        .map(
          ([pageIndex, result]) =>
            `--- Page ${pageIndex + 1} (${Math.round(result.confidence)}% confidence) ---\n${result.text}`
        )
        .join('\n\n');
    }
    if (!renderer) {
      return '// No PDF document is currently open.';
    }
    if (
      extractedPageText &&
      extractedPageText.rendererRef === renderer &&
      extractedPageText.pageNumber === currentPage
    ) {
      return extractedPageText.text;
    }
    return 'Loading page text...';
  }, [annotations, currentPage, extractedPageText, mode, ocrResults, renderer]);

  const language = mode === 'annotations-json' ? 'json' : 'plaintext';
  const readOnly = mode !== 'annotations-json';

  // Mount and dispose @fourjs/ui/editor CodeEditor
  useEffect(() => {
    const host = hostRef.current;
    if (!isOpen || !host) {
      return;
    }

    const themeService = getDefaultThemeService();
    const themeName = darkMode ? 'vs-dark' : 'vs';
    themeService.setTheme(themeName);

    const editor = createEditor(
      host,
      {
        value: initialContent,
        language,
        theme: themeName,
        readOnly,
        wordWrap: 'on',
        fontSize: 13,
        lineNumbers: 'on',
        minimap: { enabled: false },
        ariaLabel: `PaperFlow ${mode} code editor`,
      },
      { themes: themeService }
    );

    editorRef.current = editor;

    const layoutToHost = () => {
      const rect = host.getBoundingClientRect();
      const width = Math.max(320, Math.floor(rect.width || 720));
      const height = Math.max(240, Math.floor(rect.height || 380));
      editor.layout({ width, height });
    };

    layoutToHost();

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        if (!editor.isDisposed()) {
          layoutToHost();
        }
      });
      resizeObserver.observe(host);
    }

    return () => {
      resizeObserver?.disconnect();
      editor.dispose();
      editorRef.current = null;
    };
  }, [darkMode, initialContent, isOpen, language, mode, readOnly]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleModeChange = useCallback(
    (nextMode: CodeEditorModalMode) => {
      setValidationError(null);
      onModeChange?.(nextMode);
    },
    [onModeChange]
  );

  const handleApplyAnnotations = useCallback(() => {
    const editor = editorRef.current;
    if (!editor || mode !== 'annotations-json') {
      return;
    }
    try {
      const parsed: unknown = JSON.parse(editor.getValue());
      if (!Array.isArray(parsed)) {
        setValidationError('Annotations JSON must be a top-level array.');
        return;
      }
      if (!parsed.every(isAnnotationRecord)) {
        setValidationError(
          'Every annotation must be an object with string "id", string "type", and numeric "pageIndex".'
        );
        return;
      }

      const normalized: Annotation[] = parsed.map((item) => ({
        ...item,
        rects: Array.isArray(item.rects) ? item.rects : [],
        color: typeof item.color === 'string' ? item.color : '#FFEB3B',
        opacity: typeof item.opacity === 'number' ? item.opacity : 0.5,
        createdAt: item.createdAt ? new Date(item.createdAt) : new Date(),
        updatedAt: new Date(),
      }));

      useAnnotationStore.setState({
        annotations: normalized,
        selectedId: null,
      });
      paperflowEvents.emit('annotation:changed', {
        action: 'import',
        count: normalized.length,
      });
      setValidationError(null);
      notify(`Applied ${normalized.length} annotation(s) from JSON`, 'success');
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : 'Invalid JSON syntax.'
      );
    }
  }, [mode]);

  const handleCopy = useCallback(async () => {
    const text = editorRef.current?.getValue() ?? initialContent;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      setCopied(true);
      notify('Copied content to clipboard', 'success', 2.5);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      notify('Failed to copy to clipboard', 'error');
    }
  }, [initialContent]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Document Source & Code Inspector"
      data-testid="four-code-editor-modal"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="flex h-[75vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-2xl dark:border-gray-700 dark:bg-gray-900">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-4 py-2.5 dark:border-gray-800">
          <div className="flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-gray-100">
            <Code2 className="h-4 w-4 text-primary-600 dark:text-primary-400" />
            <span>Document Inspector Editor</span>
          </div>

          <div className="w-80">
            <FourOptionGroup
              options={MODE_OPTIONS}
              value={mode}
              onChange={handleModeChange}
              ariaLabel="Code editor mode"
              testId="code-editor-mode-tabs"
            />
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close code editor"
            data-testid="code-editor-close-btn"
            className="rounded p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-800 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Editor Surface */}
        <div
          ref={hostRef}
          data-testid="four-code-editor-surface"
          className="relative flex-1 overflow-hidden bg-white dark:bg-[#1e1e1e]"
        />

        {/* Validation Error */}
        {validationError && (
          <div
            role="alert"
            data-testid="code-editor-error"
            className="border-t border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-300"
          >
            {validationError}
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-gray-200 bg-gray-50 px-4 py-2.5 dark:border-gray-800 dark:bg-gray-950">
          <span className="text-xs text-gray-500 dark:text-gray-400">
            Powered by @fourjs/ui/editor ({language})
            {readOnly ? ' · Read-only' : ' · Live JSON'}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              data-testid="code-editor-copy-btn"
              className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-green-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? 'Copied' : 'Copy'}
            </button>

            {mode === 'annotations-json' && (
              <button
                type="button"
                onClick={handleApplyAnnotations}
                data-testid="code-editor-apply-btn"
                className="inline-flex items-center gap-1.5 rounded-md bg-primary-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-primary-700"
              >
                Apply Changes
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
