import { describe, it, expect } from 'vitest';
import { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { EnhancementTools, type EnhancementSettings } from '@/components/scanner/EnhancementTools';

const initial: EnhancementSettings = {
  brightness: 0,
  contrast: 0,
  sharpness: 0,
  saturation: 0,
  autoEnhance: false,
  filter: 'none',
};

function Harness() {
  const [settings, setSettings] = useState(initial);
  return <EnhancementTools settings={settings} onChange={setSettings} />;
}

describe('EnhancementTools sliders', () => {
  it('keeps the same slider element while its value changes, so a drag is not interrupted', () => {
    render(<Harness />);
    const before = screen.getAllByRole('slider')[0]!;

    fireEvent.change(before, { target: { value: '20' } });

    const after = screen.getAllByRole('slider')[0]!;
    expect(after).toBe(before);
    expect((after as HTMLInputElement).value).toBe('20');
  });
});
