import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BatchScanWorkflow } from '@/components/scanner/BatchScanWorkflow';
import { useScannerStore } from '@/stores/scannerStore';

type State = ReturnType<typeof useScannerStore.getState>;
type Device = NonNullable<State['selectedDevice']>;
type Scan = State['scanHistory'][number];

describe('BatchScanWorkflow start', () => {
  beforeEach(() => {
    useScannerStore.setState({
      selectedDevice: { id: 'd1', name: 'Scanner', capabilities: {} } as unknown as Device,
      scanHistory: [{ id: 'old-scan' } as unknown as Scan],
    });
  });

  it('starts a batch without the scans of an earlier batch', () => {
    render(<BatchScanWorkflow />);

    fireEvent.click(screen.getByRole('button', { name: 'Start Batch' }));

    // Done Scanning builds the review list from scanHistory.
    expect(useScannerStore.getState().scanHistory).toEqual([]);
  });
});
