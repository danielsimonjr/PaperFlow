import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Command, Search, X } from 'lucide-react';
import type { CommandPaletteItem } from '@fourjs/ui/editor';
import type { PaperFlowCommandRegistry } from '@lib/fourjs/commands';
import { cn } from '@utils/cn';

/**
 * Props for `FourCommandPalette`.
 */
export interface FourCommandPaletteProps {
  /** Whether the command palette overlay is open. */
  isOpen: boolean;
  /** Called when the palette should close. */
  onClose: () => void;
  /** PaperFlow command registry powered by `@fourjs/ui/editor`'s `CommandPaletteModel`. */
  commands: PaperFlowCommandRegistry;
}

function HighlightedLabel({
  label,
  matchIndices,
}: {
  label: string;
  matchIndices: readonly number[];
}) {
  if (matchIndices.length === 0) {
    return <>{label}</>;
  }
  const matchSet = new Set(matchIndices);
  return (
    <>
      {Array.from(label).map((char, index) =>
        matchSet.has(index) ? (
          <mark
            key={index}
            className="rounded-sm bg-primary-100 px-0.5 text-primary-900 dark:bg-primary-900/40 dark:text-primary-200"
          >
            {char}
          </mark>
        ) : (
          <span key={index}>{char}</span>
        )
      )}
    </>
  );
}

/**
 * Accessible command palette modal (`Ctrl+K` / `Cmd+K`) powered by `@fourjs/ui/editor`'s
 * `CommandPaletteModel` with fuzzy filtering, match highlighting, and keyboard navigation.
 */
export function FourCommandPalette({
  isOpen,
  onClose,
  commands,
}: FourCommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const items: CommandPaletteItem[] = useMemo(
    () => (isOpen ? commands.filter(query) : []),
    [commands, isOpen, query]
  );

  const clampedIndex =
    items.length === 0 ? 0 : Math.min(selectedIndex, items.length - 1);

  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    }
  }, [isOpen]);

  const handleClose = useCallback(() => {
    setQuery('');
    setSelectedIndex(0);
    onClose();
  }, [onClose]);

  const handleExecute = useCallback(
    (item: CommandPaletteItem | undefined) => {
      if (!item) {
        return;
      }
      handleClose();
      void commands.execute(item.id);
    },
    [commands, handleClose]
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        handleClose();
        return;
      }
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        if (items.length > 0) {
          setSelectedIndex((prev) => (prev + 1) % items.length);
        }
        return;
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        if (items.length > 0) {
          setSelectedIndex((prev) => (prev - 1 + items.length) % items.length);
        }
        return;
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        handleExecute(items[clampedIndex]);
      }
    },
    [clampedIndex, handleClose, handleExecute, items]
  );

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-4 pt-20 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
      data-testid="command-palette"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          handleClose();
        }
      }}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-xl border border-gray-200 bg-white shadow-2xl dark:border-gray-700 dark:bg-gray-900">
        <div className="flex items-center gap-2 border-b border-gray-200 px-3 py-2.5 dark:border-gray-800">
          <Search className="h-4 w-4 text-gray-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Type a command (e.g., OCR, Save, Inspector, Zoom)..."
            aria-label="Search commands"
            data-testid="command-palette-input"
            className="flex-1 bg-transparent text-sm text-gray-900 placeholder-gray-400 focus:outline-none dark:text-gray-100"
          />
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close command palette"
            className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800 dark:hover:text-gray-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ul
          role="listbox"
          aria-label="Available commands"
          className="max-h-80 overflow-y-auto py-1.5"
        >
          {items.length === 0 ? (
            <li className="px-4 py-6 text-center text-sm text-gray-500 dark:text-gray-400">
              No matching commands
            </li>
          ) : (
            items.map((item, index) => {
              const isSelected = index === clampedIndex;
              return (
                <li
                  key={item.id}
                  role="option"
                  aria-selected={isSelected}
                  data-testid={`command-item-${item.id}`}
                  onMouseEnter={() => setSelectedIndex(index)}
                  onClick={() => handleExecute(item)}
                  className={cn(
                    'mx-1.5 flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors',
                    isSelected
                      ? 'bg-primary-50 text-primary-900 dark:bg-primary-900/30 dark:text-primary-100'
                      : 'text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-800'
                  )}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Command className="h-3.5 w-3.5 shrink-0 text-gray-400" />
                    {item.category && (
                      <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[11px] font-medium text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                        {item.category}
                      </span>
                    )}
                    <span className="truncate font-medium">
                      <HighlightedLabel
                        label={item.label}
                        matchIndices={item.matchIndices}
                      />
                    </span>
                  </div>
                  {item.keybindingLabel && (
                    <kbd className="ml-3 shrink-0 rounded border border-gray-200 bg-gray-50 px-1.5 py-0.5 font-mono text-[11px] text-gray-500 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400">
                      {item.keybindingLabel}
                    </kbd>
                  )}
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}
