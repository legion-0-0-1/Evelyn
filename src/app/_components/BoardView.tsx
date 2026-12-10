'use client';

import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { TaskRow } from '@/lib/types';
import { parseTags } from '@/lib/fmt';
import { fmtWhen, istDay, dayDiff } from '@/lib/time';
import QuickAdd from './QuickAdd';

const COLS: { key: TaskRow['status']; label: string; color: string }[] = [
  { key: 'todo', label: 'To do', color: 'var(--moon)' },
  { key: 'in-progress', label: 'In progress', color: 'var(--lamp)' },
  { key: 'done', label: 'Done', color: 'var(--sage)' },
];

type Props = {
  tasks: TaskRow[] | null;
  onMove: (t: TaskRow, status: TaskRow['status']) => void;
  onOpen: (id: string) => void;
  onAdd: (text: string) => Promise<boolean>;
};

export default function BoardView({ tasks, onMove, onOpen, onAdd }: Props) {
  const [q, setQ] = useState('');
  const [tag, setTag] = useState('');
  const [prio, setPrio] = useState('');
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);

  const allTags = useMemo(() => {
    const s = new Set<string>();
    for (const t of tasks ?? []) parseTags(t.tags).forEach((x) => s.add(x));
    return Array.from(s).sort();
  }, [tasks]);

  const today = istDay(new Date());
  const shown = (tasks ?? []).filter((t) => {
    if (q && !`${t.title} ${t.description}`.toLowerCase().includes(q.toLowerCase())) return false;
    if (tag && !parseTags(t.tags).includes(tag)) return false;
    if (prio && t.priority !== prio) return false;
    // keep Done readable: only the last 14 days
    if (t.status === 'done' && t.completed_at && dayDiff(istDay(t.completed_at), today) > 14) return false;
    return true;
  });

  function drop(status: TaskRow['status']) {
    const t = shown.find((x) => x.id === dragId);
    setDragId(null);
    setOver(null);
    if (t && t.status !== status) onMove(t, status);
  }

  return (
    <div className="view">
      <div className="glass filters">
        <div className="search">
          <Search size={14} />
          <label htmlFor="board-search" className="sr-only">Search tasks</label>
          <input id="board-search" className="input" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <label htmlFor="board-prio" className="sr-only">Priority</label>
        <select id="board-prio" className="input" value={prio} onChange={(e) => setPrio(e.target.value)}>
          <option value="">Any priority</option>
          <option value="high">High</option>
          <option value="med">Medium</option>
          <option value="low">Low</option>
        </select>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button className={`chip ${!tag ? 'chip-moon' : ''}`} onClick={() => setTag('')}>All tags</button>
          {allTags.map((t) => (
            <button key={t} className={`chip ${tag === t ? 'chip-moon' : ''}`} onClick={() => setTag(tag === t ? '' : t)}>#{t}</button>
          ))}
        </div>
        <div style={{ flex: '1 1 320px', minWidth: 260 }}>
          <QuickAdd onAdd={onAdd} placeholder="New task… (lands in To do)" />
        </div>
      </div>

      <div className="board">
        {COLS.map((c) => {
          const items = shown
            .filter((t) => t.status === c.key)
            .sort((a, b) => c.key === 'done'
              ? (b.completed_at || '').localeCompare(a.completed_at || '')
              : (a.deadline || 'z').localeCompare(b.deadline || 'z'));
          return (
            <section
              key={c.key}
              className={`glass column ${over === c.key ? 'drop' : ''}`}
              aria-label={c.label}
              onDragOver={(e) => { e.preventDefault(); setOver(c.key); }}
              onDragLeave={() => setOver((o) => (o === c.key ? null : o))}
              onDrop={() => drop(c.key)}
            >
              <div className="column-head">
                <span className="column-dot" style={{ background: c.color }} />
                <span className="column-name">{c.label}</span>
                <span className="column-count">{items.length}</span>
              </div>
              {!tasks && [0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 86 }} />)}
              {items.map((t) => {
                const late = t.status !== 'done' && t.deadline && dayDiff(today, istDay(t.deadline)) < 0;
                return (
                  <button
                    key={t.id}
                    className={`card ${dragId === t.id ? 'dragging' : ''} ${t.status === 'done' ? 'is-done' : ''}`}
                    draggable
                    onDragStart={(e) => { setDragId(t.id); e.dataTransfer.effectAllowed = 'move'; }}
                    onDragEnd={() => { setDragId(null); setOver(null); }}
                    onClick={() => onOpen(t.id)}
                  >
                    <span className="card-title">{t.title}</span>
                    {t.subtaskTotal > 0 && (
                      <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span className="bar"><span style={{ width: `${(t.subtaskDone / t.subtaskTotal) * 100}%` }} /></span>
                        <span style={{ fontSize: 12, color: 'var(--text-2)' }}>{t.subtaskDone}/{t.subtaskTotal}</span>
                      </span>
                    )}
                    <span className="card-meta">
                      {t.deadline && t.status !== 'done' && (
                        <span className={`chip ${late ? 'chip-late' : 'chip-lamp'}`}>{fmtWhen(t.deadline)}</span>
                      )}
                      {parseTags(t.tags).map((x) => <span key={x} className="chip">#{x}</span>)}
                      {t.priority !== 'med' && t.status !== 'done' && (
                        <span className="chip" style={{ gap: 6 }}><span className={`prio prio-${t.priority}`} />{t.priority === 'high' ? 'High' : 'Low'}</span>
                      )}
                    </span>
                  </button>
                );
              })}
              {tasks && items.length === 0 && (
                <div className="empty" style={{ fontSize: 13 }}>Drop a card here</div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
