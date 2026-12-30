import { PDFDocument } from 'pdf-lib';
import { expect, it } from 'vitest';
import { exportPdf } from '@lib/export/pdfExport';

it('exports a checked box with a PDF font that can encode the check mark', async () => {
  const source = await PDFDocument.create();
  source.addPage();
  const bytes = await source.save();
  const result = await exportPdf(
    bytes.buffer as ArrayBuffer,
    {},
    [],
    [
      {
        id: 'agree',
        name: 'agree',
        type: 'checkbox',
        pageIndex: 0,
        value: true,
        bounds: { x: 40, y: 40, width: 16, height: 16 },
      },
    ]
  );
  const doc = await PDFDocument.load(result);
  expect(doc.getPage(0).node.Contents()).toBeDefined();
});
