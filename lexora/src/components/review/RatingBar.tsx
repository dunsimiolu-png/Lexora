import { RATING_KEYS } from '../../lib/reviewRatings';
import type { ReviewRating, SchedulePreview } from '../../types/review';

interface RatingBarProps {
  previews: Record<ReviewRating, SchedulePreview>;
  onRate: (rating: ReviewRating) => void;
}

const RATING_META: {
  rating: ReviewRating;
  label: string;
  hint: string;
  keyHint: string;
  classes: string;
}[] = [
  {
    rating: 'again',
    label: 'Again',
    hint: 'Forgot',
    keyHint: RATING_KEYS.again,
    classes:
      'border-lexora-error/30 bg-lexora-error-soft text-lexora-error hover:brightness-[0.97] focus-visible:outline-lexora-error',
  },
  {
    rating: 'hard',
    label: 'Hard',
    hint: 'Recalled, with effort',
    keyHint: RATING_KEYS.hard,
    classes:
      'border-lexora-yellow/50 bg-lexora-yellow-soft text-amber-ink hover:brightness-[0.97] focus-visible:outline-flame',
  },
  {
    rating: 'good',
    label: 'Good',
    hint: 'Recalled correctly',
    keyHint: RATING_KEYS.good,
    classes:
      'border-lexora/30 bg-lexora-soft text-lexora hover:brightness-[0.98] focus-visible:outline-lexora',
  },
  {
    rating: 'easy',
    label: 'Easy',
    hint: 'Recalled instantly',
    keyHint: RATING_KEYS.easy,
    classes:
      'border-lexora-success/30 bg-lexora-success-soft text-lexora-success hover:brightness-[0.97] focus-visible:outline-lexora-success',
  },
];

/**
 * Four-rating bar (Again / Hard / Good / Easy). Each button shows the
 * interval that rating would produce — from the same scheduler
 * transition that `applyRating` will run, so preview === applied.
 */
export function RatingBar({ previews, onRate }: RatingBarProps) {
  return (
    <div>
      <p className="sr-only" role="status">
        Answer shown. Rate how well you recalled this card.
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" role="group" aria-label="Rate recall">
        {RATING_META.map((meta) => (
          <button
            key={meta.rating}
            type="button"
            onClick={() => onRate(meta.rating)}
            aria-label={`${meta.label}: ${meta.hint}. Next review in ${previews[meta.rating].intervalLabel}.`}
            className={`${meta.classes} rounded-xl border px-4 py-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2`}
          >
            <span className="flex items-center justify-between">
              <span className="text-sm font-bold">{meta.label}</span>
              <kbd
                aria-hidden="true"
                className="hidden rounded border border-current/30 px-1.5 py-0.5 font-mono text-[10px] leading-none opacity-70 sm:inline"
              >
                {meta.keyHint}
              </kbd>
            </span>
            <span className="mt-0.5 block text-xs opacity-80">{meta.hint}</span>
            <span className="mt-1.5 block text-base font-bold">
              {previews[meta.rating].intervalLabel}
            </span>
          </button>
        ))}
      </div>
      <p className="mt-3 text-center text-xs text-ink-secondary">
        Interval shown is when this card would next be due.
      </p>
    </div>
  );
}
