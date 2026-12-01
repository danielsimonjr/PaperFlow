import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { VersionCompare } from '@/components/offline/VersionCompare';
import type { DocumentVersion, EditHistoryEntry } from '@/types/offline';

const entry = (id: string): EditHistoryEntry => ({
  id,
  timestamp: new Date('2026-01-01T00:00:00Z'),
  type: 'annotation',
  action: 'add',
  payload: null,
});

const version = (changes: EditHistoryEntry[]): DocumentVersion => ({
  version: 1,
  modifiedAt: new Date('2026-01-01T00:00:00Z'),
  checksum: 'x',
  changes,
});

function statFor(label: string): string | null {
  return screen.getByText(label).previousElementSibling?.textContent ?? null;
}

describe('VersionCompare', () => {
  it('lists a change that both versions hold once, as Common', () => {
    render(
      <VersionCompare
        localVersion={version([entry('shared'), entry('mine')])}
        remoteVersion={version([entry('shared'), entry('theirs')])}
        conflictType="content"
      />
    );

    expect(screen.getByText('3 total changes across both versions')).toBeInTheDocument();
    expect(statFor('Local Only')).toBe('1');
    expect(statFor('Cloud Only')).toBe('1');
    expect(statFor('Common')).toBe('1');
  });
});
