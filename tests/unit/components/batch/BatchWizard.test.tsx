import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { PDFDocument } from 'pdf-lib';
import { BatchWizard } from '@components/batch/BatchWizard';
import { useNativeBatchStore } from '@/stores/nativeBatchStore';
import { processBatchCompress } from '@/lib/batch/operations/batchCompress';

/**
 * A compress job that the user submits without touching the settings must carry the defaults that the
 * settings step shows, and processBatchCompress must accept it.
 */
describe('BatchWizard compress defaults', () => {
  beforeEach(() => {
    useNativeBatchStore.setState({ jobs: [], templates: [] });
    (window as unknown as { electron: unknown }).electron = {
      showOpenDialog: vi.fn(async () => ({ canceled: false, filePaths: ['/in/a.pdf'] })),
      getFileStats: vi.fn(async () => ({ size: 100 })),
    };
  });
  afterEach(() => {
    delete (window as unknown as { electron?: unknown }).electron;
  });

  it('submits the shown defaults and the job runs', async () => {
    const onComplete = vi.fn();
    render(<BatchWizard initialType="compress" onComplete={onComplete} />);
    fireEvent.click(screen.getByText('Add Files'));
    await waitFor(() => expect(screen.getByText('a.pdf')).toBeTruthy());
    for (let i = 0; i < 4; i++) fireEvent.click(screen.getByText('Next'));
    fireEvent.click(screen.getByText('Start Processing'));
    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));

    const job = useNativeBatchStore.getState().jobs[0]!;
    expect(job.options.compress?.removeMetadata).toBe(true);

    const doc = await PDFDocument.create();
    doc.addPage();
    const bytes = await doc.save();
    const input = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const writes: string[] = [];
    const results = await processBatchCompress(
      job,
      async () => input,
      async (p) => {
        writes.push(p);
      },
      (p, s) => p.replace(/\.pdf$/, `${s}.pdf`)
    );
    expect(results.length).toBe(1);
    expect(writes.length).toBe(1);
  });
});
