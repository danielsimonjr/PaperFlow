import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BatchScanWorkflow } from '@/components/scanner/BatchScanWorkflow';
import { useScannerStore } from '@/stores/scannerStore';

type Device = NonNullable<ReturnType<typeof useScannerStore.getState>['selectedDevice']>;

describe('BatchScanWorkflow setup', () => {
  beforeEach(() => {
    const { settings } = useScannerStore.getState();
    useScannerStore.setState({
      settings: { ...settings, useADF: false },
      selectedDevice: { id: 'd1', name: 'Feeder', capabilities: { hasADF: true } } as unknown as Device,
    });
  });

  it('turns the document feeder on when the user checks Use document feeder', () => {
    render(<BatchScanWorkflow />);

    fireEvent.click(screen.getByRole('checkbox', { name: /Use document feeder/ }));

    expect(useScannerStore.getState().settings.useADF).toBe(true);
  });
});
