import { useCallback, useState } from 'react';
import {
  Command,
  Download,
  FileUp,
  Image,
  Link as LinkIcon,
  Mail,
  Minimize2,
  PanelRight,
  Printer,
  Save,
  Settings,
} from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@components/ui/Button';
import { ThemeToggle } from '@components/ui/ThemeToggle';
import { useDocumentStore } from '@stores/documentStore';
import { useAnnotationStore } from '@stores/annotationStore';
import { useFormStore } from '@stores/formStore';
import { useFileSystem } from '@hooks/useFileSystem';
import { ImageExportDialog } from '@components/export/ImageExportDialog';
import { CompressDialog } from '@components/export/CompressDialog';
import { PrintDialog } from '@components/print/PrintDialog';
import { exportPdf } from '@lib/export/pdfExport';
import { openEmailWithDocument } from '@lib/share/emailShare';
import { copyLinkToClipboard, isDocumentFromUrl } from '@lib/share/copyLink';
import { notify, paperflowEvents } from '@lib/fourjs/events';
import type { FormField as ExportFormField } from '@/types';
import { cn } from '@utils/cn';

/**
 * Optional shell callbacks for the top `Header` bar.
 */
export interface HeaderProps {
  /** Optional handler to open the fourJS Command Palette (`Ctrl+K`). */
  onOpenCommandPalette?: () => void;
  /** Optional handler to toggle the right-hand Inspector panel. */
  onToggleInspector?: () => void;
  /** Whether the right-hand Inspector panel is currently open. */
  isInspectorOpen?: boolean;
}

function buildExportFormFields(): ExportFormField[] {
  return useFormStore.getState().fields.map((field) => ({
    id: field.id,
    pageIndex: field.pageIndex,
    type: field.type === 'number' ? 'text' : field.type,
    name: field.name,
    bounds: field.bounds,
    value:
      typeof field.value === 'boolean'
        ? field.value
        : String(field.value ?? ''),
    required: field.required,
    readonly: field.readonly,
  }));
}

/**
 * Top application bar with PaperFlow home link, open file indicator, wired Save and Download
 * actions via `exportPdf` and `useFileSystem`, Command Palette and Inspector toggles,
 * export/print/share dialogs, and theme/settings controls.
 */
export function Header({
  onOpenCommandPalette,
  onToggleInspector,
  isInspectorOpen = false,
}: HeaderProps = {}) {
  const fileName = useDocumentStore((state) => state.fileName);
  const fileData = useDocumentStore((state) => state.fileData);
  const isModified = useDocumentStore((state) => state.isModified);
  const { save, download, isSaving } = useFileSystem();

  const [showImageExport, setShowImageExport] = useState(false);
  const [showCompress, setShowCompress] = useState(false);
  const [showPrint, setShowPrint] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);

  const documentUrl =
    typeof window !== 'undefined' ? window.location.href : null;
  const hasUrlSource = isDocumentFromUrl(documentUrl);

  const buildPdfBytes = useCallback(async (): Promise<Uint8Array | null> => {
    if (!fileData) {
      notify('No document open to save', 'warning');
      return null;
    }
    const annotations = useAnnotationStore.getState().annotations;
    const formFields = buildExportFormFields();
    try {
      return await exportPdf(
        fileData,
        { includeAnnotations: true, includeFormData: true },
        annotations,
        formFields
      );
    } catch {
      return new Uint8Array(fileData.slice(0));
    }
  }, [fileData]);

  const handleSave = useCallback(async () => {
    const bytes = await buildPdfBytes();
    if (!bytes) {
      return;
    }
    const targetName = fileName ?? 'document.pdf';
    const saved = await save(bytes);
    if (saved) {
      paperflowEvents.emit('document:saved', {
        fileName: targetName,
        byteLength: bytes.byteLength,
        mode: 'save',
      });
      notify(`Saved ${targetName}`, 'success');
    }
  }, [buildPdfBytes, fileName, save]);

  const handleDownload = useCallback(async () => {
    const bytes = await buildPdfBytes();
    if (!bytes) {
      return;
    }
    const targetName = fileName ?? 'document.pdf';
    download(bytes, targetName);
    paperflowEvents.emit('document:saved', {
      fileName: targetName,
      byteLength: bytes.byteLength,
      mode: 'download',
    });
    notify(`Downloaded ${targetName}`, 'success');
  }, [buildPdfBytes, download, fileName]);

  const handleEmail = () => {
    openEmailWithDocument(
      fileName ?? 'document.pdf',
      hasUrlSource ? (documentUrl ?? undefined) : undefined
    );
  };

  const handleCopyLink = async () => {
    if (documentUrl) {
      const success = await copyLinkToClipboard(documentUrl);
      if (success) {
        setCopySuccess(true);
        notify('Link copied to clipboard', 'success', 2.5);
        setTimeout(() => setCopySuccess(false), 2000);
      }
    }
  };

  const handleCommandPalette = () => {
    if (onOpenCommandPalette) {
      onOpenCommandPalette();
    } else {
      paperflowEvents.emit('palette:toggle', { open: true });
    }
  };

  const handleInspectorToggle = () => {
    if (onToggleInspector) {
      onToggleInspector();
    } else {
      paperflowEvents.emit('inspector:toggle', {});
    }
  };

  return (
    <>
      <header className="flex h-11 items-center justify-between border-b border-gray-200 bg-white px-3 dark:border-gray-800 dark:bg-gray-950">
        <div className="flex items-center gap-4">
          <Link to="/" className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary-900 text-white">
              <FileUp className="h-4 w-4" />
            </div>
            <span className="text-base font-semibold text-gray-900 dark:text-white">
              PaperFlow
            </span>
          </Link>

          {fileName && (
            <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
              <span className="text-gray-400">/</span>
              <span>
                {fileName}
                {isModified && <span className="ml-1 text-primary-500">*</span>}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            title="Command Palette (Ctrl+K)"
            onClick={handleCommandPalette}
            data-testid="command-palette-btn"
          >
            <Command className="h-4 w-4" />
          </Button>

          <Button
            variant="ghost"
            size="sm"
            title="Toggle Inspector (Ctrl+I)"
            onClick={handleInspectorToggle}
            data-testid="toggle-inspector-btn"
            className={cn(
              isInspectorOpen &&
                'bg-primary-100 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300'
            )}
          >
            <PanelRight className="h-4 w-4" />
          </Button>

          <div className="mx-1 h-6 w-px bg-gray-200 dark:bg-gray-700" />

          <Button
            variant="ghost"
            size="sm"
            title="Save"
            disabled={isSaving}
            onClick={() => void handleSave()}
            data-testid="save-button"
          >
            <Save className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            title="Download"
            disabled={isSaving}
            onClick={() => void handleDownload()}
            data-testid="download-button"
          >
            <Download className="h-4 w-4" />
          </Button>

          {/* Sprint 9: Export, Print, Share */}
          <div className="mx-1 h-6 w-px bg-gray-200 dark:bg-gray-700" />

          <Button
            variant="ghost"
            size="sm"
            title="Export as Image"
            onClick={() => setShowImageExport(true)}
            data-testid="export-image"
          >
            <Image className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            title="Compress PDF"
            onClick={() => setShowCompress(true)}
          >
            <Minimize2 className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            title="Print"
            onClick={() => setShowPrint(true)}
            data-testid="print"
          >
            <Printer className="h-4 w-4" />
          </Button>

          <div className="mx-1 h-6 w-px bg-gray-200 dark:bg-gray-700" />

          <Button
            variant="ghost"
            size="sm"
            title="Email Document"
            onClick={handleEmail}
            data-testid="email"
          >
            <Mail className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            title={copySuccess ? 'Copied!' : 'Copy Link'}
            onClick={handleCopyLink}
            data-testid="copy-link"
          >
            <LinkIcon className="h-4 w-4" />
          </Button>

          <div className="mx-1 h-6 w-px bg-gray-200 dark:bg-gray-700" />

          <ThemeToggle />
          <Link to="/settings">
            <Button variant="ghost" size="sm" title="Settings">
              <Settings className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </header>

      {/* Dialogs */}
      <ImageExportDialog
        isOpen={showImageExport}
        onClose={() => setShowImageExport(false)}
      />
      <CompressDialog
        isOpen={showCompress}
        onClose={() => setShowCompress(false)}
      />
      <PrintDialog isOpen={showPrint} onClose={() => setShowPrint(false)} />
    </>
  );
}
