import { ZoomIn, ZoomOut, Maximize, Maximize2 } from 'lucide-react';
import { Button } from '@components/ui/Button';
import { useDocumentStore } from '@stores/documentStore';

interface ZoomControlsProps {
  className?: string;
}

/**
 * Zoom controls: zoom out, the zoom level, zoom in, fit to width and fit to page.
 * The zoom level button resets the zoom to 100 percent. The component disables zoom out at 10 percent or less, and zoom
 * in at 400 percent or more. The viewer measures the page and viewport for each fit mode.
 */
export function ZoomControls({ className }: ZoomControlsProps) {
  const zoom = useDocumentStore((state) => state.zoom);
  const zoomIn = useDocumentStore((state) => state.zoomIn);
  const zoomOut = useDocumentStore((state) => state.zoomOut);
  const zoomMode = useDocumentStore((state) => state.zoomMode);
  const resetZoom = useDocumentStore((state) => state.resetZoom);
  const fitToWidth = useDocumentStore((state) => state.fitToWidth);
  const fitToPage = useDocumentStore((state) => state.fitToPage);

  return (
    <div
      className={`flex items-center gap-1 ${className || ''}`}
      data-testid="zoom-controls"
    >
      <Button
        variant="ghost"
        size="sm"
        onClick={zoomOut}
        disabled={zoom <= 10}
        aria-label="Zoom out"
        title="Zoom out (decreases by 25%)"
        data-testid="zoom-out-btn"
      >
        <ZoomOut className="h-4 w-4" />
      </Button>

      <button
        onClick={resetZoom}
        className="min-w-[50px] text-center text-sm text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200"
        title="Reset to 100%"
        aria-label={`Current zoom: ${Math.round(zoom)}%. Click to reset to 100%.`}
        data-testid="zoom-level"
      >
        {Math.round(zoom)}%
      </button>

      <Button
        variant="ghost"
        size="sm"
        onClick={zoomIn}
        disabled={zoom >= 400}
        aria-label="Zoom in"
        title="Zoom in (increases by 25%)"
        data-testid="zoom-in-btn"
      >
        <ZoomIn className="h-4 w-4" />
      </Button>

      <div className="mx-1 h-4 w-px bg-gray-200 dark:bg-gray-700" />

      <Button
        variant="ghost"
        size="sm"
        onClick={fitToWidth}
        aria-pressed={zoomMode === 'width'}
        className="aria-pressed:bg-primary-100 dark:aria-pressed:bg-primary-900"
        aria-label="Fit to width"
        title="Fit to width"
        data-testid="fit-width-btn"
      >
        <Maximize2 className="h-4 w-4" />
      </Button>

      <Button
        variant="ghost"
        size="sm"
        onClick={fitToPage}
        aria-pressed={zoomMode === 'page'}
        className="aria-pressed:bg-primary-100 dark:aria-pressed:bg-primary-900"
        aria-label="Fit to page"
        title="Fit to page"
      >
        <Maximize className="h-4 w-4" />
      </Button>
      <span role="status" className="sr-only" data-testid="zoom-mode">
        {zoomMode === 'width' ? 'Fit to width' : zoomMode === 'page' ? 'Fit to page' : 'Manual zoom'}
      </span>
    </div>
  );
}
