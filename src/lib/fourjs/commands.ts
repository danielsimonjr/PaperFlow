import { disposeAll, type Disposable } from '@fourjs/core';
import {
  ActionRegistry,
  CommandPaletteModel,
  CommandRegistry,
  ContextKeyService,
  KeyCode,
  KeyMod,
  KeybindingService,
  type CommandPaletteItem,
  type IActionDescriptor,
} from '@fourjs/ui/editor';
import { paperflowEvents } from './events';

/**
 * Callback handlers invoked by PaperFlow's fourJS command palette actions.
 */
export interface PaperFlowCommandHandlers {
  openPdf?: () => void | Promise<void>;
  savePdf?: () => void | Promise<void>;
  downloadPdf?: () => void | Promise<void>;
  runOcr?: () => void;
  searchDocument?: () => void;
  toggleSidebar?: () => void;
  toggleInspector?: () => void;
  toggleDarkMode?: () => void;
  inspectAnnotationsJson?: () => void;
  inspectOcrText?: () => void;
  inspectPageText?: () => void;
  exportImage?: () => void;
  compressPdf?: () => void;
  printDocument?: () => void;
  addSignature?: () => void;
  zoomIn?: () => void;
  zoomOut?: () => void;
  fitWidth?: () => void;
  fitPage?: () => void;
  undo?: () => void;
  redo?: () => void;
  setTool?: (tool: string) => void;
}

/**
 * PaperFlow command registry and fuzzy palette model backed by `@fourjs/ui/editor`'s
 * `CommandRegistry`, `ActionRegistry`, `KeybindingService`, and `CommandPaletteModel`.
 */
export class PaperFlowCommandRegistry implements Disposable {
  /** Underlying `@fourjs/ui/editor` command bus. */
  readonly commands: CommandRegistry;
  /** Underlying `@fourjs/ui/editor` keybinding service. */
  readonly keybindings: KeybindingService;
  /** Underlying `@fourjs/ui/editor` context-key store. */
  readonly contextKeys: ContextKeyService;
  /** Underlying `@fourjs/ui/editor` action registry. */
  readonly actions: ActionRegistry;
  /** Underlying `@fourjs/ui/editor` fuzzy command palette model. */
  readonly palette: CommandPaletteModel;

  private disposed = false;

  constructor(handlers: PaperFlowCommandHandlers = {}, isMac = false) {
    this.commands = new CommandRegistry();
    this.keybindings = new KeybindingService();
    this.contextKeys = new ContextKeyService();
    this.actions = new ActionRegistry(
      this.commands,
      this.keybindings,
      this.contextKeys
    );
    this.palette = new CommandPaletteModel(this.actions, this.keybindings, isMac);

    this.registerDefaultActions(handlers);
  }

  /**
   * Registers a custom action descriptor in the command registry.
   */
  registerAction(descriptor: IActionDescriptor): Disposable {
    const sub = this.actions.addAction(descriptor);
    return {
      dispose: () => sub.dispose(),
    };
  }

  /**
   * Filters supported PaperFlow commands using `@fourjs/ui/editor`'s fuzzy matcher.
   */
  filter(query: string): CommandPaletteItem[] {
    return this.palette.filter(query);
  }

  /**
   * Executes a command by ID and emits a `command:executed` lifecycle event.
   */
  execute(commandId: string): void | Promise<void> {
    const action = this.actions.getAction(commandId);
    const result = this.palette.execute(commandId);
    if (!paperflowEvents.isDisposed) {
      paperflowEvents.emit('command:executed', {
        commandId,
        label: action?.label,
      });
    }
    return result;
  }

  /**
   * Disposes all registered actions, keybindings, and commands.
   */
  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    disposeAll([this.commands, this.keybindings, this.actions]);
  }

  private registerDefaultActions(handlers: PaperFlowCommandHandlers): void {
    const descriptors: IActionDescriptor[] = [
      {
        id: 'paperflow.file.open',
        label: 'Open PDF',
        alias: 'Open PDF File Document',
        category: 'File',
        keybindings: [KeyMod.CtrlCmd | KeyCode.KeyO],
        run: () => handlers.openPdf?.(),
      },
      {
        id: 'paperflow.file.save',
        label: 'Save PDF',
        alias: 'Save PDF Document',
        category: 'File',
        keybindings: [KeyMod.CtrlCmd | KeyCode.KeyS],
        run: () => handlers.savePdf?.(),
      },
      {
        id: 'paperflow.file.download',
        label: 'Download PDF',
        alias: 'Download Export PDF Copy',
        category: 'File',
        run: () => handlers.downloadPdf?.(),
      },
      {
        id: 'paperflow.ocr.run',
        label: 'Run OCR',
        alias: 'Recognize Text OCR Scan',
        category: 'Document',
        run: () => handlers.runOcr?.(),
      },
      {
        id: 'paperflow.document.search',
        label: 'Search Document',
        alias: 'Find Text Search PDF',
        category: 'Document',
        keybindings: [KeyMod.CtrlCmd | KeyCode.KeyF],
        run: () => handlers.searchDocument?.(),
      },
      {
        id: 'paperflow.view.toggleSidebar',
        label: 'Toggle Sidebar',
        alias: 'Show Hide Thumbnails Sidebar',
        category: 'View',
        keybindings: [KeyMod.CtrlCmd | KeyCode.KeyB],
        run: () => handlers.toggleSidebar?.(),
      },
      {
        id: 'paperflow.view.toggleInspector',
        label: 'Toggle Inspector',
        alias: 'Show Hide Inspector Properties History',
        category: 'View',
        keybindings: [KeyMod.CtrlCmd | KeyCode.KeyI],
        run: () => handlers.toggleInspector?.(),
      },
      {
        id: 'paperflow.view.toggleDarkMode',
        label: 'Toggle Dark Mode',
        alias: 'Switch Theme Light Dark Mode',
        category: 'View',
        run: () => handlers.toggleDarkMode?.(),
      },
      {
        id: 'paperflow.inspect.annotationsJson',
        label: 'Inspect Annotations JSON',
        alias: 'Open Code Editor Annotations JSON Source',
        category: 'Inspect',
        run: () => handlers.inspectAnnotationsJson?.(),
      },
      {
        id: 'paperflow.inspect.ocrText',
        label: 'Inspect OCR Text',
        alias: 'Open Code Editor OCR Extracted Text',
        category: 'Inspect',
        run: () => handlers.inspectOcrText?.(),
      },
      {
        id: 'paperflow.inspect.pageText',
        label: 'Inspect Page Text',
        alias: 'Open Code Editor Current Page Text',
        category: 'Inspect',
        run: () => handlers.inspectPageText?.(),
      },
      {
        id: 'paperflow.export.image',
        label: 'Export Image',
        alias: 'Export PDF Pages as PNG JPEG Image',
        category: 'Export',
        run: () => handlers.exportImage?.(),
      },
      {
        id: 'paperflow.export.compress',
        label: 'Compress PDF',
        alias: 'Optimize Reduce PDF Size',
        category: 'Export',
        run: () => handlers.compressPdf?.(),
      },
      {
        id: 'paperflow.file.print',
        label: 'Print',
        alias: 'Print PDF Document',
        category: 'File',
        keybindings: [KeyMod.CtrlCmd | KeyCode.KeyP],
        run: () => handlers.printDocument?.(),
      },
      {
        id: 'paperflow.signature.add',
        label: 'Add Signature',
        alias: 'Sign Document Signature',
        category: 'Tools',
        run: () => handlers.addSignature?.(),
      },
      {
        id: 'paperflow.view.zoomIn',
        label: 'Zoom In',
        alias: 'Increase Zoom Magnify',
        category: 'View',
        keybindings: [KeyMod.CtrlCmd | KeyCode.Equal],
        run: () => handlers.zoomIn?.(),
      },
      {
        id: 'paperflow.view.zoomOut',
        label: 'Zoom Out',
        alias: 'Decrease Zoom Shrink',
        category: 'View',
        keybindings: [KeyMod.CtrlCmd | KeyCode.Minus],
        run: () => handlers.zoomOut?.(),
      },
      {
        id: 'paperflow.view.fitWidth',
        label: 'Fit Width',
        alias: 'Zoom Fit Page Width',
        category: 'View',
        run: () => handlers.fitWidth?.(),
      },
      {
        id: 'paperflow.view.fitPage',
        label: 'Fit Page',
        alias: 'Zoom Fit Whole Page',
        category: 'View',
        run: () => handlers.fitPage?.(),
      },
      {
        id: 'paperflow.edit.undo',
        label: 'Undo',
        alias: 'Undo Last Revision Change',
        category: 'Edit',
        keybindings: [KeyMod.CtrlCmd | KeyCode.KeyZ],
        run: () => handlers.undo?.(),
      },
      {
        id: 'paperflow.edit.redo',
        label: 'Redo',
        alias: 'Redo Revision Change',
        category: 'Edit',
        keybindings: [KeyMod.CtrlCmd | KeyMod.Shift | KeyCode.KeyZ],
        run: () => handlers.redo?.(),
      },
      {
        id: 'paperflow.tool.select',
        label: 'Tool: Select',
        alias: 'Switch Tool Select Pointer',
        category: 'Tools',
        run: () => handlers.setTool?.('select'),
      },
      {
        id: 'paperflow.tool.hand',
        label: 'Tool: Hand',
        alias: 'Switch Tool Hand Pan',
        category: 'Tools',
        run: () => handlers.setTool?.('hand'),
      },
      {
        id: 'paperflow.tool.text',
        label: 'Tool: Add Text',
        alias: 'Switch Tool Add Text Box',
        category: 'Tools',
        run: () => handlers.setTool?.('text'),
      },
      {
        id: 'paperflow.tool.highlight',
        label: 'Tool: Highlight',
        alias: 'Switch Tool Highlight Text',
        category: 'Tools',
        run: () => handlers.setTool?.('highlight'),
      },
      {
        id: 'paperflow.tool.underline',
        label: 'Tool: Underline',
        alias: 'Switch Tool Underline Text',
        category: 'Tools',
        run: () => handlers.setTool?.('underline'),
      },
      {
        id: 'paperflow.tool.strikethrough',
        label: 'Tool: Strikethrough',
        alias: 'Switch Tool Strikethrough Text',
        category: 'Tools',
        run: () => handlers.setTool?.('strikethrough'),
      },
      {
        id: 'paperflow.tool.note',
        label: 'Tool: Sticky Note',
        alias: 'Switch Tool Sticky Note Comment',
        category: 'Tools',
        run: () => handlers.setTool?.('note'),
      },
      {
        id: 'paperflow.tool.draw',
        label: 'Tool: Draw',
        alias: 'Switch Tool Freehand Pencil Draw',
        category: 'Tools',
        run: () => handlers.setTool?.('draw'),
      },
      {
        id: 'paperflow.tool.shape',
        label: 'Tool: Shapes',
        alias: 'Switch Tool Rectangle Ellipse Shape',
        category: 'Tools',
        run: () => handlers.setTool?.('shape'),
      },
    ];

    for (const descriptor of descriptors) {
      this.actions.addAction(descriptor);
    }
  }
}

/**
 * Creates a `PaperFlowCommandRegistry` wired to the provided editor callbacks.
 */
export function createPaperFlowCommands(
  handlers: PaperFlowCommandHandlers = {},
  isMac = false
): PaperFlowCommandRegistry {
  return new PaperFlowCommandRegistry(handlers, isMac);
}
