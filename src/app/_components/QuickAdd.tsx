'use client';

import { forwardRef, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { parseQuickAdd } from '@/lib/parse';
import { fmtWhen } from '@/lib/time';

type Props = { onAdd: (text: string) => Promise<boolean>; placeholder?: string };

/** One line in, one task out: "call bank fri 4pm !high #finance". Shows what it understood before you press Enter. */
const QuickAdd = forwardRef<HTMLInputElement, Props>(function QuickAdd({ onAdd, placeholder }, ref) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const preview = useMemo(() => (text.trim().length > 2 ? parseQuickAdd(text) : null), [text]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    const ok = await onAdd(text.trim());
    setBusy(false);
    if (ok) setText('');
  }

  return (
    <form className="quick" onSubmit={submit}>
      <div className="quick-row">
        <Plus size={16} color="var(--moon)" aria-hidden="true" />
        <label htmlFor="quick-add" className="sr-only">Add a task</label>
        <input
          id="quick-add"
          ref={ref}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Escape') { setText(''); e.currentTarget.blur(); } }}
          placeholder={placeholder ?? 'Add a task… e.g. call bank fri 4pm !high #finance'}
          autoComplete="off"
        />
        {text ? (
          <button type="submit" className="btn btn-moon btn-sm" disabled={busy}>{busy ? 'Adding…' : 'Add'}</button>
        ) : (
          <span className="kbd" aria-hidden="true">N</span>
        )}
      </div>
      {preview && (
        <div className="quick-preview">
          <span>Understood as</span>
          <span className="chip">{preview.title || '…'}</span>
          {preview.deadline && <span className="chip chip-moon">{fmtWhen(preview.deadline)}</span>}
          {preview.priority !== 'med' && (
            <span className={`chip ${preview.priority === 'high' ? 'chip-late' : ''}`}>{preview.priority === 'high' ? 'High' : 'Low'}</span>
          )}
          {preview.tags.map((t) => <span key={t} className="chip">#{t}</span>)}
        </div>
      )}
    </form>
  );
});

export default QuickAdd;
