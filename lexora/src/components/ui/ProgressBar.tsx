export type ProgressBarTone = 'primary' | 'success' | 'warning';
export type ProgressBarSize = 'sm' | 'md';

export interface ProgressBarProps {
  /** 0–100. Values outside that range are clamped. */
  value: number;
  /** Accessible label, e.g. "Mastery of equivocal". */
  label: string;
  tone?: ProgressBarTone;
  size?: ProgressBarSize;
  /** Show the percentage value next to the bar. */
  showValue?: boolean;
  className?: string;
}

const toneClasses: Record<ProgressBarTone, string> = {
  primary: 'bg-lexora',
  success: 'bg-lexora-success',
  warning: 'bg-lexora-yellow',
};

const sizeClasses: Record<ProgressBarSize, string> = {
  sm: 'h-1.5',
  md: 'h-2.5',
};

export function ProgressBar({
  value,
  label,
  tone = 'primary',
  size = 'md',
  showValue = false,
  className = '',
}: ProgressBarProps) {
  const clamped = Math.min(100, Math.max(0, Math.round(value)));

  return (
    <div className={`flex items-center gap-3 ${className}`.trim()}>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clamped}
        className={`flex-1 rounded-full bg-border-subtle ${sizeClasses[size]}`}
      >
        <div
          className={`h-full rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none ${toneClasses[tone]}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
      {showValue ? (
        <span className="font-mono text-xs font-semibold text-ink-secondary tabular-nums">
          {clamped}%
        </span>
      ) : null}
    </div>
  );
}
