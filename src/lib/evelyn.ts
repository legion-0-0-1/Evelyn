import type { TaskRow } from './types';
import { istDay, dayDiff, fmtTime, greetingWord, istHour } from './time';

export type TodayGroups = {
  overdue: TaskRow[];
  today: TaskRow[];
  doneToday: TaskRow[];
  upcoming: TaskRow[];
  undated: TaskRow[];
};

const PRIO: Record<string, number> = { high: 0, med: 1, low: 2 };

/** Split tasks into what matters today, all in IST. */
export function groupToday(tasks: TaskRow[], now: Date = new Date()): TodayGroups {
  const today = istDay(now);
  const g: TodayGroups = { overdue: [], today: [], doneToday: [], upcoming: [], undated: [] };
  for (const t of tasks) {
    if (t.status === 'done') {
      if (t.completed_at && istDay(t.completed_at) === today) g.doneToday.push(t);
      continue;
    }
    if (!t.deadline) { g.undated.push(t); continue; }
    const diff = dayDiff(today, istDay(t.deadline));
    if (diff < 0) g.overdue.push(t);
    else if (diff === 0) g.today.push(t);
    else g.upcoming.push(t);
  }
  const byDeadline = (a: TaskRow, b: TaskRow) => a.deadline.localeCompare(b.deadline);
  g.overdue.sort((a, b) => PRIO[a.priority] - PRIO[b.priority] || byDeadline(a, b));
  g.today.sort(byDeadline);
  g.upcoming.sort(byDeadline);
  g.undated.sort((a, b) => PRIO[a.priority] - PRIO[b.priority]);
  g.doneToday.sort((a, b) => b.completed_at.localeCompare(a.completed_at));
  return g;
}

const NAME = 'LEGION';

/** What Evelyn says at the top of the Today view. Short, warm, and always points at one next step. */
export function evelynSays(g: TodayGroups, now: Date = new Date()): string {
  const hi = `${greetingWord(istHour(now))}, ${NAME}.`;
  const left = g.today.length;
  const next = g.today[0];
  const nextBit = next ? `${next.title}${next.deadline ? ` at ${fmtTime(next.deadline)}` : ''}` : '';

  if (g.overdue.length) {
    const top = g.overdue[0];
    const slipped = g.overdue.length === 1 ? 'One thing slipped' : `${g.overdue.length} things slipped`;
    const tail = left
      ? ` After that, ${left} ${left === 1 ? 'thing is' : 'things are'} due today — ${nextBit} is next.`
      : ' Nothing else is due today, so the rest of the day is yours.';
    return `${hi} ${slipped} — start with “${top.title}”.${tail}`;
  }
  if (left) {
    return `${hi} Clean slate so far. ${left} on today's list; ${nextBit} comes first. I'll keep the room quiet.`;
  }
  if (g.doneToday.length) {
    return `${hi} Everything due today is done — ${g.doneToday.length} cleared. Rest, or get ahead on tomorrow.`;
  }
  if (g.upcoming.length) {
    const u = g.upcoming[0];
    const days = dayDiff(istDay(now), istDay(u.deadline));
    return `${hi} Nothing due today. Next up is “${u.title}” ${days === 1 ? 'tomorrow' : `in ${days} days`}.`;
  }
  return `${hi} The list is empty. Add something below, or just enjoy the quiet with me.`;
}
