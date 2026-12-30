import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button, Panel } from '@fourjs/ui';
import {
  EditorInspector,
  FourCodeEditorModal,
  FourCommandPalette,
  FourNotificationHost,
  FourOptionGroup,
  FourUIHost,
} from '@components/fourjs';
import { Sidebar } from '@components/layout/Sidebar';
import {
  createPaperFlowCommands,
  notify,
  resetSharedPaperFlowEditorSession,
} from '@lib/fourjs';
import { useAnnotationStore } from '@stores/annotationStore';
import { useDocumentStore } from '@stores/documentStore';
import { useOCRStore } from '@stores/ocrStore';
import { useTextStore } from '@stores/textStore';
import { useUIStore } from '@stores/uiStore';
import type { Annotation } from '@/types';

function createSampleAnnotation(overrides: Partial<Annotation> = {}): Annotation {
  const now = new Date('2026-01-01T00:00:00.000Z');
  return {
    id: overrides.id ?? 'ann-1',
    type: overrides.type ?? 'highlight',
    pageIndex: overrides.pageIndex ?? 0,
    rects: overrides.rects ?? [{ x: 12, y: 24, width: 120, height: 18 }],
    color: overrides.color ?? '#FFEB3B',
    opacity: overrides.opacity ?? 0.5,
    content: overrides.content ?? 'Important clause',
    createdAt: overrides.createdAt ?? now,
    updatedAt: overrides.updatedAt ?? now,
  };
}

describe('fourJS UI & Editor React components', () => {
  beforeEach(() => {
    if (typeof Element !== 'undefined' && !Element.prototype.scrollIntoView) {
      Element.prototype.scrollIntoView = vi.fn();
    }
    resetSharedPaperFlowEditorSession();
    useAnnotationStore.setState({
      annotations: [],
      selectedId: null,
      activeTool: null,
      activeColor: '#FFEB3B',
      activeOpacity: 0.5,
    });
    useTextStore.setState({
      textBoxes: [],
      selectedId: null,
      editingId: null,
      activeTool: null,
    });
    useDocumentStore.setState({
      fileName: 'Architecture.pdf',
      documentInfo: {
        numPages: 4,
        title: 'FourJS Architecture',
        author: 'Daniel',
        creator: 'PaperFlow',
      },
      pageCount: 4,
      currentPage: 1,
      zoom: 100,
      viewMode: 'single',
      renderer: null,
    });
    useOCRStore.getState().reset();
    useUIStore.setState({ darkMode: false, sidebarOpen: true, activeDialog: null });
  });

  afterEach(() => {
    resetSharedPaperFlowEditorSession();
  });

  describe('FourUIHost', () => {
    it('mounts a @fourjs/ui widget tree, updates on syncVersion, and disposes on unmount', () => {
      const panel = new Panel();
      const btn = new Button({ accessibility: { role: 'button', label: 'Run Action' } });
      panel.add(btn);

      const { rerender, unmount } = render(
        <FourUIHost widget={panel} syncVersion={0} testId="host-box" />
      );

      const host = screen.getByTestId('host-box');
      expect(host.querySelector('[data-four="root"]')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Run Action' })).toBeInTheDocument();
      expect(document.getElementById('paperflow-fourjs-ui-theme')).toBeTruthy();

      btn.label = 'Updated Action';
      rerender(<FourUIHost widget={panel} syncVersion={1} testId="host-box" />);
      expect(screen.getByRole('button', { name: 'Updated Action' })).toBeInTheDocument();

      unmount();
      expect(host.querySelector('[data-four="root"]')).toBeNull();
      panel.dispose();
    });
  });

  describe('FourOptionGroup', () => {
    it('renders @fourjs/ui OptionGroup tabs and notifies on selection change', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();

      render(
        <FourOptionGroup
          options={[
            { value: 'a', label: 'Alpha', title: 'Alpha Tab', testId: 'opt-a' },
            { value: 'b', label: 'Beta', title: 'Beta Tab', testId: 'opt-b' },
          ]}
          value="a"
          onChange={onChange}
          ariaLabel="Test options"
          testId="opt-group"
        />
      );

      const optA = screen.getByTestId('opt-a');
      const optB = screen.getByTestId('opt-b');
      expect(optA).toHaveAttribute('aria-selected', 'true');
      expect(optA).toHaveAttribute('title', 'Alpha Tab');
      expect(optB).toHaveAttribute('aria-selected', 'false');

      await user.click(optB);
      expect(onChange).toHaveBeenCalledWith('b');
    });
  });

  describe('FourNotificationHost (@fourjs/ui MessageBoard)', () => {
    it('renders notifications emitted via notify() with tone metadata', () => {
      render(<FourNotificationHost placement="bottom" />);

      act(() => {
        notify('Exported document.pdf', 'success', 0);
      });

      const host = screen.getByTestId('four-notification-host');
      expect(host).toHaveTextContent('Exported document.pdf');
      const msgEl = host.querySelector('[data-four="message"]');
      expect(msgEl).toHaveAttribute('data-tone', 'success');
    });
  });

  describe('EditorInspector', () => {
    it('renders null when closed and switches between Properties, Document, and History tabs', async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();
      const onOpenCodeEditor = vi.fn();

      const { rerender } = render(
        <EditorInspector
          isOpen={false}
          onClose={onClose}
          onOpenCodeEditor={onOpenCodeEditor}
        />
      );
      expect(screen.queryByTestId('editor-inspector')).not.toBeInTheDocument();

      const ann = createSampleAnnotation({ id: 'ann-edit', opacity: 0.6 });
      useAnnotationStore.setState({ annotations: [ann], selectedId: 'ann-edit' });

      rerender(
        <EditorInspector
          isOpen={true}
          onClose={onClose}
          onOpenCodeEditor={onOpenCodeEditor}
        />
      );

      // Properties tab active by default
      expect(screen.getByTestId('inspector-properties-pane')).toBeInTheDocument();
      expect(screen.getByTestId('inspector-opacity-value')).toHaveTextContent('60%');

      // Change opacity via @fourjs/ui Slider input
      const sliderHost = screen.getByTestId('inspector-opacity-slider');
      const rangeInput = sliderHost.querySelector('input[type="range"]') as HTMLInputElement;
      expect(rangeInput).toBeTruthy();
      fireEvent.input(rangeInput, { target: { value: '0.8' } });
      expect(useAnnotationStore.getState().annotations[0]?.opacity).toBeCloseTo(0.8, 2);

      // Change color swatch
      await user.click(screen.getByRole('button', { name: 'Set color Green' }));
      expect(useAnnotationStore.getState().annotations[0]?.color).toBe('#4CAF50');

      // Switch to Document tab
      await user.click(screen.getByTestId('inspector-tab-document'));
      expect(screen.getByTestId('inspector-document-pane')).toBeInTheDocument();
      expect(screen.getByText('FourJS Architecture')).toBeInTheDocument();
      expect(screen.getByTestId('inspector-page-dimensions')).toHaveTextContent(
        '8.50 × 11.00 in'
      );

      // Switch units to mm via @fourjs/ui OptionGroup
      await user.click(screen.getByTestId('unit-mm'));
      expect(screen.getByTestId('inspector-page-dimensions')).toHaveTextContent(
        '215.9 × 279.4 mm'
      );

      // Open JSON code inspector button
      await user.click(screen.getByTestId('open-annotations-json-btn'));
      expect(onOpenCodeEditor).toHaveBeenCalledWith('annotations-json');

      // Switch to History tab (SceneEditorSession revisions)
      await user.click(screen.getByTestId('inspector-tab-history'));
      expect(screen.getByTestId('inspector-history-pane')).toBeInTheDocument();

      // Add a new annotation to generate a revision
      act(() => {
        useAnnotationStore.getState().addAnnotation({
          type: 'note',
          pageIndex: 0,
          rects: [{ x: 0, y: 0, width: 20, height: 20 }],
          color: '#FFEB3B',
          opacity: 1,
          content: 'Follow-up note',
        });
      });

      expect(useAnnotationStore.getState().annotations).toHaveLength(2);
      const undoBtn = screen.getByTestId('inspector-undo-btn');
      expect(undoBtn).not.toBeDisabled();

      await user.click(undoBtn);
      expect(useAnnotationStore.getState().annotations).toHaveLength(1);

      const redoBtn = screen.getByTestId('inspector-redo-btn');
      expect(redoBtn).not.toBeDisabled();
      await user.click(redoBtn);
      expect(useAnnotationStore.getState().annotations).toHaveLength(2);
    });
  });

  describe('FourCommandPalette', () => {
    it('filters commands via CommandPaletteModel and executes with keyboard Enter', async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();
      const runOcr = vi.fn();
      const commands = createPaperFlowCommands({ runOcr });

      render(
        <FourCommandPalette
          isOpen={true}
          onClose={onClose}
          commands={commands}
        />
      );

      const input = screen.getByTestId('command-palette-input');
      await user.type(input, 'Run OCR');
      expect(screen.getByTestId('command-item-paperflow.ocr.run')).toBeInTheDocument();

      await user.keyboard('{Enter}');
      expect(runOcr).toHaveBeenCalledTimes(1);
      expect(onClose).toHaveBeenCalledTimes(1);

      commands.dispose();
    });
  });

  describe('FourCodeEditorModal (@fourjs/ui/editor createEditor)', () => {
    it('mounts CodeEditor surface, switches modes, and applies validated JSON edits', async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();
      const onModeChange = vi.fn();

      const ann = createSampleAnnotation({ id: 'ann-json', content: 'Original text' });
      useAnnotationStore.setState({ annotations: [ann] });

      const { rerender } = render(
        <FourCodeEditorModal
          isOpen={true}
          mode="annotations-json"
          onModeChange={onModeChange}
          onClose={onClose}
        />
      );

      const surface = screen.getByTestId('four-code-editor-surface');
      expect(surface.querySelector('[data-four-editor="root"]')).toBeTruthy();

      // Apply unchanged valid JSON succeeds cleanly
      await user.click(screen.getByTestId('code-editor-apply-btn'));
      expect(screen.queryByTestId('code-editor-error')).not.toBeInTheDocument();
      expect(useAnnotationStore.getState().annotations).toHaveLength(1);

      // Switch to OCR Text mode
      await user.click(screen.getByTestId('code-mode-ocr'));
      expect(onModeChange).toHaveBeenCalledWith('ocr-text');

      rerender(
        <FourCodeEditorModal
          isOpen={true}
          mode="ocr-text"
          onModeChange={onModeChange}
          onClose={onClose}
        />
      );
      expect(screen.queryByTestId('code-editor-apply-btn')).not.toBeInTheDocument();

      // Close button works
      await user.click(screen.getByTestId('code-editor-close-btn'));
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  describe('Sidebar (refactored with FourOptionGroup & live annotations)', () => {
    it('switches tabs via FourOptionGroup and shows live annotations or empty state', async () => {
      const user = userEvent.setup();
      render(<Sidebar />);

      expect(screen.getByTestId('sidebar')).toBeInTheDocument();
      const thumbTab = screen.getByTestId('toggle-thumbnails-btn');
      expect(thumbTab).toHaveAttribute('title', 'Page Thumbnails');

      // Switch to annotations tab when empty
      await user.click(screen.getByTestId('sidebar-tab-annotations'));
      expect(screen.getByText('No annotations yet')).toBeInTheDocument();

      // Add an annotation and verify it appears and selects on click
      act(() => {
        useAnnotationStore.setState({
          annotations: [
            createSampleAnnotation({
              id: 'ann-side-1',
              pageIndex: 2,
              content: 'Section 3 summary',
            }),
          ],
        });
      });

      const itemBtn = screen.getByTestId('sidebar-annotation-ann-side-1');
      expect(itemBtn).toHaveTextContent('Section 3 summary');
      await user.click(itemBtn);
      expect(useAnnotationStore.getState().selectedId).toBe('ann-side-1');
      expect(useDocumentStore.getState().currentPage).toBe(3);
    });
  });
});
