'use client';

import { forwardRef } from 'react';
import type { TaskRow } from '@/lib/types';
import type { TodayGroups } from '@/lib/evelyn';
import QuickAdd from './QuickAdd';
import TaskItem from './TaskItem';

type Props = {
  groups: TodayGroups | null;
  onToggle: (t: TaskRow) => void;
  onOpen: (id: string) => void;
  onAdd: (text: string) => Promise<boolean>;
  /** Lighter look for the minimal layout: no glass card, no done list. */
  minimal?: boolean;
};

const TodayPanel = forwardRef<HTMLInputElement, Props>(function TodayPanel({ groups, onToggle, onOpen, onAdd, minimal = false }, ref) {
  const g = groups;
  const total = g ? g.overdue.length + g.today.length + g.doneToday.length : 0;
  const nothingToday = g && g.overdue.length + g.today.length === 0;

  return (
    <section className={minimal ? 'panel min-panel' : 'glass panel'} aria-labelledby="today-title">
      <div className="panel-head">
        <h2 id="today-title" className="panel-title">Today</h2>
        {g && <span className="panel-sub">{g.doneToday.length} of {total} done</span>}
      </div>
      <QuickAdd ref={ref} onAdd={onAdd} />
      <div className="task-scroll">
        {!g ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 10 }}>
            {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 40 }} />)}
          </div>
        ) : (
          <>
            {g.overdue.length > 0 && (
              <>
                <div className="group-label late">Slipped · {g.overdue.length}</div>
                {g.overdue.map((t) => <TaskItem key={t.id} t={t} late onToggle={onToggle} onOpen={onOpen} />)}
              </>
            )}
            {g.today.length > 0 && (
              <>
                <div className="group-label lamp">Due today · {g.today.length}</div>
                {g.today.map((t) => <TaskItem key={t.id} t={t} onToggle={onToggle} onOpen={onOpen} />)}
              </>
            )}
            {nothingToday && g.upcoming.length > 0 && (
              <>
                <div className="group-label">Coming up</div>
                {g.upcoming.slice(0, 4).map((t) => <TaskItem key={t.id} t={t} onToggle={onToggle} onOpen={onOpen} />)}
              </>
            )}
            {nothingToday && g.undated.length > 0 && (
              <>
                <div className="group-label">Whenever</div>
                {g.undated.slice(0, 4).map((t) => <TaskItem key={t.id} t={t} onToggle={onToggle} onOpen={onOpen} />)}
              </>
            )}
            {g.doneToday.length > 0 && !minimal && (
              <>
                <div className="group-label">Done today · {g.doneToday.length}</div>
                {g.doneToday.map((t) => <TaskItem key={t.id} t={t} onToggle={onToggle} onOpen={onOpen} />)}
              </>
            )}
            {nothingToday && !g.upcoming.length && !g.undated.length && !g.doneToday.length && (
              <div className="empty"><b>A quiet day.</b>Add something above, or message Evelyn on Telegram.</div>
            )}
          </>
        )}
      </div>
    </section>
  );
});

export default TodayPanel;
