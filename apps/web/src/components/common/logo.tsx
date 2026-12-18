export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect width="24" height="24" rx="6" className="fill-primary" />
      <path
        d="M7 15.5c0-3.6 2.6-6.6 6.5-7.5 1.6-.4 3 0 3.5.5-.1 4.6-2.6 8-6.5 8.5-.9.1-1.8-.2-2.3-.7"
        className="stroke-primary-foreground"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7 18c1-2.7 2.9-4.7 5.5-6"
        className="stroke-primary-foreground"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
