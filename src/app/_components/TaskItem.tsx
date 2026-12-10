'use client';

import { Check, Repeat2 } from 'lucide-react';
import type { TaskRow } from '@/lib/types';
import { fmtWhen, fmtTime } from '@/lib/time';
import { parseTags } from '@/lib/fmt';

type Props = {
  t: TaskRow;
  late?: boolean;
  onToggle: (t: TaskRow) => void;
  onOpen: (id: string) => void;
};

export default function TaskItem({ t, late, onToggle, onOpen }: Props) {
  const done = t.status === 'done';
  const when = done ? (t.completed_at ? fmtTime(t.completed_at) : '') : fmtWhen(t.deadline);
  const tags = parseTags(t.tags);
  return (
    <div className={`task ${done ? 'is-done' : ''}`}>
      <button
        className={`check ${done ? 'done' : late ? 'late' : ''}`}
        onClick={() => onToggle(t)}
        aria-label={done ? `Mark “${t.title}” not done` : `Complete “${t.title}”`}
      >
        {done && <Check size={13} strokeWidth={3} />}
      </button>
      <button className="task-main" onClick={() => onOpen(t.id)}>
        <span className="task-title">{t.title}</span>
        {(tags.length > 0 || t.subtaskTotal > 0 || t.recurrence) && !done && (
          <span className="task-meta">
            {t.subtaskTotal > 0 && <span>{t.subtaskDone}/{t.subtaskTotal} steps</span>}
            {t.recurrence && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}><Repeat2 size={11} />{t.recurrence}</span>}
            {tags.slice(0, 2).map((tag) => <span key={tag}>#{tag}</span>)}
          </span>
        )}
      </button>
      {t.priority === 'high' && !done && <span className="prio prio-high" title="High priority" />}
      <span className={`task-when ${late && !done ? 'late' : ''}`}>{when}</span>
    </div>
  );
}
