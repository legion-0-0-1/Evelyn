'use client';

import { useEffect, useRef, useState } from 'react';
import { X, Check, Trash2, Plus, Repeat2 } from 'lucide-react';
import type { Subtask, Task } from '@/lib/types';
import { parseTags } from '@/lib/fmt';
import { parseQuickAdd } from '@/lib/parse';
import { fmtWhen } from '@/lib/time';

type Props = { taskId: string; onClose: () => void; onChanged: () => void };

type Field = 'title' | 'description' | 'deadline' | 'progress' | 'tags';

const PRIOS: { key: Task['priority']; label: string }[] = [
  { key: 'high', label: 'High' },
  { key: 'med', label: 'Medium' },
  { key: 'low', label: 'Low' },
];
const STATUSES: { key: Task['status']; label: string }[] = [
  { key: 'todo', label: 'To do' },
  { key: 'in-progress', label: 'In progress' },
  { key: 'done', label: 'Done' },
];

function fmtFull(iso: string) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
}

export default function TaskDrawer({ taskId, onClose, onChanged }: Props) {
  const [task, setTask] = useState<Task | null>(null);
  const [subs, setSubs] = useState<Subtask[]>([]);
  const [editing, setEditing] = useState<Field | null>(null);
  const [draft, setDraft] = useState('');
  const [newSub, setNewSub] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const panel = useRef<HTMLElement>(null);

  async function refresh() {
    const [t, s] = await Promise.all([
      fetch(`/api/tasks/${taskId}`).then((r) => r.json()),
      fetch(`/api/subtasks?task_id=${taskId}`).then((r) => r.json()),
    ]);
    setTask(t.task ?? null);
    setSubs(s.subtasks ?? []);
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId]);

  useEffect(() => {
    panel.current?.focus();
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (editing) setEditing(null);
      else onClose();
    };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [editing, onClose]);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError('');
    try {
      await fn();
      await refresh();
      onChanged();
    } catch {
      setError('That didn’t save. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  const patch = (body: Partial<Task>) =>
    run(() => fetch(`/api/tasks/${taskId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => { if (!r.ok) throw new Error(); }));

  function start(field: Field) {
    if (!task) return;
    setEditing(field);
    setDraft(field === 'deadline' ? '' : String(task[field] ?? ''));
  }

  async function save() {
    if (!editing || !task) return;
    let value = draft.trim();
    if (editing === 'deadline') {
      if (!value) { setEditing(null); return; }
      const parsed = parseQuickAdd(value).deadline || (isNaN(Date.parse(value)) ? '' : new Date(value).toISOString());
      if (!parsed) { setError('I couldn’t read that date. Try “fri 4pm” or “12 dec 9am”.'); return; }
      value = parsed;
    }
    if (editing === 'title' && !value) { setEditing(null); return; }
    const field = editing;
    setEditing(null);
    if (value !== String(task[field] ?? '')) await patch({ [field]: value });
  }

  const deadlinePreview = editing === 'deadline' && draft.trim() ? parseQuickAdd(draft).deadline : '';

  function Editor({ multiline, placeholder }: { multiline?: boolean; placeholder?: string }) {
    const common = {
      className: 'input',
      autoFocus: true,
      value: draft,
      placeholder,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setDraft(e.target.value),
      onBlur: save,
      onKeyDown: (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && (!multiline || e.metaKey || e.ctrlKey)) { e.preventDefault(); save(); }
      },
    };
    return multiline ? <textarea {...common} /> : <input {...common} />;
  }

  return (
    <div className="overlay" onClick={onClose}>
      <aside ref={panel} tabIndex={-1} className="drawer" role="dialog" aria-modal="true" aria-label="Task" onClick={(e) => e.stopPropagation()} style={{ outline: 'none' }}>
        {!task ? (
          <>
            <div className="skeleton" style={{ height: 32, width: '70%' }} />
            <div className="skeleton" style={{ height: 120 }} />
          </>
        ) : (
          <>
            <div className="drawer-head">
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="drawer-id">
                  #{task.id}
                  {task.recurrence && <span style={{ marginLeft: 10, display: 'inline-flex', gap: 4, alignItems: 'center' }}><Repeat2 size={12} />{task.recurrence}</span>}
                </div>
                {editing === 'title' ? (
                  <div style={{ marginTop: 6 }}>{Editor({})}</div>
                ) : (
                  <button className="drawer-title" onClick={() => start('title')} style={task.status === 'done' ? { textDecoration: 'line-through', color: 'var(--text-2)' } : undefined}>
                    {task.title}
                  </button>
                )}
              </div>
              <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
            </div>

            {error && <div className="chip chip-late" style={{ padding: '8px 12px', borderRadius: 12, whiteSpace: 'normal' }}>{error}</div>}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div className="field">
                <span className="field-label">Status</span>
                <div className="seg">
                  {STATUSES.map((s) => (
                    <button
                      key={s.key}
                      aria-pressed={task.status === s.key}
                      disabled={busy}
                      onClick={() => {
                        if (task.status === s.key) return;
                        if (s.key === 'done') run(() => fetch(`/api/tasks/${taskId}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'complete' }) }));
                        else patch(task.status === 'done' ? { status: s.key, completed_at: '' } : { status: s.key });
                      }}
                    >{s.label}</button>
                  ))}
                </div>
              </div>
              <div className="field">
                <span className="field-label">Priority</span>
                <div className="seg">
                  {PRIOS.map((p) => (
                    <button key={p.key} aria-pressed={task.priority === p.key} disabled={busy} onClick={() => task.priority !== p.key && patch({ priority: p.key })}>
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="field-grid">
              <div className="field">
                <span className="field-label">Due</span>
                {editing === 'deadline' ? (
                  <>
                    {Editor({ placeholder: 'fri 4pm, tomorrow 9am…' })}
                    <span style={{ fontSize: 12, color: 'var(--text-2)' }}>{deadlinePreview ? `→ ${fmtFull(deadlinePreview)}` : 'Type a date in plain words'}</span>
                  </>
                ) : (
                  <button className="field-value" onClick={() => start('deadline')}>
                    {task.deadline ? <>{fmtFull(task.deadline)} <span style={{ color: 'var(--text-3)' }}>· {fmtWhen(task.deadline)}</span></> : <span style={{ color: 'var(--text-3)' }}>No date — add one</span>}
                  </button>
                )}
              </div>
              <div className="field">
                <span className="field-label">Tags</span>
                {editing === 'tags' ? Editor({ placeholder: 'work, home' }) : (
                  <button className="field-value" onClick={() => start('tags')}>
                    {parseTags(task.tags).length ? (
                      <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{parseTags(task.tags).map((t) => <span key={t} className="chip">#{t}</span>)}</span>
                    ) : <span style={{ color: 'var(--text-3)' }}>Add tags</span>}
                  </button>
                )}
              </div>
            </div>

            <div className="field">
              <span className="field-label">Notes</span>
              {editing === 'description' ? Editor({ multiline: true, placeholder: 'Anything worth remembering… (Ctrl+Enter to save)' }) : (
                <button className="field-value" onClick={() => start('description')} style={{ whiteSpace: 'pre-wrap' }}>
                  {task.description || <span style={{ color: 'var(--text-3)' }}>Add notes</span>}
                </button>
              )}
            </div>

            <div className="field">
              <span className="field-label">Progress note</span>
              {editing === 'progress' ? Editor({ placeholder: 'e.g. waiting on client' }) : (
                <button className="field-value" onClick={() => start('progress')}>
                  {task.progress || <span style={{ color: 'var(--text-3)' }}>Add a progress note</span>}
                </button>
              )}
            </div>

            <div className="field">
              <span className="field-label">Steps · {subs.filter((s) => s.done).length}/{subs.length}</span>
              {subs.length > 0 && (
                <span className="bar" style={{ marginBottom: 6 }}><span style={{ width: `${(subs.filter((s) => s.done).length / subs.length) * 100}%` }} /></span>
              )}
              {subs.map((s) => (
                <div key={s.order} className="sub-row">
                  <button
                    className={`check ${s.done ? 'done' : ''}`}
                    aria-label={s.done ? `Mark “${s.text}” not done` : `Complete “${s.text}”`}
                    disabled={busy}
                    onClick={() => run(() => fetch('/api/subtasks', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ task_id: taskId, order: s.order, done: !s.done }) }))}
                  >{s.done && <Check size={13} strokeWidth={3} />}</button>
                  <span style={{ flex: 1, fontSize: 14.5, color: s.done ? 'var(--text-3)' : undefined, textDecoration: s.done ? 'line-through' : undefined }}>{s.text}</span>
                  <button
                    className="icon-btn del"
                    aria-label={`Delete step “${s.text}”`}
                    disabled={busy}
                    onClick={() => run(() => fetch('/api/subtasks', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ task_id: taskId, order: s.order }) }))}
                  ><Trash2 size={14} /></button>
                </div>
              ))}
              <form
                className="quick-row"
                style={{ height: 42, marginTop: 4 }}
                onSubmit={(e) => {
                  e.preventDefault();
                  const text = newSub.trim();
                  if (!text) return;
                  setNewSub('');
                  run(() => fetch('/api/subtasks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ task_id: taskId, text }) }));
                }}
              >
                <Plus size={15} color="var(--moon)" aria-hidden="true" />
                <label htmlFor="new-step" className="sr-only">Add a step</label>
                <input id="new-step" value={newSub} onChange={(e) => setNewSub(e.target.value)} placeholder="Add a step" />
              </form>
            </div>

            <div style={{ fontSize: 12.5, color: 'var(--text-3)' }}>
              Added {fmtFull(task.created_at)}{task.completed_at ? ` · done ${fmtFull(task.completed_at)}` : ''}
            </div>

            <div className="drawer-foot">
              {task.status !== 'done' && (
                <button className="btn btn-moon" disabled={busy} onClick={() => run(() => fetch(`/api/tasks/${taskId}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'complete' }) })).then(onClose)}>
                  <Check size={15} />{task.recurrence ? 'Done for now' : 'Mark done'}
                </button>
              )}
              <span style={{ flex: 1 }} />
              {confirmDelete ? (
                <>
                  <span style={{ alignSelf: 'center', fontSize: 13, color: 'var(--text-2)' }}>Delete for good?</span>
                  <button className="btn btn-ghost" onClick={() => setConfirmDelete(false)}>Keep it</button>
                  <button
                    className="btn btn-danger"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      await fetch(`/api/tasks/${taskId}`, { method: 'DELETE' });
                      onChanged();
                      onClose();
                    }}
                  ><Trash2 size={14} />Delete</button>
                </>
              ) : (
                <button className="btn btn-ghost" onClick={() => setConfirmDelete(true)}><Trash2 size={14} />Delete</button>
              )}
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
