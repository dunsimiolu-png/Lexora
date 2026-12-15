import type { LucideIcon } from 'lucide-react';
import { BadgeCheck, GraduationCap, Sparkles } from 'lucide-react';
import type { MasteryStatus } from '../../types/vocabulary';

interface StatusMeta {
  label: string;
  icon: LucideIcon;
  classes: string;
}

const statusMeta: Record<MasteryStatus, StatusMeta> = {
  new: {
    label: 'New',
    icon: Sparkles,
    classes: 'bg-lexora-soft text-lexora',
  },
  learning: {
    label: 'Learning',
    icon: GraduationCap,
    classes: 'bg-lexora-yellow-soft text-amber-ink',
  },
  mastered: {
    label: 'Mastered',
    icon: BadgeCheck,
    classes: 'bg-lexora-success-soft text-lexora-success',
  },
};

export interface StatusPillProps {
  status: MasteryStatus;
  className?: string;
}

/** Pill showing a word's mastery status, colour-coded from the design system. */
export function StatusPill({ status, className = '' }: StatusPillProps) {
  const meta = statusMeta[status];
  const Icon = meta.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap ${meta.classes} ${className}`.trim()}
    >
      <Icon size={13} strokeWidth={2.5} aria-hidden="true" />
      {meta.label}
    </span>
  );
}
