import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TemplateManager } from '@/lib/batch/templates';
import { DEFAULT_BATCH_TEMPLATES } from '@/types/batch';
import { useNativeBatchStore } from '@/stores/nativeBatchStore';

vi.mock('@/lib/batch/jobPersistence', () => ({
  saveTemplate: vi.fn(async () => {}),
  loadAllTemplates: vi.fn(async () => []),
  deleteTemplate: vi.fn(async () => {}),
}));

/**
 * The "Maximum Compression" default template is gone. Default ids are `default_<index>` and no stored
 * template or job holds one, so a stale id must resolve to nothing and change nothing.
 */
describe('removed default template', () => {
  beforeEach(() => {
    useNativeBatchStore.setState({ jobs: [], templates: [] });
  });

  it('has no default named Maximum Compression', () => {
    expect(DEFAULT_BATCH_TEMPLATES.some((t) => t.name === 'Maximum Compression')).toBe(false);
  });

  it('TemplateManager resolves a stale default id to undefined', async () => {
    const manager = new TemplateManager();
    await expect(manager.getTemplate('default_1')).resolves.toBeUndefined();
    await expect(manager.deleteTemplate('default_1')).resolves.toBe(false);
  });

  it('applyTemplate with a stale default id leaves the job unchanged', () => {
    const store = useNativeBatchStore.getState();
    const jobId = store.addJob('compress', 'J', [{ name: 'a.pdf', path: '/a.pdf', size: 1 }], {
      errorStrategy: 'skip',
      maxRetries: 2,
      parallelism: 2,
    });
    const before = useNativeBatchStore.getState().jobs[0];
    useNativeBatchStore.getState().applyTemplate('default_1', jobId);
    expect(useNativeBatchStore.getState().jobs[0]).toEqual(before);
  });
});
