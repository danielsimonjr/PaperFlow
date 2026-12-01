import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { UpdateProgress } from '@/components/update/UpdateProgress';
import { useUpdateStore } from '@/stores/updateStore';

describe('UpdateProgress', () => {
  beforeEach(() => {
    useUpdateStore.setState({ isProgressDialogVisible: true });
  });

  it('does not call a failed download ready', () => {
    useUpdateStore.setState({
      state: { status: 'error', availableVersion: '2.0.0', error: 'disk full' },
    });
    render(<UpdateProgress />);

    expect(screen.getByText('Update Failed')).toBeInTheDocument();
    expect(screen.queryByText('Update Ready')).not.toBeInTheDocument();
    expect(screen.queryByText(/is ready to install/)).not.toBeInTheDocument();
  });

  it('calls a finished download ready', () => {
    useUpdateStore.setState({ state: { status: 'downloaded', availableVersion: '2.0.0' } });
    render(<UpdateProgress />);

    expect(screen.getByText('Update Ready')).toBeInTheDocument();
    expect(screen.getByText(/is ready to install/)).toBeInTheDocument();
  });
});
