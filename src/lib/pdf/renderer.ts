import * as pdfjsLib from 'pdfjs-dist';
import type { Disposable } from '@fourjs/core';
import { paperflowEvents } from '@lib/fourjs/events';
import { getPdfJsAssetConfig } from '@lib/offline/offlineAssets';
import type { PDFDocumentInfo, PDFPageInfo, PDFOutlineItem } from '@/types/pdf';

// Configure local worker - must be set before loading any documents
pdfjsLib.GlobalWorkerOptions.workerSrc = getPdfJsAssetConfig().workerSrc;

/**
 * The size of a rendered page, in CSS pixels.
 */
export interface RenderResult {
  width: number;
  height: number;
}

/**
 * Loads a PDF with PDF.js, then renders its pages, reads their text and outline, and releases it.
 * Implements `@fourjs/core`'s `Disposable` interface and emits document lifecycle events.
 */
export class PDFRenderer implements Disposable {
  private document: pdfjsLib.PDFDocumentProxy | null = null;
  private renderTasks: Map<number, pdfjsLib.RenderTask> = new Map();

  async loadDocument(
    source: ArrayBuffer | string,
    password?: string
  ): Promise<PDFDocumentInfo> {
    // Destroy existing document if any
    if (this.document) {
      this.destroy();
    }

    // Security-driven & offline-first defaults:
    //   cMapUrl / standardFontDataUrl — serve local CMaps and standard fonts
    //                                   without any runtime CDN fetches.
    //   isEvalSupported: false        — blocks PDF.js eval-based exploit paths
    //                                   (mitigates CVE-2024-4367 class issues).
    //   disableAutoFetch: true        — no speculative network fetches that could
    //                                   leak document fragments before user intent.
    const { cMapUrl, cMapPacked, standardFontDataUrl } = getPdfJsAssetConfig();
    const loadingTask = pdfjsLib.getDocument({
      // PDF.js transfers this buffer to its worker. Keep the editor's bytes for export.
      data: source instanceof ArrayBuffer ? source.slice(0) : undefined,
      url: typeof source === 'string' ? source : undefined,
      password,
      cMapUrl,
      cMapPacked,
      standardFontDataUrl,
      isEvalSupported: false,
      disableAutoFetch: true,
    });

    this.document = await loadingTask.promise;

    const metadata = await this.document.getMetadata();
    const info = metadata.info as Record<string, unknown>;

    const documentInfo: PDFDocumentInfo = {
      numPages: this.document.numPages,
      title: info?.Title as string | undefined,
      author: info?.Author as string | undefined,
      subject: info?.Subject as string | undefined,
      keywords: info?.Keywords as string | undefined,
      creator: info?.Creator as string | undefined,
      producer: info?.Producer as string | undefined,
    };

    if (!paperflowEvents.isDisposed) {
      paperflowEvents.emit('document:loaded', {
        numPages: documentInfo.numPages,
        title: documentInfo.title,
      });
    }

    return documentInfo;
  }

  async renderPage(
    pageNumber: number,
    canvas: HTMLCanvasElement,
    scale: number = 1.0
  ): Promise<RenderResult> {
    if (!this.document) {
      throw new Error('No document loaded');
    }

    // Cancel any existing render task for this page
    const existingTask = this.renderTasks.get(pageNumber);
    if (existingTask) {
      existingTask.cancel();
      this.renderTasks.delete(pageNumber);
    }

    const page = await this.document.getPage(pageNumber);

    // Support high-DPI displays
    const devicePixelRatio = window.devicePixelRatio || 1;
    const viewport = page.getViewport({ scale: scale * devicePixelRatio });

    // Set canvas dimensions for high-DPI
    canvas.width = viewport.width;
    canvas.height = viewport.height;

    // Scale down with CSS for crisp rendering
    canvas.style.width = `${viewport.width / devicePixelRatio}px`;
    canvas.style.height = `${viewport.height / devicePixelRatio}px`;

    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Failed to get canvas context');
    }

    const renderTask = page.render({
      canvasContext: context,
      viewport: viewport,
    });

    this.renderTasks.set(pageNumber, renderTask);

    try {
      await renderTask.promise;
    } finally {
      this.renderTasks.delete(pageNumber);
    }

    return {
      width: viewport.width / devicePixelRatio,
      height: viewport.height / devicePixelRatio,
    };
  }

  cancelRender(pageNumber: number): void {
    const task = this.renderTasks.get(pageNumber);
    if (task) {
      task.cancel();
      this.renderTasks.delete(pageNumber);
    }
  }

  async getPageInfo(pageNumber: number): Promise<PDFPageInfo> {
    if (!this.document) {
      throw new Error('No document loaded');
    }

    const page = await this.document.getPage(pageNumber);
    const viewport = page.getViewport({ scale: 1.0 });

    return {
      pageNumber,
      width: viewport.width,
      height: viewport.height,
      rotation: page.rotate,
    };
  }

  async getTextContent(pageNumber: number) {
    if (!this.document) {
      throw new Error('No document loaded');
    }

    const page = await this.document.getPage(pageNumber);
    return await page.getTextContent();
  }

  async getTextContentAsString(pageNumber: number): Promise<string> {
    const textContent = await this.getTextContent(pageNumber);
    return textContent.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ');
  }

  async getPage(pageNumber: number): Promise<pdfjsLib.PDFPageProxy> {
    if (!this.document) {
      throw new Error('No document loaded');
    }
    return await this.document.getPage(pageNumber);
  }

  async getOutline(): Promise<PDFOutlineItem[]> {
    if (!this.document) {
      throw new Error('No document loaded');
    }

    const outline = await this.document.getOutline();
    if (!outline) {
      return [];
    }

    interface OutlineItem {
      title: string;
      dest: string | unknown[] | null;
      items?: OutlineItem[];
    }

    const processOutlineItems = async (
      items: OutlineItem[]
    ): Promise<PDFOutlineItem[]> => {
      const result: PDFOutlineItem[] = [];

      for (const item of items) {
        let pageNumber = 1;

        if (item.dest) {
          try {
            const dest = typeof item.dest === 'string'
              ? await this.document!.getDestination(item.dest)
              : item.dest;

            if (dest && dest[0]) {
              const pageIndex = await this.document!.getPageIndex(dest[0]);
              pageNumber = pageIndex + 1;
            }
          } catch {
            // Ignore errors getting page number
          }
        }

        const outlineItem: PDFOutlineItem = {
          title: item.title,
          pageNumber,
        };

        if (item.items && item.items.length > 0) {
          outlineItem.children = await processOutlineItems(item.items);
        }

        result.push(outlineItem);
      }

      return result;
    };

    return processOutlineItems(outline);
  }

  getPageCount(): number {
    return this.document?.numPages ?? 0;
  }

  destroy(): void {
    if (this.document) {
      this.document.destroy();
      this.document = null;
      if (!paperflowEvents.isDisposed) {
        paperflowEvents.emit('document:closed', {});
      }
    }
  }

  /**
   * Disposes this renderer and releases its active PDF.js document (`@fourjs/core` `Disposable`).
   */
  dispose(): void {
    this.destroy();
  }
}
