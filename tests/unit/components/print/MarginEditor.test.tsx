import { describe, it, expect, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { MarginEditor } from '@/components/print/MarginEditor';
import { usePrintStore } from '@/stores/printStore';

describe('MarginEditor preview', () => {
  beforeEach(() => {
    const { settings } = usePrintStore.getState();
    usePrintStore.setState({
      settings: { ...settings, margins: { top: 72, bottom: 72, left: 72, right: 72 } },
    });
  });

  it('draws one-inch margins at their share of a Letter page, whatever the display unit', () => {
    const { container } = render(<MarginEditor />);
    const content = container.querySelector<HTMLElement>('.absolute.bg-gray-100');

    expect(content).not.toBeNull();
    expect(parseFloat(content!.style.top)).toBeCloseTo((72 / 792) * 100, 3);
    expect(parseFloat(content!.style.left)).toBeCloseTo((72 / 612) * 100, 3);
  });
});
