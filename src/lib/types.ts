export type Task = {
  id: string;
  title: string;
  description: string;
  deadline: string;
  priority: 'low' | 'med' | 'high';
  status: 'todo' | 'in-progress' | 'done';
  progress: string;
  created_at: string;
  completed_at: string;
  recurrence: string;
  deadline_display: string;
  created_display: string;
  completed_display: string;
  tags: string;
};

/** A task as the dashboard receives it, with its subtask summary. */
export type TaskRow = Task & { subtaskTotal: number; subtaskDone: number };

export type Subtask = {
  task_id: string;
  order: number;
  text: string;
  done: boolean;
};

export type Stats = {
  total: number;
  active: number;
  done: number;
  overdue: number;
  dueToday: number;
  dueThisWeek: number;
  completedThisWeek: number;
  completedThisMonth: number;
  completionRate: number;
  streak: number;
};

export type CalendarData = {
  days: Record<string, { completed: number; tasks: (Task & { _kind: 'completed' | 'created' })[] }>;
  trend: { date: string; count: number }[];
  priorityCounts: Record<string, number>;
};
