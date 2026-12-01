import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DesignerToolbar } from '@/components/forms/designer/DesignerToolbar';
import { useFormDesignerStore } from '@/stores/formDesignerStore';
import type { FormFieldDefinition } from '@/stores/formDesignerStore';

describe('DesignerToolbar paste', () => {
  const pasteField = vi.fn(() => 'new-id');

  beforeEach(() => {
    pasteField.mockClear();
    useFormDesignerStore.setState({
      isPreviewMode: false,
      clipboard: { id: 'f1' } as unknown as FormFieldDefinition,
      pasteField,
    });
  });

  it('pastes at the center of the page that the designer shows', () => {
    render(<DesignerToolbar pageIndex={2} pageWidth={600} pageHeight={800} />);

    fireEvent.click(screen.getByTitle('Paste (Ctrl+V)'));

    expect(pasteField).toHaveBeenCalledWith({ x: 300, y: 400 }, 2);
  });

  it('uses the page size to find the center', () => {
    render(<DesignerToolbar pageIndex={0} pageWidth={842} pageHeight={1190} />);

    fireEvent.click(screen.getByTitle('Paste (Ctrl+V)'));

    expect(pasteField).toHaveBeenCalledWith({ x: 421, y: 595 }, 0);
  });
});
