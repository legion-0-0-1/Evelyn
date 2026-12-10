import type { TaskRow } from './types';
import { istDay, dayDiff, fmtTime, istHour } from './time';
import { BRIEFING, greeting, steadyLine } from './lines';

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

/** Evelyn's briefing at the top of Today: who she is talking to, what slipped, what leads. Stable within the hour. */
export function evelynSays(g: TodayGroups, now: Date = new Date()): string {
  const hour = istHour(now);
  const seed = `${istDay(now)}-${hour}`;
  const hi = greeting(hour, seed);
  const left = g.today.length;
  const next = g.today[0];
  const nextTitle = next ? `${next.title}${next.deadline ? `, ${fmtTime(next.deadline)}` : ''}` : '';

  if (g.overdue.length) {
    const top = g.overdue[0];
    const first = g.overdue.length === 1
      ? steadyLine(BRIEFING.slippedOne, seed, { title: top.title })
      : steadyLine(BRIEFING.slippedMany, seed, { n: g.overdue.length, title: top.title });
    const tail = left
      ? steadyLine(BRIEFING.thenToday, seed, { n: left, title: nextTitle })
      : steadyLine(BRIEFING.thenNothing, seed);
    return `${hi} ${first} ${tail}`;
  }
  if (left) return `${hi} ${steadyLine(BRIEFING.todayOnly, seed, { n: left, title: nextTitle })}`;
  if (g.doneToday.length) return `${hi} ${steadyLine(BRIEFING.allWon, seed, { n: g.doneToday.length })}`;
  if (g.upcoming.length) {
    const u = g.upcoming[0];
    const days = dayDiff(istDay(now), istDay(u.deadline));
    return `${hi} ${steadyLine(BRIEFING.upcoming, seed, { title: u.title, when: days === 1 ? 'tomorrow' : `in ${days} days` })}`;
  }
  return `${hi} ${steadyLine(BRIEFING.empty, seed)}`;
}
