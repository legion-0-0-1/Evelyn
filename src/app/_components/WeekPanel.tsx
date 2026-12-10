'use client';

import type { Stats } from '@/lib/types';
import { istDay, dayDiff } from '@/lib/time';

const DOW = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** Monday–Sunday of the current week, coloured by how much got done each day. */
export default function WeekPanel({ trend, stats }: { trend: { date: string; count: number }[] | null; stats: Stats | null }) {
  const today = istDay(new Date());
  const dow = (new Date(today + 'T00:00:00Z').getUTCDay() + 6) % 7; // 0 = Monday
  const counts = new Map((trend ?? []).map((d) => [d.date, d.count]));

  const days = DOW.map((label, i) => {
    const key = new Date(Date.parse(today + 'T00:00:00Z') + (i - dow) * 86400000).toISOString().slice(0, 10);
    const future = dayDiff(today, key) > 0;
    const n = counts.get(key) ?? 0;
    return { label, key, future, n, isToday: i === dow };
  });

  return (
    <section className="glass week" aria-label="This week">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <span style={{ fontSize: 16, fontWeight: 500 }}>This week</span>
        <span className="panel-sub">
          {stats ? `${stats.completedThisWeek} done · ${stats.streak}-day streak` : '…'}
        </span>
      </div>
      <div className="week-days">
        {days.map((d) => (
          <div key={d.key} className="week-day">
            <span
              className={`week-cell ${d.isToday ? 'today' : ''}`}
              style={{ background: d.future ? 'rgba(255,255,255,0.04)' : `rgba(168,220,239,${0.1 + Math.min(d.n, 5) * 0.1})` }}
              title={`${d.key}: ${d.n} completed`}
            >
              {d.future ? '' : d.n}
            </span>
            <span>{d.label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
