import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

vi.mock('@lib/pdf/saver', () => ({ savePdf: vi.fn(async () => new Uint8Array(4)) }));
vi.mock('@lib/storage/indexeddb', () => ({
  storage: { saveAutoSave: vi.fn(async () => {}), cleanupOldAutoSaves: vi.fn(async () => {}) },
}));

import { useAutoSave } from '@/hooks/useAutoSave';
import { useDocumentStore } from '@/stores/documentStore';
import { savePdf } from '@lib/pdf/saver';
import { storage } from '@lib/storage/indexeddb';

describe('useAutoSave', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useDocumentStore.setState({ fileName: 'a.pdf', fileData: new ArrayBuffer(4), isModified: true });
  });

  it('keeps existing snapshots and unsaved edits when serialization fails', async () => {
    const error = new Error('Cannot serialize PDF');
    vi.mocked(savePdf).mockRejectedValueOnce(error);
    const onAutoSave = vi.fn();
    const onAutoSaveError = vi.fn();
    const { result } = renderHook(() => useAutoSave({ enabled: false, onAutoSave, onAutoSaveError }));

    await act(() => result.current.triggerAutoSave());

    expect(onAutoSaveError).toHaveBeenCalledExactlyOnceWith(error);
    expect(onAutoSave).not.toHaveBeenCalled();
    expect(storage.saveAutoSave).not.toHaveBeenCalled();
    expect(storage.cleanupOldAutoSaves).not.toHaveBeenCalled();
    expect(useDocumentStore.getState().isModified).toBe(true);
    expect(result.current.lastAutoSaveTime).toBeNull();
    expect(result.current.isAutoSaving).toBe(false);
  });

  it('re-renders with the save time after a save completes', async () => {
    const { result } = renderHook(() => useAutoSave({ enabled: false }));
    expect(result.current.lastAutoSaveTime).toBeNull();

    await act(async () => {
      await result.current.triggerAutoSave();
    });

    expect(result.current.lastAutoSaveTime).toBeInstanceOf(Date);
    expect(result.current.isAutoSaving).toBe(false);
  });
});
