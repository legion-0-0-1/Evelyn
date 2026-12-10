import { NextRequest, NextResponse } from 'next/server';
import { getTasks, taskTags, getAllSubtasks, addTask } from '@/lib/sheets';
import { parseQuickAdd } from '@/lib/parse';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const status = url.searchParams.get('status') ?? 'all'; // all | active | done | overdue
  const priority = url.searchParams.get('priority') ?? '';
  const tag = url.searchParams.get('tag') ?? '';
  const q = (url.searchParams.get('q') ?? '').toLowerCase();
  const from = url.searchParams.get('from') ?? '';
  const to = url.searchParams.get('to') ?? '';

  const [all, subs] = await Promise.all([getTasks(), getAllSubtasks()]);
  const now = new Date().toISOString();
  const today = now.slice(0, 10);

  let filtered = all;

  if (status === 'active') filtered = filtered.filter((t) => t.status !== 'done');
  else if (status === 'done') filtered = filtered.filter((t) => t.status === 'done');
  else if (status === 'overdue')
    filtered = filtered.filter(
      (t) => t.status !== 'done' && t.deadline && t.deadline < now && !t.deadline.startsWith(today)
    );

  if (priority) filtered = filtered.filter((t) => t.priority === priority);
  if (tag) filtered = filtered.filter((t) => taskTags(t).includes(tag));
  if (q) filtered = filtered.filter((t) => t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q));
  if (from) filtered = filtered.filter((t) => (t.deadline || '') >= from);
  if (to) filtered = filtered.filter((t) => (t.deadline || '') <= to + 'T23:59:59.999Z');

  const withSubs = filtered.map((t) => {
    const mine = subs.filter((s) => s.task_id === String(t.id));
    return { ...t, subtaskTotal: mine.length, subtaskDone: mine.filter((s) => s.done).length };
  });

  return NextResponse.json({ tasks: withSubs });
}

/** Create a task from one line of text, e.g. { text: "call bank fri 4pm !high #finance" }. */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text) return NextResponse.json({ error: 'text required' }, { status: 400 });

  const parsed = parseQuickAdd(text);
  if (!parsed.title) return NextResponse.json({ error: 'title required' }, { status: 400 });

  const task = await addTask({
    title: parsed.title,
    deadline: parsed.deadline,
    priority: parsed.priority,
    tags: parsed.tags,
  });
  return NextResponse.json({ task: { ...task, subtaskTotal: 0, subtaskDone: 0 } });
}
