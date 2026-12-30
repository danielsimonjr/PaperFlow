import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Header } from '@components/layout/Header';
import { Sidebar } from '@components/layout/Sidebar';
import { Toolbar } from '@components/layout/Toolbar';
import { PDFViewer } from '@components/viewer/PDFViewer';
import { SearchBar } from '@components/toolbar/SearchBar';
import { LoadingOverlay } from '@components/ui/LoadingIndicator';
import { OCRDialog } from '@components/ocr/OCRDialog';
import { ImageExportDialog } from '@components/export/ImageExportDialog';
import { CompressDialog } from '@components/export/CompressDialog';
import { PrintDialog } from '@components/print/PrintDialog';
import {
  EditorInspector,
  FourCodeEditorModal,
  FourCommandPalette,
  FourNotificationHost,
} from '@components/fourjs';
import { useFileSystem } from '@hooks/useFileSystem';
import { useBeforeUnload } from '@hooks/useBeforeUnload';
import { useAutoSave } from '@hooks/useAutoSave';
import { useFormFields } from '@hooks/useFormFields';
import { useAnnotationStore } from '@stores/annotationStore';
import { useDocumentStore } from '@stores/documentStore';
import { useSignatureStore } from '@stores/signatureStore';
import { useUIStore, type EditorTool } from '@stores/uiStore';
import { exportPdf } from '@lib/export/pdfExport';
import {
  createPaperFlowCommands,
  notify,
  paperflowEvents,
  usePaperFlowEditorSession,
  type CodeEditorModalMode,
  type InspectorTab,
} from '@lib/fourjs';
import type { AnnotationType } from '@/types';

/**
 * Render the unified fourJS-backed editor shell for the open PDF: Header, Toolbar,
 * collapsible left Sidebar, PDFViewer canvas, collapsible right EditorInspector,
 * OCRDialog, Command Palette (`Ctrl+K`), Code/JSON Inspector Modal, and MessageBoard notifications.
 */
export default function Editor() {
  const [searchParams] = useSearchParams();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isInspectorOpen, setIsInspectorOpen] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('properties');
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [codeModalState, setCodeModalState] = useState<{
    isOpen: boolean;
    mode: CodeEditorModalMode;
  }>({ isOpen: false, mode: 'annotations-json' });
  const [showImageExport, setShowImageExport] = useState(false);
  const [showCompress, setShowCompress] = useState(false);
  const [showPrint, setShowPrint] = useState(false);

  const { open, openFromUrl, save, download, isLoading, loadProgress, error } =
    useFileSystem();
  const isModified = useDocumentStore((state) => state.isModified);
  const documentError = useDocumentStore((state) => state.error);
  const fileName = useDocumentStore((state) => state.fileName);

  const session = usePaperFlowEditorSession();
  const lastErrorRef = useRef<string | null>(null);

  // Warn before leaving with unsaved changes
  useBeforeUnload(isModified);

  // Initialize form fields extraction
  useFormFields();

  // Enable auto-save
  useAutoSave({
    enabled: true,
    onAutoSave: () => {
      console.debug('Auto-saved document');
    },
    onAutoSaveError: (err) => {
      console.error('Auto-save failed:', err);
    },
  });

  // Load PDF from URL parameter on mount
  useEffect(() => {
    const urlParam = searchParams.get('url');
    if (urlParam) {
      openFromUrl(urlParam);
    }
  }, [searchParams, openFromUrl]);

  // Surface file/document errors through @fourjs/ui MessageBoard
  useEffect(() => {
    const activeError = error || documentError;
    if (activeError && activeError !== lastErrorRef.current) {
      lastErrorRef.current = activeError;
      notify(activeError, 'error', 6);
    } else if (!activeError) {
      lastErrorRef.current = null;
    }
  }, [error, documentError]);

  // Subscribe to shell lifecycle events on paperflowEvents
  useEffect(() => {
    const unsubInspector = paperflowEvents.on('inspector:toggle', (event) => {
      if (event.tab) {
        setInspectorTab(event.tab);
      }
      if (typeof event.open === 'boolean') {
        setIsInspectorOpen(event.open);
      } else {
        setIsInspectorOpen((prev) => !prev);
      }
    });

    const unsubCode = paperflowEvents.on('editor:code-open', (event) => {
      setCodeModalState({ isOpen: true, mode: event.mode });
    });

    const unsubPalette = paperflowEvents.on('palette:toggle', (event) => {
      if (typeof event.open === 'boolean') {
        setIsPaletteOpen(event.open);
      } else {
        setIsPaletteOpen((prev) => !prev);
      }
    });

    return () => {
      unsubInspector();
      unsubCode();
      unsubPalette();
    };
  }, []);

  // Global keyboard shortcuts: Ctrl+F (Search), Ctrl+K (Command Palette), Ctrl+I (Inspector)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsPaletteOpen((prev) => !prev);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        setIsInspectorOpen((prev) => !prev);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && fileName) {
        e.preventDefault();
        setIsSearchOpen(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [fileName]);

  const handleSaveOrDownload = useCallback(
    async (mode: 'save' | 'download') => {
      const { fileData, fileName: currentFileName } =
        useDocumentStore.getState();
      if (!fileData) {
        notify('No document open to save', 'warning');
        return;
      }
      const annotations = useAnnotationStore.getState().annotations;
      let bytes: Uint8Array;
      try {
        bytes = await exportPdf(
          fileData,
          { includeAnnotations: true, includeFormData: true },
          annotations,
          []
        );
      } catch {
        bytes = new Uint8Array(fileData.slice(0));
      }
      const targetName = currentFileName ?? 'document.pdf';
      if (mode === 'save') {
        const saved = await save(bytes);
        if (saved) {
          paperflowEvents.emit('document:saved', {
            fileName: targetName,
            byteLength: bytes.byteLength,
            mode: 'save',
          });
          notify(`Saved ${targetName}`, 'success');
        }
      } else {
        download(bytes, targetName);
        paperflowEvents.emit('document:saved', {
          fileName: targetName,
          byteLength: bytes.byteLength,
          mode: 'download',
        });
        notify(`Downloaded ${targetName}`, 'success');
      }
    },
    [download, save]
  );

  const commandRegistry = useMemo(() => {
    const isMac =
      typeof navigator !== 'undefined' &&
      /mac/i.test(navigator.platform ?? '');

    return createPaperFlowCommands(
      {
        openPdf: () => open(),
        savePdf: () => handleSaveOrDownload('save'),
        downloadPdf: () => handleSaveOrDownload('download'),
        runOcr: () => useUIStore.getState().openDialog('ocr'),
        searchDocument: () => setIsSearchOpen(true),
        toggleSidebar: () => useUIStore.getState().toggleSidebar(),
        toggleInspector: () => setIsInspectorOpen((prev) => !prev),
        toggleDarkMode: () => useUIStore.getState().toggleDarkMode(),
        inspectAnnotationsJson: () =>
          setCodeModalState({ isOpen: true, mode: 'annotations-json' }),
        inspectOcrText: () =>
          setCodeModalState({ isOpen: true, mode: 'ocr-text' }),
        inspectPageText: () =>
          setCodeModalState({ isOpen: true, mode: 'page-text' }),
        exportImage: () => setShowImageExport(true),
        compressPdf: () => setShowCompress(true),
        printDocument: () => setShowPrint(true),
        addSignature: () => useSignatureStore.getState().openModal(false),
        zoomIn: () => useDocumentStore.getState().zoomIn(),
        zoomOut: () => useDocumentStore.getState().zoomOut(),
        fitWidth: () => useDocumentStore.getState().fitToWidth(),
        fitPage: () => useDocumentStore.getState().fitToPage(),
        undo: () => session.undo(),
        redo: () => session.redo(),
        setTool: (tool: string) => {
          if (
            ['highlight', 'underline', 'strikethrough', 'note'].includes(tool)
          ) {
            useAnnotationStore
              .getState()
              .setActiveTool(tool as AnnotationType);
          } else {
            useAnnotationStore.getState().setActiveTool(null);
            useUIStore.getState().setActiveTool(tool as EditorTool);
          }
        },
      },
      isMac
    );
  }, [handleSaveOrDownload, open, session]);

  useEffect(() => {
    return () => {
      commandRegistry.dispose();
    };
  }, [commandRegistry]);

  const handleSearchClose = useCallback(() => {
    setIsSearchOpen(false);
  }, []);

  return (
    <div className="flex h-screen flex-col bg-gray-100 dark:bg-gray-900">
      <Header
        onOpenCommandPalette={() => setIsPaletteOpen(true)}
        onToggleInspector={() => setIsInspectorOpen((prev) => !prev)}
        isInspectorOpen={isInspectorOpen}
      />
      <Toolbar />

      {/* Search bar */}
      {isSearchOpen && (
        <div className="absolute left-1/2 top-28 z-50 w-full max-w-md -translate-x-1/2 px-4">
          <SearchBar isOpen={isSearchOpen} onClose={handleSearchClose} />
        </div>
      )}

      <div className="flex flex-1 overflow-hidden">
        <Sidebar />
        <main className="flex-1 overflow-auto" data-testid="pdf-viewer">
          <PDFViewer />
        </main>
        <EditorInspector
          isOpen={isInspectorOpen}
          activeTab={inspectorTab}
          onTabChange={setInspectorTab}
          onClose={() => setIsInspectorOpen(false)}
          onOpenCodeEditor={(mode) => setCodeModalState({ isOpen: true, mode })}
        />
      </div>

      {/* Loading overlay */}
      {isLoading && (
        <LoadingOverlay
          message="Loading PDF from URL..."
          progress={loadProgress}
          showProgress={loadProgress > 0}
        />
      )}

      {/* Mounted dialogs & fourJS editor surfaces */}
      <OCRDialog />
      <ImageExportDialog
        isOpen={showImageExport}
        onClose={() => setShowImageExport(false)}
      />
      <CompressDialog
        isOpen={showCompress}
        onClose={() => setShowCompress(false)}
      />
      <PrintDialog isOpen={showPrint} onClose={() => setShowPrint(false)} />

      <FourCommandPalette
        isOpen={isPaletteOpen}
        onClose={() => setIsPaletteOpen(false)}
        commands={commandRegistry}
      />

      <FourCodeEditorModal
        isOpen={codeModalState.isOpen}
        mode={codeModalState.mode}
        onModeChange={(mode) => setCodeModalState({ isOpen: true, mode })}
        onClose={() =>
          setCodeModalState((prev) => ({ ...prev, isOpen: false }))
        }
      />

      <FourNotificationHost placement="bottom" />
    </div>
  );
}
