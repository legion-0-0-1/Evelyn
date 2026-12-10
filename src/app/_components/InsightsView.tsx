'use client';

import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, CartesianGrid } from 'recharts';
import type { Stats, TaskRow } from '@/lib/types';
import { parseTags } from '@/lib/fmt';

const PRIO = [
  { key: 'high', label: 'High', color: '#f4a29a' },
  { key: 'med', label: 'Medium', color: '#f2c18a' },
  { key: 'low', label: 'Low', color: '#7d8aa0' },
];

const tooltip = {
  contentStyle: { background: 'rgba(14,18,28,0.92)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, fontSize: 13, color: '#eef2f7' },
  labelStyle: { color: '#c8d2de', fontSize: 12 },
};

type Props = { stats: Stats | null; trend: { date: string; count: number }[] | null; tasks: TaskRow[] | null };

export default function InsightsView({ stats, trend, tasks }: Props) {
  const active = (tasks ?? []).filter((t) => t.status !== 'done');
  const prio = PRIO.map((p) => ({ ...p, value: active.filter((t) => t.priority === p.key).length })).filter((p) => p.value);

  const tagCounts = new Map<string, number>();
  for (const t of active) for (const tag of parseTags(t.tags)) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
  const tags = Array.from(tagCounts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const maxTag = tags[0]?.[1] ?? 1;

  const tiles = stats
    ? [
        { label: 'Active', value: stats.active },
        { label: 'Slipped', value: stats.overdue, color: stats.overdue ? 'var(--late)' : undefined },
        { label: 'Due this week', value: stats.dueThisWeek },
        { label: 'Done this week', value: stats.completedThisWeek, color: 'var(--moon)' },
        { label: 'Done in 30 days', value: stats.completedThisMonth },
        { label: 'Day streak', value: stats.streak, color: 'var(--lamp)' },
      ]
    : null;

  return (
    <div className="view">
      <div className="stats">
        {tiles
          ? tiles.map((s) => (
              <div key={s.label} className="glass stat">
                <span className="stat-value" style={{ color: s.color }}>{s.value}</span>
                <span className="stat-label">{s.label}</span>
              </div>
            ))
          : Array.from({ length: 6 }, (_, i) => <div key={i} className="glass stat"><div className="skeleton" style={{ height: 54 }} /></div>)}
      </div>

      <div className="charts">
        <section className="glass chart">
          <h2 className="chart-title">Completed · last 30 days</h2>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={trend ?? []} margin={{ left: -18, right: 6, top: 6 }}>
              <defs>
                <linearGradient id="moonFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#a8dcef" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="#a8dcef" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="date" stroke="#98a4b3" fontSize={11} tickFormatter={(v: string) => v.slice(8)} interval={4} axisLine={false} tickLine={false} />
              <YAxis stroke="#98a4b3" fontSize={11} allowDecimals={false} axisLine={false} tickLine={false} />
              <Tooltip {...tooltip} cursor={{ stroke: 'rgba(255,255,255,0.2)' }} />
              <Area type="monotone" dataKey="count" name="Completed" stroke="#a8dcef" strokeWidth={2} fill="url(#moonFill)" />
            </AreaChart>
          </ResponsiveContainer>
        </section>

        <section className="glass chart">
          <h2 className="chart-title">Open tasks by priority</h2>
          {prio.length === 0 ? (
            <div className="empty">Nothing open.</div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={150}>
                <PieChart>
                  <Pie data={prio} dataKey="value" nameKey="label" innerRadius={44} outerRadius={68} stroke="none" paddingAngle={3}>
                    {prio.map((p) => <Cell key={p.key} fill={p.color} />)}
                  </Pie>
                  <Tooltip {...tooltip} />
                </PieChart>
              </ResponsiveContainer>
              <div className="legend">
                {prio.map((p) => (
                  <div key={p.key} className="legend-row"><span className="prio" style={{ background: p.color }} />{p.label}<b>{p.value}</b></div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      {tags.length > 0 && (
        <section className="glass chart">
          <h2 className="chart-title">Where your open work sits</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {tags.map(([tag, n]) => (
              <div key={tag} style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <span style={{ width: 120, fontSize: 14 }}>#{tag}</span>
                <span className="bar" style={{ height: 8 }}><span style={{ width: `${(n / maxTag) * 100}%`, background: 'var(--moon)' }} /></span>
                <span style={{ width: 28, textAlign: 'right', color: 'var(--text-2)' }}>{n}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
