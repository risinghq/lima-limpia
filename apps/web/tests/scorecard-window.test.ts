import { describe, expect, test } from 'bun:test';

import { formatWindow } from '../src/features/scorecard/format';
import { parseSpan, spanWindow } from '../src/features/scorecard/window';

describe('scorecard window', () => {
  test('ends on the Lima day, which trails UTC by five hours', () => {
    // 03:00 UTC on the 17th is 22:00 on the 16th in Lima.
    expect(spanWindow(7, new Date('2026-12-17T03:00:00Z'))).toEqual({ from: '2026-12-10', to: '2026-12-16' });
  });

  test('counts today as one of the days and crosses month ends', () => {
    expect(spanWindow(30, new Date('2026-03-15T15:00:00Z'))).toEqual({ from: '2026-02-14', to: '2026-03-15' });
  });

  test('falls back to a week for a span the page does not offer', () => {
    expect(parseSpan('30')).toBe(30);
    expect(parseSpan('92')).toBe(7);
    expect(parseSpan('')).toBe(7);
    expect(parseSpan(['90', '7'])).toBe(7);
  });

  test('names the month once when the window stays inside it', () => {
    expect(formatWindow('2026-12-10', '2026-12-16')).toBe('del 10 al 16 de diciembre');
    expect(formatWindow('2026-11-30', '2026-12-06')).toBe('del 30 de noviembre al 6 de diciembre');
  });
});
