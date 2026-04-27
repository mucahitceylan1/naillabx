/**
 * Nail Lab. — business calendar and “today” follow Turkey (TRT), regardless of UI language or visitor timezone.
 */
export const STUDIO_TIMEZONE = 'Europe/Istanbul';

/** Current calendar date in Istanbul as YYYY-MM-DD. */
export function getTodayYmdInStudio(now = new Date()): string {
  return now.toLocaleDateString('en-CA', { timeZone: STUDIO_TIMEZONE });
}

/** Istanbul wall-calendar parts for initializing month/year pickers. `month0` is 0–11 (Date-style). */
export function getStudioWallCalendarParts(now = new Date()): { year: number; month0: number; day: number } {
  const f = new Intl.DateTimeFormat('en-US', {
    timeZone: STUDIO_TIMEZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  });
  const parts = f.formatToParts(now);
  const n = (t: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return { year: n('year'), month0: n('month') - 1, day: n('day') };
}

/** Add signed days to a YYYY-MM-DD (Gregorian; not tied to visitor TZ). */
export function addCalendarDaysYmd(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/** Monday = 0 … Sunday = 6 for the given calendar day. */
export function weekdayMonday0FromYmd(ymd: string): number {
  const [y, m, d] = ymd.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return dow === 0 ? 6 : dow - 1;
}

/** Monday-start week: YYYY-MM-DD of the Monday of the week containing `ymd`. */
export function startOfWeekMondayYmd(ymd: string): string {
  return addCalendarDaysYmd(ymd, -weekdayMonday0FromYmd(ymd));
}
