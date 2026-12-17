import type { DayWindow } from '@/lib/api';

/** The spans a supervisor picks from. The API refuses more than 92 days. */
export const SPANS = [7, 30, 90] as const;
export type Span = (typeof SPANS)[number];

const DEFAULT_SPAN: Span = 7;
const DAY_MS = 86_400_000;

// en-CA formats a date as YYYY-MM-DD.
const limaDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' });

/** Reads `?dias=N`. Any value outside SPANS falls back to a week. */
export function parseSpan(value: string | string[] | undefined): Span {
  const days = Number(value);
  return SPANS.find((span) => span === days) ?? DEFAULT_SPAN;
}

/** The last `span` Lima days, today included. */
export function spanWindow(span: Span, now = new Date()): DayWindow {
  const to = limaDay.format(now);
  const from = new Date(Date.parse(`${to}T00:00:00Z`) - (span - 1) * DAY_MS).toISOString().slice(0, 10);
  return { from, to };
}
