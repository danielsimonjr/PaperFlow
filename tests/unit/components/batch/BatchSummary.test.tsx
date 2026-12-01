import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BatchSummary } from '@/components/batch/BatchSummary';
import { useNativeBatchStore } from '@/stores/nativeBatchStore';
import type { BatchJob } from '@/types/batch';

const job = {
  id: 'job-1',
  type: 'compress',
  name: 'Compress',
  files: [
    { id: 'f1', name: 'a.pdf', path: '/a.pdf', size: 1000, status: 'completed', progress: 100, retryCount: 0 },
  ],
  options: { errorStrategy: 'skip', maxRetries: 0, parallelism: 1 },
  status: 'completed',
  priority: 'normal',
  progress: {},
  createdAt: 1,
  startedAt: 1,
  completedAt: 2,
} as unknown as BatchJob;

describe('BatchSummary', () => {
  beforeEach(() => {
    useNativeBatchStore.setState({ jobs: [job] });
  });

  it('does not show an output size or a compression figure that it cannot measure', () => {
    render(<BatchSummary jobId="job-1" onClose={() => {}} />);

    expect(screen.getByText('Total Input Size')).toBeInTheDocument();
    expect(screen.queryByText('Total Output Size')).not.toBeInTheDocument();
    expect(screen.queryByText('Compression')).not.toBeInTheDocument();
  });
});
