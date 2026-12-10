'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { TaskRow, CalendarData } from '@/lib/types';
import { istDay } from '@/lib/time';

type Props = {
  tasks: TaskRow[] | null;
  onDay: (date: string, items: { done: CalendarData['days'][string]['tasks']; due: TaskRow[] }) => void;
};

/** Month grid: completions as a moonlit heat, deadlines as lamp dots. */
export default function CalendarView({ tasks, onDay }: Props) {
  const todayKey = istDay(new Date());
  const [ym, setYm] = useState(todayKey.slice(0, 7));
  const [data, setData] = useState<CalendarData['days'] | null>(null);

  useEffect(() => {
    setData(null);
    fetch(`/api/calendar?month=${ym}`).then((r) => r.json()).then((d) => setData(d.days ?? {})).catch(() => setData({}));
  }, [ym]);

  const [y, m] = ym.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const offset = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const shift = (d: number) => {
    const n = new Date(Date.UTC(y, m - 1 + d, 1));
    setYm(`${n.getUTCFullYear()}-${String(n.getUTCMonth() + 1).padStart(2, '0')}`);
  };

  const dueBy = new Map<string, TaskRow[]>();
  for (const t of tasks ?? []) {
    if (!t.deadline || t.status === 'done') continue;
    const k = istDay(t.deadline);
    dueBy.set(k, [...(dueBy.get(k) ?? []), t]);
  }

  const label = first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const monthDone = data ? Object.values(data).reduce((a, b) => a + b.completed, 0) : 0;

  return (
    <div className="view">
      <section className="glass cal" aria-label={label}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
          <h2 className="view-title" style={{ fontSize: 28 }}>{label}</h2>
          <span className="panel-sub">{data ? `${monthDone} completed` : '…'}</span>
          <span className="view-spacer" />
          <button className="icon-btn" onClick={() => shift(-1)} aria-label="Previous month"><ChevronLeft size={18} /></button>
          <button className="btn btn-sm" onClick={() => setYm(todayKey.slice(0, 7))}>This month</button>
          <button className="icon-btn" onClick={() => shift(1)} aria-label="Next month"><ChevronRight size={18} /></button>
        </div>
        <div className="cal-grid">
          {['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].map((d) => <div key={d} className="cal-dow">{d}</div>)}
          {Array.from({ length: offset }, (_, i) => <div key={`e${i}`} />)}
          {Array.from({ length: days }, (_, i) => {
            const key = `${ym}-${String(i + 1).padStart(2, '0')}`;
            const done = data?.[key]?.completed ?? 0;
            const due = dueBy.get(key) ?? [];
            return (
              <button
                key={key}
                className={`cal-day ${key === todayKey ? 'today' : ''}`}
                style={{ background: done ? `rgba(168,220,239,${0.08 + Math.min(done, 6) * 0.07})` : undefined }}
                onClick={() => onDay(key, { done: data?.[key]?.tasks ?? [], due })}
                aria-label={`${key}: ${done} completed, ${due.length} due`}
              >
                <span className="cal-num">{i + 1}</span>
                {done > 0 && <span style={{ fontSize: 12, color: 'var(--moon)' }}>{done} done</span>}
                {due.length > 0 && (
                  <span className="cal-dots" aria-hidden="true">
                    {due.slice(0, 6).map((t) => <span key={t.id} className="cal-dot" style={t.priority === 'high' ? { background: 'var(--late)' } : undefined} />)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div style={{ display: 'flex', gap: 18, marginTop: 16, fontSize: 12.5, color: 'var(--text-2)' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span style={{ width: 12, height: 12, borderRadius: 4, background: 'rgba(168,220,239,0.4)' }} />completed</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span className="cal-dot" />due</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span className="cal-dot" style={{ background: 'var(--late)' }} />due, high priority</span>
        </div>
      </section>
    </div>
  );
}
