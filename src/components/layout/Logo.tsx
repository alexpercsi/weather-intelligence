import { cn } from '@/lib/utils';

interface LogoMarkProps {
  className?: string;
}

/** App mark: sun behind a cloud on an accent-coloured tile. Follows the selected accent. */
export function LogoMark({ className }: LogoMarkProps) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={cn('size-8 shrink-0', className)}>
      <rect width="64" height="64" rx="16" className="fill-primary" />
      <circle cx="25" cy="25" r="9" fill="#fcd34d" />
      <path
        d="M25 9v3M25 38v3M9 25h3M38 25h3M13.7 13.7l2.1 2.1M34.2 34.2l2.1 2.1M13.7 36.3l2.1-2.1M34.2 15.8l2.1-2.1"
        stroke="#fcd34d"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M24 50h22a9 9 0 0 0 0-18 12 12 0 0 0-22.6 4A7 7 0 0 0 24 50z" fill="#f8fafc" />
    </svg>
  );
}
