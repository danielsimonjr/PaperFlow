import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  OptionGroup,
  type BrowserElement,
  type BrowserView,
  type UIWidget,
} from '@fourjs/ui';
import { cn } from '@utils/cn';
import { FourUIHost } from './FourUIHost';

/**
 * Single option entry displayed inside `FourOptionGroup`.
 */
export interface FourOptionItem<T extends string = string> {
  /** Logical option value returned to `onChange`. */
  readonly value: T;
  /** Visible button label rendered by `@fourjs/ui`'s `OptionGroup`. */
  readonly label: string;
  /** Optional tooltip / accessible `title` attribute on the option button. */
  readonly title?: string;
  /** Optional `data-testid` attribute attached to the option button. */
  readonly testId?: string;
  /** Optional explicit `aria-label` override on the option button. */
  readonly ariaLabel?: string;
}

/**
 * Props for the `FourOptionGroup` component.
 */
export interface FourOptionGroupProps<T extends string = string> {
  /** Ordered list of selectable options. */
  options: readonly FourOptionItem<T>[];
  /** Currently selected option value. */
  value: T;
  /** Called whenever the selected option changes. */
  onChange: (value: T) => void;
  /** ARIA container role (`tablist` renders as a segmented tab bar). */
  role?: 'tablist' | 'radiogroup' | 'group';
  /** Accessible label for the option group container. */
  ariaLabel?: string;
  /** Optional extra class names on the host wrapper. */
  className?: string;
  /** Optional `data-testid` on the host wrapper. */
  testId?: string;
}

/**
 * React wrapper around `@fourjs/ui`'s `OptionGroup` mounted via `FourUIHost`.
 * Powers tab strips and segmented mode selectors with roving keyboard navigation.
 */
export function FourOptionGroup<T extends string = string>({
  options,
  value,
  onChange,
  role = 'tablist',
  ariaLabel,
  className,
  testId,
}: FourOptionGroupProps<T>) {
  const viewRef = useRef<BrowserView | null>(null);
  const onChangeRef = useRef(onChange);
  const optionsRef = useRef(options);
  const [syncVersion, setSyncVersion] = useState(0);

  useEffect(() => {
    onChangeRef.current = onChange;
    optionsRef.current = options;
  }, [onChange, options]);

  const optionsKey = options
    .map((item) => `${item.value}:${item.label}:${item.title ?? ''}:${item.testId ?? ''}`)
    .join('|');

  const group = useMemo(() => {
    const labels = options.map((item) => item.label);
    const initialOption = options.find((item) => item.value === value) ?? options[0];

    const widget = new OptionGroup({
      options: labels,
      selected: initialOption?.label,
      accessibility: {
        role,
        label: ariaLabel,
      },
      onChange: (selectedLabel) => {
        viewRef.current?.update(0);
        const matched = optionsRef.current.find((item) => item.label === selectedLabel);
        if (matched) {
          onChangeRef.current(matched.value);
        }
      },
    });

    if (role === 'tablist') {
      widget.role = 'tablist';
      widget.buttons.forEach((button, index) => {
        button.role = 'tab';
        const item = options[index];
        if (item?.ariaLabel) {
          button.label = item.ariaLabel;
        }
      });
    } else if (role === 'radiogroup') {
      widget.role = 'radiogroup';
      widget.buttons.forEach((button) => {
        button.role = 'radio';
      });
    }

    return widget;
    // Recreate widget only when option structure or role changes; selection syncs below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [optionsKey, role, ariaLabel]);

  useEffect(() => {
    return () => {
      group.dispose();
    };
  }, [group]);

  useEffect(() => {
    const target = options.find((item) => item.value === value);
    if (target && group.selected !== target.label) {
      group.selected = target.label;
      viewRef.current?.update(0);
    }
  }, [group, options, value]);

  const handleMounted = useCallback((view: BrowserView | null) => {
    viewRef.current = view;
    if (view) {
      setSyncVersion((v) => v + 1);
    }
  }, []);

  const decorate = useCallback(
    (widget: UIWidget, element: BrowserElement) => {
      const buttonIndex = group.buttons.indexOf(widget as (typeof group.buttons)[number]);
      if (buttonIndex === -1) {
        return;
      }
      const item = optionsRef.current[buttonIndex];
      if (!item) {
        return;
      }
      if (item.title) {
        element.setAttribute('title', item.title);
      }
      if (item.testId) {
        element.setAttribute('data-testid', item.testId);
      }
      if (item.ariaLabel) {
        element.setAttribute('aria-label', item.ariaLabel);
      }
    },
    [group]
  );

  return (
    <FourUIHost
      widget={group}
      syncVersion={syncVersion}
      decorate={decorate}
      onMounted={handleMounted}
      className={cn(
        'pf-four-inline',
        role === 'tablist' && 'pf-four-tabs',
        className
      )}
      testId={testId}
    />
  );
}
