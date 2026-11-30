import { describe, it, expect } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { validateTemplateOptions } from '@/lib/batch/templates';
import { compressSinglePdf } from '@/lib/batch/operations/batchCompress';
import { DEFAULT_BATCH_TEMPLATES } from '@/types/batch';
import type { CompressJobOptions } from '@/types/batch';

/**
 * Batch compress reads only removeMetadata. A template that an older version saved still carries
 * quality, imageQuality and subsampleImages. It must load and run, and the keys must have no effect.
 */
const legacy = {
  quality: 'low',
  imageQuality: 5,
  removeMetadata: true,
  subsampleImages: true,
} as unknown as CompressJobOptions;

describe('legacy batch compress template', () => {
  it('passes validation although the dead keys are present and out of range', () => {
    expect(validateTemplateOptions('compress', { compress: legacy })).toEqual({ valid: true, errors: [] });
  });

  it('runs compressSinglePdf and applies removeMetadata', async () => {
    const doc = await PDFDocument.create();
    doc.addPage();
    doc.setTitle('secret');
    const bytes = await doc.save();
    const input = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const result = await compressSinglePdf(input, legacy);
    const out = await PDFDocument.load(result.compressedBytes);
    expect(out.getTitle() ?? '').toBe('');
  });

  it('ships default compress templates with only removeMetadata', () => {
    const compress = DEFAULT_BATCH_TEMPLATES.filter((t) => t.operationType === 'compress');
    expect(compress.length).toBeGreaterThan(0);
    for (const t of compress) {
      expect(Object.keys(t.options.compress ?? {})).toEqual(['removeMetadata']);
    }
  });
});
