import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { UpdateSettings } from '@/components/update/UpdateSettings';
import { useUpdateStore } from '@/stores/updateStore';

const idleState = { status: 'idle' as const };

async function renderSynced() {
  render(<UpdateSettings />);
  // Let the mount-time syncWithMain finish, so it cannot overwrite the check result.
  await act(async () => {
    await Promise.resolve();
  });
}

function installElectron(checkResult: { success: boolean; error?: string }) {
  (window as unknown as { electron: unknown }).electron = {
    checkForUpdates: vi.fn().mockResolvedValue(checkResult),
    getUpdateState: vi.fn().mockResolvedValue(idleState),
    getUpdateSettings: vi.fn().mockResolvedValue(useUpdateStore.getState().settings),
  };
}

describe('UpdateSettings check result', () => {
  beforeEach(() => {
    useUpdateStore.setState({ state: idleState, isCheckingManually: false });
  });

  afterEach(() => {
    delete (window as unknown as { electron?: unknown }).electron;
  });

  it('shows the failure line when the update check fails', async () => {
    installElectron({ success: false, error: 'network down' });
    await renderSynced();

    fireEvent.click(screen.getByRole('button', { name: /check for updates/i }));

    await waitFor(() => expect(screen.getByText('Failed to check for updates')).toBeInTheDocument());
    expect(screen.queryByText("You're up to date")).not.toBeInTheDocument();
  });

  it('shows the up-to-date line when the check succeeds with no update', async () => {
    installElectron({ success: true });
    await renderSynced();

    fireEvent.click(screen.getByRole('button', { name: /check for updates/i }));

    await waitFor(() => expect(screen.getByText("You're up to date")).toBeInTheDocument());
  });
});
