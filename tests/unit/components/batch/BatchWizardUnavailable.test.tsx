import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BatchWizard } from '@components/batch/BatchWizard';
import { useNativeBatchStore } from '@/stores/nativeBatchStore';

/**
 * Export PDF, Export Images, Header/Footer, Bates Numbering and Flatten have no batch processor and no
 * settings, and the worker rejects them as unknown operations. The wizard must not offer them.
 */
const UNAVAILABLE = ['Export PDF', 'Export Images', 'Header/Footer', 'Bates Numbering', 'Flatten'];
const AVAILABLE = ['Compress', 'Merge', 'Split', 'Watermark', 'OCR'];

async function toOperationStep(initialType?: Parameters<typeof BatchWizard>[0]['initialType']) {
  const onComplete = vi.fn();
  render(<BatchWizard initialType={initialType} onComplete={onComplete} />);
  fireEvent.click(screen.getByText('Add Files'));
  await waitFor(() => expect(screen.getByText('a.pdf')).toBeTruthy());
  fireEvent.click(screen.getByText('Next'));
  return onComplete;
}

describe('BatchWizard operations that cannot run', () => {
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

  it('disables each unavailable operation and says so', async () => {
    await toOperationStep();
    for (const label of UNAVAILABLE) {
      const button = screen.getByText(label).closest('button')!;
      expect(button.disabled, label).toBe(true);
      expect(button.textContent, label).toMatch(/Not available yet/);
    }
  });

  it('keeps the working operations enabled', async () => {
    await toOperationStep();
    for (const label of AVAILABLE) {
      expect(screen.getByText(label).closest('button')!.disabled, label).toBe(false);
    }
  });

  it('falls back to compress when the initial type is unavailable', async () => {
    const onComplete = await toOperationStep('flatten');
    for (let i = 0; i < 3; i++) fireEvent.click(screen.getByText('Next'));
    fireEvent.click(screen.getByText('Start Processing'));
    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
    expect(useNativeBatchStore.getState().jobs[0]?.type).toBe('compress');
  });
});
