import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { CompressDialog } from '@components/export/CompressDialog';
import { useDocumentStore } from '@stores/documentStore';

const compressPdfMock = vi.hoisted(() =>
  vi.fn(async () => ({
    originalSize: 10,
    compressedSize: 5,
    compressionRatio: 50,
    compressedBytes: new Uint8Array(5),
  }))
);

const saveAsMock = vi.hoisted(() => vi.fn());
vi.mock('file-saver', () => ({ saveAs: saveAsMock }));

vi.mock('@lib/export/compressPdf', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@lib/export/compressPdf')>();
  return { ...actual, compressPdf: compressPdfMock };
});

/**
 * compressPdf re-saves the PDF structure and reads only removeMetadata. The dialog must offer
 * only the control that has an effect, and pass only that option.
 */
describe('CompressDialog', () => {
  beforeEach(() => {
    compressPdfMock.mockClear();
    useDocumentStore.setState({ fileData: new ArrayBuffer(10), fileName: 'a.pdf' });
  });

  it('offers no image quality slider and no downsample checkbox', () => {
    render(<CompressDialog isOpen onClose={() => {}} />);
    expect(screen.queryByText(/Image Quality/i)).toBeNull();
    expect(screen.queryByText(/Downsample images/i)).toBeNull();
    expect(screen.queryByRole('slider')).toBeNull();
    expect(screen.getByText(/Remove metadata/i)).toBeTruthy();
  });

  it('passes only removeMetadata to compressPdf', async () => {
    render(<CompressDialog isOpen onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /^Compress$/ }));
    await waitFor(() => expect(compressPdfMock).toHaveBeenCalledTimes(1));
    expect(compressPdfMock.mock.calls[0]?.[1]).toEqual({ removeMetadata: true });
  });

  async function downloadName(fileName: string): Promise<unknown> {
    saveAsMock.mockClear();
    useDocumentStore.setState({ fileName });
    render(<CompressDialog isOpen onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /^Compress$/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Download/ }));
    return saveAsMock.mock.calls[0]?.[1];
  }

  it('adds _compressed before the .pdf extension', async () => {
    expect(await downloadName('report.PDF')).toBe('report_compressed.pdf');
  });

  it('adds _compressed.pdf to a file name without a .pdf extension', async () => {
    expect(await downloadName('scan')).toBe('scan_compressed.pdf');
  });
});
