import { useEffect, useRef, type ReactNode } from 'react';

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  /** Right-aligned actions, e.g. disabled "Soon" buttons in later phases. */
  actions?: ReactNode;
}

/** Consistent page heading used by every screen. The heading takes
 *  focus on mount (when visible) so screen-reader and keyboard users
 *  land at the top of the new page after navigation. */
export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const heading = headingRef.current;
    // Skip when mounted hidden (kept-alive Vocabulary under another page).
    if (heading && heading.offsetParent !== null) heading.focus({ preventScroll: true });
  }, []);

  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-2xl font-extrabold tracking-tight text-ink-primary outline-none sm:text-3xl"
        >
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-1.5 max-w-prose text-sm leading-relaxed text-ink-secondary sm:text-base">
            {subtitle}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-3">{actions}</div> : null}
    </header>
  );
}
