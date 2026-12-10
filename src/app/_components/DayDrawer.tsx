'use client';

import { useEffect } from 'react';
import { X } from 'lucide-react';
import type { CalendarData, TaskRow } from '@/lib/types';
import { fmtTime } from '@/lib/time';

type Props = {
  date: string;
  done: CalendarData['days'][string]['tasks'];
  due: TaskRow[];
  onClose: () => void;
  onOpen: (id: string) => void;
};

export default function DayDrawer({ date, done, due, onClose, onOpen }: Props) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [onClose]);

  const pretty = new Date(date + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const completed = done.filter((t) => t._kind === 'completed');
  const created = done.filter((t) => t._kind === 'created');

  const Item = ({ id, title, meta }: { id: string; title: string; meta: string }) => (
    <button className="task" style={{ width: '100%', border: 'none', background: 'none', color: 'inherit', textAlign: 'left' }} onClick={() => onOpen(id)}>
      <span className="task-main"><span className="task-title">{title}</span></span>
      <span className="task-when">{meta}</span>
    </button>
  );

  return (
    <div className="overlay" onClick={onClose}>
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={pretty} onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <h2 className="drawer-title" style={{ cursor: 'default' }}>{pretty}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        {due.length > 0 && (
          <div className="field">
            <span className="field-label">Due · {due.length}</span>
            {due.map((t) => <Item key={t.id} id={t.id} title={t.title} meta={fmtTime(t.deadline)} />)}
          </div>
        )}
        {completed.length > 0 && (
          <div className="field">
            <span className="field-label">Completed · {completed.length}</span>
            {completed.map((t) => <Item key={`c${t.id}`} id={t.id} title={t.title} meta={t.completed_at ? fmtTime(t.completed_at) : ''} />)}
          </div>
        )}
        {created.length > 0 && (
          <div className="field">
            <span className="field-label">Added · {created.length}</span>
            {created.map((t) => <Item key={`n${t.id}`} id={t.id} title={t.title} meta={fmtTime(t.created_at)} />)}
          </div>
        )}
        {!due.length && !done.length && <div className="empty"><b>Nothing on this day.</b></div>}
      </aside>
    </div>
  );
}
