import { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { AssignmentRecord, MemberRecord, TaskPriority, TaskRecord, TaskStatus } from '../types';
import { formatShortDate, getDeadlineUrgency, getTodayIso } from '../utils/dates';

interface ChecklistViewProps {
  assignment: AssignmentRecord;
  tasks: TaskRecord[];
  members: MemberRecord[];
  initialMemberFilter?: string;
  onStatusChange: (taskId: string, status: TaskStatus) => Promise<void>;
  onAssign: (taskId: string, assigneeId: string) => Promise<void>;
  onDateChange: (taskId: string, startDate: string, dueDate: string) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onAddTask: (draft: {
    title: string;
    phase: string;
    plainExplanation: string;
    rubricCriterion: string;
    deliverable: string;
    priority: TaskPriority;
    estimatedHours: number;
    startDate: string;
    dueDate: string;
    assigneeId: string;
  }) => Promise<void>;
  onSelectTask: (task: TaskRecord) => void;
}

export function ChecklistView({
  assignment,
  tasks,
  members,
  initialMemberFilter = 'all',
  onStatusChange,
  onAssign,
  onDateChange,
  onDeleteTask,
  onAddTask,
  onSelectTask,
}: ChecklistViewProps) {
  const todayIso = getTodayIso();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');
  const [memberFilter, setMemberFilter] = useState(initialMemberFilter);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [showAddForm, setShowAddForm] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newPhase, setNewPhase] = useState('Planning');
  const [newDue, setNewDue] = useState(assignment.finalDeadline || todayIso);
  const [newStart, setNewStart] = useState(todayIso);
  const [newHours, setNewHours] = useState('2');
  const [newAssignee, setNewAssignee] = useState('');
  const [newNote, setNewNote] = useState('');
  const [savingNew, setSavingNew] = useState(false);

  const stats = useMemo(() => {
    const total = tasks.length;
    const done = tasks.filter((t) => t.status === 'done').length;
    const dueSoon = tasks.filter((t) => {
      const u = getDeadlineUrgency(t.dueDate, t.status, todayIso);
      return u.tone === 'overdue' || u.tone === 'soon' || u.tone === 'week';
    }).length;
    const unassigned = tasks.filter((t) => !t.assigneeId && t.status !== 'done').length;
    return { total, done, dueSoon, unassigned };
  }, [tasks, todayIso]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks
      .filter((t) => {
        if (statusFilter !== 'all' && t.status !== statusFilter) return false;
        if (memberFilter === 'unassigned' && t.assigneeId) return false;
        if (memberFilter !== 'all' && memberFilter !== 'unassigned' && t.assigneeId !== memberFilter) {
          return false;
        }
        if (q) {
          const hay = `${t.title} ${t.plainExplanation} ${t.phase}`.toLowerCase();
          return hay.includes(q);
        }
        return true;
      })
      .sort((a, b) => {
        if (a.order !== b.order) return a.order - b.order;
        return (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99');
      });
  }, [tasks, statusFilter, memberFilter, search]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const cycleStatus = (task: TaskRecord) => {
    const next: TaskStatus =
      task.status === 'todo' ? 'in_progress' : task.status === 'in_progress' ? 'done' : 'todo';
    void onStatusChange(task.id, next);
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setSavingNew(true);
    try {
      const start = newStart <= newDue ? newStart : newDue;
      await onAddTask({
        title: newTitle.trim(),
        phase: newPhase.trim() || 'General',
        plainExplanation: newNote.trim(),
        rubricCriterion: '',
        deliverable: '',
        priority: 'medium',
        estimatedHours: Math.max(0, Math.min(500, Number(newHours) || 1)),
        startDate: start,
        dueDate: newDue,
        assigneeId: newAssignee,
      });
      setNewTitle('');
      setNewNote('');
      setShowAddForm(false);
    } finally {
      setSavingNew(false);
    }
  };

  const progressPct = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0;
  const [showFullSummary, setShowFullSummary] = useState(false);

  const shortSummary = useMemo(() => {
    const raw = (assignment.overviewSummary || '').trim();
    if (raw.length <= 135) return raw;
    const firstSentence = raw.match(/^[^.!?]+[.!?]/);
    if (firstSentence && firstSentence[0].length <= 165) return firstSentence[0];
    return `${raw.slice(0, 130).trimEnd()}…`;
  }, [assignment.overviewSummary]);
  const hasLongSummary = (assignment.overviewSummary || '').trim().length > shortSummary.length;

  return (
    <div className="space-y-5 max-w-5xl">
      {/* Compact dashboard summary card */}
      <section className="bg-white border border-[#E2E6ED] rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="max-w-[58ch]">
            <p className="text-xs font-mono text-[#64748B] mb-1">
              {assignment.courseCode || 'Assignment'}
              {assignment.finalDeadline && ` · Due ${formatShortDate(assignment.finalDeadline)}`}
            </p>
            <p className="text-sm text-[#334155] leading-relaxed">
              {showFullSummary ? assignment.overviewSummary : shortSummary}
              {hasLongSummary && (
                <button
                  type="button"
                  onClick={() => setShowFullSummary((v) => !v)}
                  className="ml-1.5 text-xs font-medium text-[#3730A3] hover:underline cursor-pointer"
                >
                  {showFullSummary ? 'Less' : 'More'}
                </button>
              )}
            </p>
          </div>
          <div className="shrink-0 sm:text-right">
            <p className="text-3xl font-display font-bold text-[#0F172A] tabular-nums tracking-tight">
              {progressPct}%
            </p>
            <p className="text-xs text-[#64748B] tabular-nums">
              {stats.done}/{stats.total} done
            </p>
          </div>
        </div>

        <div className="mt-4 h-2 w-full bg-[#EFF2F6] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#3730A3] rounded-full transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="mt-3.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-[#64748B]">
          <span>
            <strong className="font-mono text-[#0F172A] tabular-nums">{stats.dueSoon}</strong> due soon
          </span>
          <span>
            <strong className="font-mono text-[#0F172A] tabular-nums">{stats.unassigned}</strong> unassigned
          </span>
          <span>
            <strong className="font-mono text-[#0F172A] tabular-nums">{members.length}</strong> member{members.length === 1 ? '' : 's'}
          </span>
        </div>
      </section>

      {/* Clean search + filter toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-[260px] min-w-[160px]">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E2E6ED] rounded-lg text-[#0F172A] placeholder:text-[#64748B] focus:border-[#3730A3] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-0.5 p-1 bg-[#E9ECF2] rounded-lg">
            {(
              [
                ['all', 'All'],
                ['todo', 'To do'],
                ['in_progress', 'Active'],
                ['done', 'Done'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === key
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {members.length > 0 && (
            <select
              value={memberFilter}
              onChange={(e) => setMemberFilter(e.target.value)}
              aria-label="Filter by teammate"
              className="px-3 py-2 text-xs font-medium bg-white border border-[#E2E6ED] rounded-lg text-[#334155] focus:border-[#3730A3] focus:outline-none cursor-pointer"
            >
              <option value="all">All members</option>
              <option value="unassigned">Unassigned</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F172A] text-white hover:bg-[#1E293B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add task
        </button>
      </div>

      {/* Simple inline quick-add form */}
      {showAddForm && (
        <form
          onSubmit={handleCreateTask}
          className="bg-white border border-[#CBD2DD] rounded-xl p-5 space-y-3"
        >
          <input
            type="text"
            required
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="What needs to get done?"
            className="w-full px-3 py-2 text-sm border border-[#E2E6ED] rounded-lg focus:border-[#3730A3] focus:outline-none"
          />

          <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
            <input
              type="text"
              value={newPhase}
              onChange={(e) => setNewPhase(e.target.value)}
              placeholder="Phase"
              className="px-3 py-1.5 text-sm border border-[#E2E6ED] rounded-lg focus:border-[#3730A3] focus:outline-none"
            />
            <input
              type="date"
              value={newStart}
              onChange={(e) => setNewStart(e.target.value)}
              aria-label="Start date"
              className="px-2.5 py-1.5 text-xs font-mono border border-[#E2E6ED] rounded-lg text-[#0F172A] focus:border-[#3730A3] focus:outline-none"
            />
            <input
              type="date"
              value={newDue}
              onChange={(e) => setNewDue(e.target.value)}
              aria-label="Due date"
              className="px-2.5 py-1.5 text-xs font-mono border border-[#E2E6ED] rounded-lg text-[#0F172A] focus:border-[#3730A3] focus:outline-none"
            />
            <select
              value={newAssignee}
              onChange={(e) => setNewAssignee(e.target.value)}
              aria-label="Assign to"
              className="px-2.5 py-1.5 text-xs border border-[#E2E6ED] rounded-lg bg-white text-[#0F172A] focus:border-[#3730A3] focus:outline-none"
            >
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="0"
              max="500"
              step="0.5"
              value={newHours}
              onChange={(e) => setNewHours(e.target.value)}
              placeholder="Hours"
              className="px-2.5 py-1.5 text-xs font-mono border border-[#E2E6ED] rounded-lg focus:border-[#3730A3] focus:outline-none tabular-nums"
            />
          </div>

          <input
            type="text"
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            placeholder="Optional quick note for your teammate"
            className="w-full px-3 py-2 text-sm border border-[#E2E6ED] rounded-lg focus:border-[#3730A3] focus:outline-none"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3.5 py-1.5 text-xs font-medium rounded-lg text-[#475569] hover:bg-[#EFF2F6] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingNew || !newTitle.trim()}
              className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-[#3730A3] text-white hover:bg-[#312E81] disabled:opacity-50 cursor-pointer"
            >
              {savingNew ? 'Saving...' : 'Add task'}
            </button>
          </div>
        </form>
      )}

      {/* Calm, breathable task list */}
      <div className="bg-white border border-[#E2E6ED] rounded-xl overflow-hidden">
        {filteredTasks.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <p className="font-display text-base font-semibold text-[#0F172A] mb-1">
              No tasks match your filter
            </p>
            <p className="text-sm text-[#64748B]">
              Clear the search or click Add task to create one.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#E2E6ED]">
            {filteredTasks.map((task) => {
              const urgency = getDeadlineUrgency(task.dueDate, task.status, todayIso);
              const expanded = expandedIds.has(task.id);
              const urgencyClass =
                urgency.tone === 'overdue'
                  ? 'text-red-700 font-medium'
                  : urgency.tone === 'soon'
                    ? 'text-amber-700 font-medium'
                    : urgency.tone === 'done'
                      ? 'text-emerald-700'
                      : 'text-[#64748B]';

              return (
                <div key={task.id} className="group transition-colors hover:bg-[#FAFBFD]">
                  <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-3">
                    {/* Left: checkbox + title + quiet subtitle */}
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => cycleStatus(task)}
                        title={
                          task.status === 'todo'
                            ? 'Mark active'
                            : task.status === 'in_progress'
                              ? 'Mark done'
                              : 'Reopen task'
                        }
                        aria-label={`Change status for ${task.title}`}
                        className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                          task.status === 'done'
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : task.status === 'in_progress'
                              ? 'bg-[#EEF2FF] border-[#3730A3] text-[#3730A3]'
                              : 'bg-white border-[#CBD2DD] hover:border-[#3730A3]'
                        }`}
                      >
                        {task.status === 'done' && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                        {task.status === 'in_progress' && <Clock className="w-3 h-3" />}
                      </button>

                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => onSelectTask(task)}
                          className={`text-left text-sm font-medium leading-snug hover:text-[#3730A3] transition-colors cursor-pointer ${
                            task.status === 'done'
                              ? 'line-through text-[#64748B]'
                              : 'text-[#0F172A]'
                          }`}
                        >
                          {task.title}
                        </button>

                        <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-[#64748B]">
                          <span>{task.phase}</span>
                          <span aria-hidden="true">·</span>
                          <span className={`font-mono tabular-nums ${urgencyClass}`}>
                            {urgency.label}
                          </span>
                          {task.plainExplanation && (
                            <>
                              <span aria-hidden="true">·</span>
                              <button
                                type="button"
                                onClick={() => toggleExpand(task.id)}
                                className="inline-flex items-center gap-0.5 text-[#3730A3] hover:underline cursor-pointer"
                              >
                                {expanded ? (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronRight className="w-3.5 h-3.5" />
                                )}
                                {expanded ? 'Hide tip' : 'Tip'}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right: assignee + due date + delete */}
                    <div className="flex items-center gap-2.5 pl-8 sm:pl-0 shrink-0">
                      <select
                        value={task.assigneeId}
                        onChange={(e) => void onAssign(task.id, e.target.value)}
                        aria-label={`Assign ${task.title}`}
                        className="px-2.5 py-1.5 text-xs bg-white border border-[#E2E6ED] rounded-lg text-[#334155] focus:border-[#3730A3] focus:outline-none cursor-pointer max-w-[140px]"
                      >
                        <option value="">Unassigned</option>
                        {members.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>

                      <input
                        type="date"
                        value={task.dueDate}
                        onChange={(e) => {
                          const newDueDate = e.target.value;
                          const newStartDate =
                            task.startDate && task.startDate <= newDueDate
                              ? task.startDate
                              : newDueDate;
                          void onDateChange(task.id, newStartDate, newDueDate);
                        }}
                        aria-label={`Due date for ${task.title}`}
                        className="px-2 py-1.5 text-xs font-mono bg-white border border-[#E2E6ED] rounded-lg text-[#0F172A] focus:border-[#3730A3] focus:outline-none tabular-nums"
                      />

                      <button
                        type="button"
                        onClick={() => void onDeleteTask(task.id)}
                        title="Delete task"
                        aria-label={`Delete ${task.title}`}
                        className="p-1.5 rounded-md text-[#64748B] sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 hover:text-red-700 hover:bg-red-50 transition-all cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {expanded && task.plainExplanation && (
                    <div className="px-5 pb-4 pl-13 text-sm text-[#475569] leading-relaxed">
                      <p>{task.plainExplanation}</p>
                      {task.deliverable && (
                        <p className="text-xs text-[#64748B] mt-1">
                          To turn in: <span className="font-medium text-[#0F172A]">{task.deliverable}</span>
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
