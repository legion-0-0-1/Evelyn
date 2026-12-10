export const TZ = 'Asia/Kolkata';

/** YYYY-MM-DD for a moment, in IST. */
export function istDay(d: Date | string): string {
  const date = typeof d === 'string' ? new Date(d) : d;
  return date
    .toLocaleString('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' })
    .replace(/\//g, '-');
}

export function istHour(d: Date = new Date()): number {
  return Number(d.toLocaleString('en-US', { timeZone: TZ, hour: 'numeric', hour12: false })) % 24;
}

export function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true });
}

/** Whole days between two IST calendar days (b - a). */
export function dayDiff(a: string, b: string): number {
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
}

/** "8:00 PM", "yesterday", "2d late", "Fri", "12 Dec" — relative to now, in IST. */
export function fmtWhen(iso: string, now: Date = new Date()): string {
  if (!iso) return '';
  const today = istDay(now);
  const day = istDay(iso);
  const diff = dayDiff(today, day);
  if (diff === 0) return fmtTime(iso);
  if (diff === -1) return 'yesterday';
  if (diff < -1) return `${-diff}d late`;
  if (diff === 1) return 'tomorrow';
  if (diff < 7) return new Date(iso).toLocaleDateString('en-US', { timeZone: TZ, weekday: 'short' });
  return new Date(iso).toLocaleDateString('en-GB', { timeZone: TZ, day: 'numeric', month: 'short' });
}

export function session(hour: number): string {
  if (hour < 5) return 'late-night session';
  if (hour < 12) return 'morning session';
  if (hour < 17) return 'afternoon session';
  if (hour < 21) return 'evening session';
  return 'night session';
}

export function greetingWord(hour: number): string {
  if (hour < 5) return 'Still up';
  if (hour < 12) return 'Morning';
  if (hour < 17) return 'Afternoon';
  return 'Evening';
}
