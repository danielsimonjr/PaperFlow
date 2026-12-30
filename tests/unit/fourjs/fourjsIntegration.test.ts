import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { disposeAll, isFourError, type Disposable } from '@fourjs/core';
import {
  PDF_POINT_TO_METERS,
  PaperFlowEventBus,
  convertPdfPoints,
  createPaperFlowCommands,
  createPaperFlowEditorSession,
  createPdfUnitSystem,
  formatPdfLength,
  formatPdfPageDimensions,
  notify,
  paperflowEvents,
} from '@lib/fourjs';
import type { Annotation } from '@/types';

function makeAnnotation(overrides: Partial<Annotation> = {}): Annotation {
  const now = new Date('2026-01-01T00:00:00.000Z');
  return {
    id: overrides.id ?? 'ann-1',
    type: overrides.type ?? 'highlight',
    pageIndex: overrides.pageIndex ?? 0,
    rects: overrides.rects ?? [{ x: 10, y: 20, width: 100, height: 14 }],
    color: overrides.color ?? '#FFEB3B',
    opacity: overrides.opacity ?? 0.5,
    content: overrides.content ?? 'Sample highlighted text',
    createdAt: overrides.createdAt ?? now,
    updatedAt: overrides.updatedAt ?? now,
  };
}

describe('fourJS core runtime integration', () => {
  describe('PaperFlowEventBus (@fourjs/core EventEmitter, Disposable, FourError)', () => {
    it('emits typed lifecycle events and supports Disposable subscriptions', () => {
      const bus = new PaperFlowEventBus();
      const loadedEvents: Array<{ numPages: number; title?: string }> = [];
      const savedEvents: Array<{ fileName: string; mode: string }> = [];

      const sub1 = bus.subscribe('document:loaded', (ev) => loadedEvents.push(ev));
      const sub2 = bus.subscribe('document:saved', (ev) => savedEvents.push(ev));

      bus.emit('document:loaded', { numPages: 12, title: 'Quarterly Report' });
      bus.emit('document:saved', {
        fileName: 'report.pdf',
        byteLength: 4096,
        mode: 'save',
      });

      expect(loadedEvents).toEqual([{ numPages: 12, title: 'Quarterly Report' }]);
      expect(savedEvents).toEqual([
        { fileName: 'report.pdf', byteLength: 4096, mode: 'save' },
      ]);

      disposeAll([sub1, sub2]);

      bus.emit('document:loaded', { numPages: 99 });
      expect(loadedEvents).toHaveLength(1);

      bus.dispose();
    });

    it('disposes tracked children in reverse order and guards post-dispose calls with FourError', () => {
      const bus = new PaperFlowEventBus();
      const order: string[] = [];

      const first: Disposable = { dispose: () => order.push('first') };
      const second: Disposable = { dispose: () => order.push('second') };
      bus.track(first);
      bus.track(second);

      bus.dispose();
      expect(bus.isDisposed).toBe(true);
      expect(order).toEqual(['second', 'first']);

      let caught: unknown;
      try {
        bus.emit('document:closed', {});
      } catch (err) {
        caught = err;
      }
      expect(isFourError(caught)).toBe(true);
      if (isFourError(caught)) {
        expect(caught.code).toBe('INVALID_APPLICATION_STATE');
      }
    });

    it('routes notify() through singleton paperflowEvents', () => {
      const received: Array<{ id: string; message: string; tone: string }> = [];
      const unsub = paperflowEvents.on('notification', (payload) => {
        received.push(payload);
      });

      const id = notify('Saved quarterly.pdf', 'success', 3);
      unsub();

      expect(id).toMatch(/^pf-notice-/);
      expect(received).toHaveLength(1);
      expect(received[0]).toMatchObject({
        id,
        message: 'Saved quarterly.pdf',
        tone: 'success',
        durationSec: 3,
      });
    });
  });

  describe('units.ts (@fourjs/core UnitSystem & formatLength)', () => {
    it('creates frozen PDF unit systems with exact point-to-meter scale', () => {
      const mmSystem = createPdfUnitSystem('mm');
      expect(Object.isFrozen(mmSystem)).toBe(true);
      expect(mmSystem.length).toBe('millimeter');
      expect(mmSystem.scale.lengthToMeters).toBeCloseTo(PDF_POINT_TO_METERS, 12);
    });

    it('converts and formats US Letter (612 x 792 pt) across pt, in, mm, cm', () => {
      expect(convertPdfPoints(72, 'in')).toBeCloseTo(1, 6);
      expect(convertPdfPoints(72, 'mm')).toBeCloseTo(25.4, 4);
      expect(convertPdfPoints(72, 'cm')).toBeCloseTo(2.54, 5);
      expect(convertPdfPoints(612, 'pt')).toBe(612);

      expect(formatPdfLength(612, 'pt')).toBe('612 pt');
      expect(formatPdfLength(612, 'in')).toBe('8.50 in');
      expect(formatPdfLength(612, 'mm')).toBe('215.9 mm');
      expect(formatPdfLength(612, 'cm')).toBe('21.59 cm');

      expect(formatPdfPageDimensions(612, 792, 'pt')).toBe('612 × 792 pt');
      expect(formatPdfPageDimensions(612, 792, 'in')).toBe('8.50 × 11.00 in');
      expect(formatPdfPageDimensions(612, 792, 'mm')).toBe('215.9 × 279.4 mm');
      expect(formatPdfPageDimensions(612, 792, 'cm')).toBe('21.59 × 27.94 cm');
    });
  });

  describe('PaperFlowEditorSession (@fourjs/ui/editor SceneEditorSession)', () => {
    it('tracks named revisions, selection, document settings, undo, redo, and goTo', () => {
      const ann1 = makeAnnotation({ id: 'ann-1', content: 'First' });
      const ann2 = makeAnnotation({ id: 'ann-2', type: 'note', content: 'Second' });

      const session = createPaperFlowEditorSession({
        name: 'Contract.pdf',
        annotations: [ann1],
        settings: {
          zoom: 100,
          viewMode: 'single',
          darkMode: false,
          pageCount: 3,
        },
      });

      const onChange = vi.fn();
      const sub = session.onDidChange(onChange);

      expect(session.name).toBe('Contract.pdf');
      expect(session.items).toHaveLength(1);
      expect(session.history).toHaveLength(1);
      expect(session.historyIndex).toBe(0);
      expect(session.canUndo).toBe(false);
      expect(session.canRedo).toBe(false);

      // Add second annotation
      session.addAnnotation(ann2, 'Add sticky note');
      expect(session.items).toHaveLength(2);
      expect(session.selected?.id).toBe('ann-2');
      expect(session.historyIndex).toBe(1);
      expect(session.canUndo).toBe(true);

      // Configure settings
      session.configure(
        { zoom: 150, viewMode: 'continuous', darkMode: true, pageCount: 3 },
        'Zoom 150%'
      );
      expect(session.settings.zoom).toBe(150);
      expect(session.settings.darkMode).toBe(true);
      expect(session.historyIndex).toBe(2);

      // Record named revision replacing items
      session.recordRevision([ann1], 'Trimmed to highlight', 'ann-1');
      expect(session.items).toHaveLength(1);
      expect(session.selected?.id).toBe('ann-1');
      expect(session.historyIndex).toBe(3);

      // Selection change does not add history step
      session.select(null);
      expect(session.selected).toBeNull();
      expect(session.historyIndex).toBe(3);

      // Undo and Redo
      session.undo();
      expect(session.historyIndex).toBe(2);
      expect(session.items).toHaveLength(2);
      expect(session.canRedo).toBe(true);

      session.redo();
      expect(session.historyIndex).toBe(3);
      expect(session.items).toHaveLength(1);

      // Jump directly to initial revision
      session.goTo(0);
      expect(session.historyIndex).toBe(0);
      expect(session.settings.zoom).toBe(100);
      expect(session.items).toHaveLength(1);

      expect(onChange).toHaveBeenCalled();

      sub.dispose();
      session.dispose();
    });
  });

  describe('PaperFlowCommandRegistry (@fourjs/ui/editor CommandPaletteModel)', () => {
    let executed: Array<{ commandId: string; label?: string }>;
    let unsub: () => void;

    beforeEach(() => {
      executed = [];
      unsub = paperflowEvents.on('command:executed', (ev) => executed.push(ev));
    });

    afterEach(() => {
      unsub();
    });

    it('filters PaperFlow commands with fuzzy matching and executes handlers', () => {
      const runOcr = vi.fn();
      const savePdf = vi.fn();
      const setTool = vi.fn();

      const registry = createPaperFlowCommands({
        runOcr,
        savePdf,
        setTool,
      });

      const allCommands = registry.filter('');
      expect(allCommands.length).toBeGreaterThanOrEqual(20);

      const ocrMatches = registry.filter('ocr');
      expect(ocrMatches.length).toBeGreaterThan(0);
      expect(ocrMatches[0]?.id).toBe('paperflow.ocr.run');

      const saveMatches = registry.filter('Save PDF');
      expect(saveMatches[0]?.id).toBe('paperflow.file.save');
      expect(saveMatches[0]?.keybindingLabel).toContain('S');

      registry.execute('paperflow.ocr.run');
      registry.execute('paperflow.file.save');
      registry.execute('paperflow.tool.highlight');

      expect(runOcr).toHaveBeenCalledTimes(1);
      expect(savePdf).toHaveBeenCalledTimes(1);
      expect(setTool).toHaveBeenCalledWith('highlight');
      expect(executed.map((e) => e.commandId)).toEqual([
        'paperflow.ocr.run',
        'paperflow.file.save',
        'paperflow.tool.highlight',
      ]);

      registry.dispose();
    });
  });
});
