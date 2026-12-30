import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import Editor from '@/pages/Editor';
import { useAnnotationStore } from '@stores/annotationStore';
import { useDocumentStore } from '@stores/documentStore';
import { useFormStore } from '@stores/formStore';
import { exportPdf } from '@lib/export/pdfExport';
import {
  paperflowEvents,
  resetSharedPaperFlowEditorSession,
} from '@lib/fourjs';

const save = vi.fn();
const download = vi.fn();

vi.mock('@hooks/useFileSystem', () => ({
  useFileSystem: () => ({ save, download }),
}));
vi.mock('@lib/export/pdfExport', () => ({ exportPdf: vi.fn() }));
vi.mock('@hooks/useAutoSave', () => ({ useAutoSave: vi.fn() }));
vi.mock('@hooks/useFormFields', () => ({ useFormFields: vi.fn() }));
vi.mock('@components/layout/Sidebar', () => ({ Sidebar: () => null }));
vi.mock('@components/layout/Toolbar', () => ({ Toolbar: () => null }));
vi.mock('@components/viewer/PDFViewer', () => ({ PDFViewer: () => null }));
vi.mock('@components/fourjs/EditorInspector', () => ({
  EditorInspector: () => null,
}));
vi.mock('@components/fourjs/FourCodeEditorModal', () => ({
  FourCodeEditorModal: () => null,
}));

const original = new Uint8Array([37, 80, 68, 70]).buffer;
const exported = new Uint8Array([10, 20, 30, 40, 50, 60]);
const saved = vi.fn();
const notified = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  save.mockResolvedValue(true);
  vi.mocked(exportPdf).mockResolvedValue(exported);
  useDocumentStore.setState({
    fileData: original,
    fileName: 'contract.pdf',
    isModified: true,
    pageCount: 1,
  });
  useAnnotationStore.setState({
    annotations: [
      {
        id: 'ann-1',
        type: 'highlight',
        pageIndex: 0,
        rects: [{ x: 10, y: 20, width: 100, height: 14 }],
        color: '#FFEB3B',
        opacity: 0.5,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ],
  });
  useFormStore.setState({
    isDirty: true,
    fields: [
      {
        id: 'field-1',
        type: 'number',
        name: 'quantity',
        pageIndex: 0,
        bounds: { x: 20, y: 40, width: 120, height: 20 },
        value: 0,
        required: false,
        readonly: false,
      },
    ],
  });
  const offSaved = paperflowEvents.on('document:saved', saved);
  const offNotify = paperflowEvents.on('notification', notified);
  return () => {
    offSaved();
    offNotify();
  };
});

afterEach(() => {
  cleanup();
  resetSharedPaperFlowEditorSession();
  useDocumentStore.setState(useDocumentStore.getInitialState());
  useAnnotationStore.setState(useAnnotationStore.getInitialState());
  useFormStore.setState(useFormStore.getInitialState());
});

describe.each(['palette', 'header'])('%s PDF actions', (source) => {
  async function run(mode: 'save' | 'download') {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <Editor />
      </MemoryRouter>
    );
    if (source === 'palette') {
      await user.click(screen.getByTestId('command-palette-btn'));
      await user.click(
        screen.getByTestId(`command-item-paperflow.file.${mode}`)
      );
    } else {
      await user.click(screen.getByTestId(`${mode}-button`));
    }
  }

  it.each(['save', 'download'] as const)(
    'aborts %s and keeps edits on export failure',
    async (mode) => {
      vi.mocked(exportPdf).mockRejectedValueOnce(
        new Error('Corrupt font stream')
      );
      await run(mode);

      await waitFor(() =>
        expect(notified).toHaveBeenCalledWith(
          expect.objectContaining({
            tone: 'error',
            message: expect.stringContaining('Corrupt font stream'),
          })
        )
      );
      expect(notified).toHaveBeenCalledTimes(1);
      expect(exportPdf).toHaveBeenCalledTimes(1);
      expect(save).not.toHaveBeenCalled();
      expect(download).not.toHaveBeenCalled();
      expect(saved).not.toHaveBeenCalled();
      expect(useDocumentStore.getState().isModified).toBe(true);
      expect(useDocumentStore.getState().fileData).toBe(original);
      expect(useAnnotationStore.getState().annotations[0]?.id).toBe('ann-1');
      expect(useFormStore.getState().isDirty).toBe(true);
      expect(useFormStore.getState().fields[0]?.value).toBe(0);
    }
  );

  it.each(['save', 'download'] as const)(
    'uses only the exported bytes for %s',
    async (mode) => {
      await run(mode);
      await waitFor(() =>
        expect(saved).toHaveBeenCalledWith({
          fileName: 'contract.pdf',
          byteLength: exported.byteLength,
          mode,
        })
      );
      expect(saved).toHaveBeenCalledTimes(1);
      expect(exportPdf).toHaveBeenCalledWith(
        original,
        { includeAnnotations: true, includeFormData: true },
        [expect.objectContaining({ id: 'ann-1' })],
        [expect.objectContaining({ id: 'field-1', type: 'text', value: '0' })]
      );
      if (mode === 'save') {
        expect(save).toHaveBeenCalledExactlyOnceWith(exported);
        expect(download).not.toHaveBeenCalled();
      } else {
        expect(download).toHaveBeenCalledExactlyOnceWith(
          exported,
          'contract.pdf'
        );
        expect(save).not.toHaveBeenCalled();
      }
      expect(notified).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          tone: 'success',
          message:
            mode === 'save' ? 'Saved contract.pdf' : 'Downloaded contract.pdf',
        })
      );
    }
  );

  it('does not report success if the user cancels the save', async () => {
    save.mockResolvedValueOnce(false);
    await run('save');
    expect(save).toHaveBeenCalledExactlyOnceWith(exported);
    expect(download).not.toHaveBeenCalled();
    expect(saved).not.toHaveBeenCalled();
    expect(notified).not.toHaveBeenCalled();
  });
});
