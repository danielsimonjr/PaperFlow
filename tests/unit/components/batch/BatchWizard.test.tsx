import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { PDFDocument } from 'pdf-lib';
import { BatchWizard } from '@components/batch/BatchWizard';
import { useNativeBatchStore } from '@/stores/nativeBatchStore';
import { processBatchCompress } from '@/lib/batch/operations/batchCompress';
import { processBatchMerge } from '@/lib/batch/operations/batchMerge';
import { processBatchSplit } from '@/lib/batch/operations/batchSplit';
import { processBatchWatermark } from '@/lib/batch/operations/batchWatermark';
import { processBatchOCR } from '@/lib/batch/operations/batchOCR';
import type { BatchJob, BatchJobOptions, BatchOperationType } from '@/types/batch';

/**
 * A job that the user submits without touching the settings step must carry the options that the step
 * shows, and the batch processor of that type must accept it.
 */
async function makePdf(): Promise<ArrayBuffer> {
  const doc = await PDFDocument.create();
  doc.addPage();
  doc.addPage();
  const bytes = await doc.save();
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

async function submitUntouched(type: BatchOperationType): Promise<BatchJob> {
  const onComplete = vi.fn();
  render(<BatchWizard initialType={type} onComplete={onComplete} />);
  fireEvent.click(screen.getByText('Add Files'));
  await waitFor(() => expect(screen.getByText('a.pdf')).toBeTruthy());
  for (let i = 0; i < 4; i++) fireEvent.click(screen.getByText('Next'));
  fireEvent.click(screen.getByText('Start Processing'));
  await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
  return useNativeBatchStore.getState().jobs[0]!;
}

const nameOf = (p: string, s: string) => p.replace(/\.pdf$/, `${s}.pdf`);

type Runner = (job: BatchJob, input: ArrayBuffer) => Promise<unknown>;
const read = (input: ArrayBuffer) => async () => input;
const write = async () => {};

const RUNNERS: Partial<Record<BatchOperationType, { key: keyof BatchJobOptions; run: Runner }>> = {
  compress: {
    key: 'compress',
    run: (job, input) => processBatchCompress(job, read(input), write, nameOf),
  },
  merge: {
    key: 'merge',
    run: (job, input) => processBatchMerge(job, read(input), write, '/out'),
  },
  split: {
    key: 'split',
    run: (job, input) => processBatchSplit(job, read(input), write, nameOf, '/out'),
  },
  watermark: {
    key: 'watermark',
    run: (job, input) => processBatchWatermark(job, read(input), write, nameOf),
  },
  ocr: {
    key: 'ocr',
    run: (job, input) => processBatchOCR(job, read(input), write, nameOf),
  },
};

describe('BatchWizard submitted untouched', () => {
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

  for (const [type, { key, run }] of Object.entries(RUNNERS) as [
    BatchOperationType,
    { key: keyof BatchJobOptions; run: Runner },
  ][]) {
    it(`${type}: carries its options and the processor runs`, async () => {
      const job = await submitUntouched(type);
      expect(job.options[key]).toBeDefined();
      await expect(run(job, await makePdf())).resolves.toBeDefined();
    });
  }
});
