import type { ButtonHTMLAttributes } from 'react';
import type { LucideIcon } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Optional leading Lucide icon. */
  icon?: LucideIcon;
  /**
   * Marks the action as not built yet. Forces the disabled state and adds a
   * visible "Soon" pill so placeholders are never mistaken for working
   * functionality.
   */
  soon?: boolean;
}

const baseClasses =
  'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-xl font-bold transition-all duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lexora focus-visible:ring-offset-2 focus-visible:ring-offset-lexora-bg disabled:cursor-not-allowed disabled:opacity-60';

const variantClasses: Record<ButtonVariant, string> = {
  // Chunky bottom edge that compresses when pressed — tactile feedback
  // without cartoon styling.
  primary:
    'border-b-4 border-lexora-pressed bg-lexora-fill text-white shadow-sm hover:bg-lexora-pressed active:translate-y-0.5 active:border-b-2',
  secondary:
    'border border-border-subtle bg-surface text-ink-primary hover:border-lexora/40 hover:text-lexora active:translate-y-px',
  ghost: 'text-ink-secondary hover:bg-lexora-soft hover:text-ink-primary active:translate-y-px',
  // Destructive actions: error-ink text/border on the error-soft fill —
  // the bright error hue stays for fills and icons, never small text.
  danger:
    'border border-lexora-error/50 bg-lexora-error-soft text-error-ink hover:border-lexora-error hover:bg-lexora-error-soft active:translate-y-px',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'px-3 py-2 text-xs',
  md: 'px-4 py-2.5 text-sm',
  lg: 'px-5 py-3 text-sm',
};

const iconSizes: Record<ButtonSize, number> = {
  sm: 16,
  md: 18,
  lg: 20,
};

export function Button({
  variant = 'primary',
  size = 'md',
  icon: Icon,
  soon = false,
  disabled,
  type = 'button',
  className = '',
  children,
  title,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || soon}
      title={soon ? 'Coming soon' : title}
      className={`${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${className}`.trim()}
      {...rest}
    >
      {Icon ? <Icon size={iconSizes[size]} strokeWidth={2.25} aria-hidden="true" /> : null}
      {children}
      {soon ? (
        <span className="rounded-full bg-lexora-yellow-soft px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-amber-ink uppercase">
          Soon
        </span>
      ) : null}
    </button>
  );
}
