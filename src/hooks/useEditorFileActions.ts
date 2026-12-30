import { useCallback } from 'react';
import { useAnnotationStore } from '@stores/annotationStore';
import { useDocumentStore } from '@stores/documentStore';
import { useFormStore } from '@stores/formStore';
import { exportPdf } from '@lib/export/pdfExport';
import { notify, paperflowEvents } from '@lib/fourjs/events';
import type { FormField as ExportFormField } from '@/types';
import { useFileSystem } from './useFileSystem';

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
 * Provide file actions for the editor and header. Only a successful export
 * can write a file, start a download or signal that the document was saved.
 */
export function useEditorFileActions() {
  const files = useFileSystem();
  const { save, download } = files;

  const handleSaveOrDownload = useCallback(
    async (mode: 'save' | 'download') => {
      const { fileData, fileName } = useDocumentStore.getState();
      if (!fileData) {
        notify('No document open to save', 'warning');
        return;
      }

      let bytes: Uint8Array;
      try {
        bytes = await exportPdf(
          fileData,
          { includeAnnotations: true, includeFormData: true },
          useAnnotationStore.getState().annotations,
          buildExportFormFields()
        );
      } catch (error) {
        const detail =
          error instanceof Error && error.message ? `: ${error.message}` : '';
        notify(`Failed to export PDF for ${mode}${detail}`, 'error', 6);
        return;
      }

      const targetName = fileName ?? 'document.pdf';
      if (mode === 'save') {
        if (!(await save(bytes))) return;
      } else {
        download(bytes, targetName);
      }

      paperflowEvents.emit('document:saved', {
        fileName: targetName,
        byteLength: bytes.byteLength,
        mode,
      });
      notify(
        `${mode === 'save' ? 'Saved' : 'Downloaded'} ${targetName}`,
        'success'
      );
    },
    [download, save]
  );

  return { ...files, handleSaveOrDownload };
}
