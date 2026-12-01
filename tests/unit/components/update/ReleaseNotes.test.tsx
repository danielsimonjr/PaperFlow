import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ReleaseNotes } from '@/components/update/ReleaseNotes';
import { useUpdateStore } from '@/stores/updateStore';

describe('ReleaseNotes', () => {
  beforeEach(() => {
    delete (window as unknown as { electron?: unknown }).electron;
    useUpdateStore.setState({ isReleaseNotesVisible: true, state: { status: 'available' } });
  });

  it('shows a no-notes message instead of an endless spinner when no notes source exists', async () => {
    render(<ReleaseNotes />);

    expect(await screen.findByText('No release notes available.')).toBeInTheDocument();
  });

  it('shows the notes from the store', async () => {
    useUpdateStore.setState({ state: { status: 'available', releaseNotes: 'Fixed the viewer.' } });
    render(<ReleaseNotes />);

    expect(await screen.findByText(/Fixed the viewer\./)).toBeInTheDocument();
  });
});
