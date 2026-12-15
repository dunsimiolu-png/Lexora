import { Monitor, Moon, Sun } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ThemePreference } from '../../lib/theme';

interface ThemeToggleProps {
  value: ThemePreference;
  onChange: (next: ThemePreference) => void;
}

const OPTIONS: { value: ThemePreference; label: string; icon: LucideIcon }[] = [
  { value: 'light', label: 'Light theme', icon: Sun },
  { value: 'dark', label: 'Dark theme', icon: Moon },
  { value: 'system', label: 'System default theme', icon: Monitor },
];

/**
 * Light / Dark / System segmented control. A radiogroup so the three
 * mutually exclusive choices announce as one decision; the selected
 * segment is the only raised surface, everything else is quiet icon.
 */
export function ThemeToggle({ value, onChange }: ThemeToggleProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      className="flex items-center gap-0.5 rounded-full border border-border-subtle bg-lexora-bg p-0.5"
    >
      {OPTIONS.map((option) => {
        const Icon = option.icon;
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={option.label}
            title={option.label}
            onClick={() => onChange(option.value)}
            className={`grid size-7 place-items-center rounded-full transition focus-visible:ring-2 focus-visible:ring-lexora focus-visible:outline-none ${
              selected
                ? 'bg-surface text-lexora shadow-card'
                : 'text-ink-secondary hover:text-ink-primary'
            }`}
          >
            <Icon size={15} strokeWidth={2.25} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
