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
  const [phaseFilter, setPhaseFilter] = useState('all');
  const [memberFilter, setMemberFilter] = useState(initialMemberFilter);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [showAddForm, setShowAddForm] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newPhase, setNewPhase] = useState('Planning');
  const [newDue, setNewDue] = useState(assignment.finalDeadline || todayIso);
  const [newStart, setNewStart] = useState(todayIso);
  const [newHours, setNewHours] = useState('2');
  const [newPriority, setNewPriority] = useState<TaskPriority>('medium');
  const [newAssignee, setNewAssignee] = useState('');
  const [newRubric, setNewRubric] = useState('');
  const [newNote, setNewNote] = useState('');
  const [savingNew, setSavingNew] = useState(false);

  const phases = useMemo(() => {
    const set = new Set<string>();
    tasks.forEach((t) => set.add(t.phase || 'General'));
    return Array.from(set);
  }, [tasks]);

  const stats = useMemo(() => {
    const total = tasks.length;
    const done = tasks.filter((t) => t.status === 'done').length;
    const dueSoon = tasks.filter((t) => {
      const u = getDeadlineUrgency(t.dueDate, t.status, todayIso);
      return u.tone === 'overdue' || u.tone === 'soon' || u.tone === 'week';
    }).length;
    const unassigned = tasks.filter((t) => !t.assigneeId && t.status !== 'done').length;
    const remainingHours = tasks
      .filter((t) => t.status !== 'done')
      .reduce((sum, t) => sum + (Number(t.estimatedHours) || 0), 0);
    return { total, done, dueSoon, unassigned, remainingHours };
  }, [tasks, todayIso]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks
      .filter((t) => {
        if (statusFilter !== 'all' && t.status !== statusFilter) return false;
        if (phaseFilter !== 'all' && (t.phase || 'General') !== phaseFilter) return false;
        if (memberFilter === 'unassigned' && t.assigneeId) return false;
        if (memberFilter !== 'all' && memberFilter !== 'unassigned' && t.assigneeId !== memberFilter) {
          return false;
        }
        if (q) {
          const hay = `${t.title} ${t.plainExplanation} ${t.description} ${t.phase} ${t.rubricCriterion}`.toLowerCase();
          return hay.includes(q);
        }
        return true;
      })
      .sort((a, b) => {
        if (a.order !== b.order) return a.order - b.order;
        return (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99');
      });
  }, [tasks, statusFilter, phaseFilter, memberFilter, search]);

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
        rubricCriterion: newRubric,
        deliverable: '',
        priority: newPriority,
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

  return (
    <div className="space-y-6">
      {/* Flat overview summary + progress bar */}
      <section className="bg-white border border-[#E2E6ED] rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-5 border-b border-[#E2E6ED]">
          <div className="max-w-[68ch]">
            <p className="text-xs font-mono text-[#64748B] mb-1">
              {assignment.courseCode || 'Assignment Brief'}
              {assignment.finalDeadline && (
                <>
                  {' '}
                  · Final deadline {formatShortDate(assignment.finalDeadline)}
                </>
              )}
            </p>
            <p className="text-sm text-[#334155] leading-relaxed">{assignment.overviewSummary}</p>
          </div>
          <div className="shrink-0 flex flex-col lg:items-end">
            <span className="text-2xl font-display font-bold text-[#0F172A] tabular-nums">
              {progressPct}%
            </span>
            <span className="text-xs text-[#64748B] tabular-nums">
              {stats.done} of {stats.total} tasks complete
            </span>
          </div>
        </div>

        <div className="mt-4 h-2 w-full bg-[#EFF2F6] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#3730A3] rounded-full transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-6 pt-1">
          <div>
            <p className="text-xs text-[#64748B]">Due within 7 days</p>
            <p className="font-mono text-lg font-semibold text-[#0F172A] tabular-nums mt-0.5">
              {stats.dueSoon}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">Unassigned tasks</p>
            <p className="font-mono text-lg font-semibold text-[#0F172A] tabular-nums mt-0.5">
              {stats.unassigned}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">Remaining effort</p>
            <p className="font-mono text-lg font-semibold text-[#0F172A] tabular-nums mt-0.5">
              {stats.remainingHours.toFixed(1)} hrs
            </p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">Group members</p>
            <p className="font-mono text-lg font-semibold text-[#0F172A] tabular-nums mt-0.5">
              {members.length}
            </p>
          </div>
        </div>
      </section>

      {/* Toolbar: search, status segmented control, filters, add task */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
          <div className="relative flex-1 max-w-xs min-w-[180px]">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks or rubrics..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E2E6ED] rounded-lg text-[#0F172A] placeholder:text-[#64748B] focus:border-[#3730A3] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-0.5 p-1 bg-[#E9ECF2] rounded-lg">
            {(
              [
                ['all', 'All'],
                ['todo', 'To Do'],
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

          <select
            value={phaseFilter}
            onChange={(e) => setPhaseFilter(e.target.value)}
            aria-label="Filter by phase"
            className="px-3 py-2 text-xs font-medium bg-white border border-[#E2E6ED] rounded-lg text-[#334155] focus:border-[#3730A3] focus:outline-none cursor-pointer"
          >
            <option value="all">All phases</option>
            {phases.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={memberFilter}
            onChange={(e) => setMemberFilter(e.target.value)}
            aria-label="Filter by groupmate"
            className="px-3 py-2 text-xs font-medium bg-white border border-[#E2E6ED] rounded-lg text-[#334155] focus:border-[#3730A3] focus:outline-none cursor-pointer"
          >
            <option value="all">Everyone</option>
            <option value="unassigned">Unassigned</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#0F172A] text-white hover:bg-[#1E293B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add task
        </button>
      </div>

      {/* Inline quick-add form */}
      {showAddForm && (
        <form
          onSubmit={handleCreateTask}
          className="bg-white border border-[#CBD2DD] rounded-xl p-5 space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Task title (e.g., Proofread conclusion and APA citations)"
              className="md:col-span-6 px-3 py-2 text-sm border border-[#E2E6ED] rounded-lg focus:border-[#3730A3] focus:outline-none"
            />
            <input
              type="text"
              value={newPhase}
              onChange={(e) => setNewPhase(e.target.value)}
              placeholder="Phase"
              className="md:col-span-2 px-3 py-2 text-sm border border-[#E2E6ED] rounded-lg focus:border-[#3730A3] focus:outline-none"
            />
            <select
              value={newPriority}
              onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
              className="md:col-span-2 px-3 py-2 text-sm border border-[#E2E6ED] rounded-lg bg-white focus:border-[#3730A3] focus:outline-none"
            >
              <option value="high">High priority</option>
              <option value="medium">Medium priority</option>
              <option value="low">Low priority</option>
            </select>
            <input
              type="number"
              min="0"
              max="500"
              step="0.5"
              value={newHours}
              onChange={(e) => setNewHours(e.target.value)}
              placeholder="Hours"
              className="md:col-span-2 px-3 py-2 text-sm font-mono border border-[#E2E6ED] rounded-lg focus:border-[#3730A3] focus:outline-none tabular-nums"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <label className="md:col-span-3 flex flex-col gap-1 text-xs text-[#64748B]">
              Start date
              <input
                type="date"
                value={newStart}
                onChange={(e) => setNewStart(e.target.value)}
                className="px-3 py-1.5 text-sm font-mono border border-[#E2E6ED] rounded-lg text-[#0F172A] focus:border-[#3730A3] focus:outline-none"
              />
            </label>
            <label className="md:col-span-3 flex flex-col gap-1 text-xs text-[#64748B]">
              Due date
              <input
                type="date"
                value={newDue}
                onChange={(e) => setNewDue(e.target.value)}
                className="px-3 py-1.5 text-sm font-mono border border-[#E2E6ED] rounded-lg text-[#0F172A] focus:border-[#3730A3] focus:outline-none"
              />
            </label>
            <label className="md:col-span-3 flex flex-col gap-1 text-xs text-[#64748B]">
              Assign to
              <select
                value={newAssignee}
                onChange={(e) => setNewAssignee(e.target.value)}
                className="px-3 py-1.5 text-sm border border-[#E2E6ED] rounded-lg bg-white text-[#0F172A] focus:border-[#3730A3] focus:outline-none"
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="md:col-span-3 flex flex-col gap-1 text-xs text-[#64748B]">
              Rubric link
              <select
                value={newRubric}
                onChange={(e) => setNewRubric(e.target.value)}
                className="px-3 py-1.5 text-sm border border-[#E2E6ED] rounded-lg bg-white text-[#0F172A] focus:border-[#3730A3] focus:outline-none"
              >
                <option value="">None</option>
                {assignment.rubrics.map((r) => (
                  <option key={r.id} value={r.criterion}>
                    {r.criterion}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <input
            type="text"
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            placeholder="Optional plain-English note or instructions for whoever takes this task"
            className="w-full px-3 py-2 text-sm border border-[#E2E6ED] rounded-lg focus:border-[#3730A3] focus:outline-none"
          />

          <div className="flex justify-end gap-2.5">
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
              {savingNew ? 'Saving...' : 'Save task'}
            </button>
          </div>
        </form>
      )}

      {/* Checklist table */}
      <div className="bg-white border border-[#E2E6ED] rounded-xl overflow-hidden">
        {filteredTasks.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <p className="font-display text-base font-semibold text-[#0F172A] mb-1">
              No matching tasks
            </p>
            <p className="text-sm text-[#64748B]">
              Try clearing your filters or add a new checklist task above.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#E2E6ED]">
            {/* Table header (desktop) */}
            <div className="hidden lg:grid grid-cols-12 gap-3 px-5 py-2.5 bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
              <span className="col-span-5 pl-7">Task &amp; context</span>
              <span className="col-span-2">Assignee</span>
              <span className="col-span-2">Due date</span>
              <span className="col-span-1 text-right">Effort</span>
              <span className="col-span-2 text-right">Status &amp; actions</span>
            </div>

            {filteredTasks.map((task) => {
              const urgency = getDeadlineUrgency(task.dueDate, task.status, todayIso);
              const expanded = expandedIds.has(task.id);
              const urgencyTextClass =
                urgency.tone === 'overdue'
                  ? 'text-red-700 font-medium'
                  : urgency.tone === 'soon'
                    ? 'text-amber-700 font-medium'
                    : urgency.tone === 'done'
                      ? 'text-emerald-700'
                      : 'text-[#64748B]';

              return (
                <div key={task.id} className="transition-colors hover:bg-[#FAFBFD]">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 px-5 py-3.5 items-center">
                    {/* Task title + status toggle */}
                    <div className="lg:col-span-5 flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => cycleStatus(task)}
                        title={
                          task.status === 'todo'
                            ? 'Mark in progress'
                            : task.status === 'in_progress'
                              ? 'Mark complete'
                              : 'Reopen task'
                        }
                        aria-label={`Change status for ${task.title}`}
                        className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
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
                        <div className="flex items-start gap-1.5">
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
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#64748B]">
                          <span>{task.phase}</span>
                          {task.priority === 'high' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-red-700 font-medium">High priority</span>
                            </>
                          )}
                          {task.rubricCriterion && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate max-w-[200px]">{task.rubricCriterion}</span>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => toggleExpand(task.id)}
                            className="inline-flex items-center gap-0.5 text-[#3730A3] hover:underline ml-1 cursor-pointer whitespace-nowrap"
                          >
                            {expanded ? (
                              <ChevronDown className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5" />
                            )}
                            {expanded ? 'Hide tip' : 'Plain guide'}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Assignee dropdown */}
                    <div className="lg:col-span-2 pl-8 lg:pl-0">
                      <select
                        value={task.assigneeId}
                        onChange={(e) => void onAssign(task.id, e.target.value)}
                        aria-label={`Assign ${task.title}`}
                        className="w-full max-w-[180px] px-2.5 py-1.5 text-xs bg-white border border-[#E2E6ED] rounded-md text-[#334155] focus:border-[#3730A3] focus:outline-none cursor-pointer"
                      >
                        <option value="">Unassigned</option>
                        {members.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Due date input + urgency text */}
                    <div className="lg:col-span-2 pl-8 lg:pl-0">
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
                        className="px-2 py-1 text-xs font-mono bg-white border border-[#E2E6ED] rounded-md text-[#0F172A] focus:border-[#3730A3] focus:outline-none tabular-nums"
                      />
                      <p className={`text-[11px] mt-0.5 font-mono tabular-nums ${urgencyTextClass}`}>
                        {urgency.label}
                      </p>
                    </div>

                    {/* Effort */}
                    <div className="lg:col-span-1 pl-8 lg:pl-0 lg:text-right font-mono text-xs text-[#475569] tabular-nums">
                      {task.estimatedHours}h
                    </div>

                    {/* Status select + delete */}
                    <div className="lg:col-span-2 pl-8 lg:pl-0 flex items-center lg:justify-end gap-2">
                      <select
                        value={task.status}
                        onChange={(e) => void onStatusChange(task.id, e.target.value as TaskStatus)}
                        aria-label={`Status for ${task.title}`}
                        className="px-2 py-1 text-xs font-medium bg-white border border-[#E2E6ED] rounded-md text-[#334155] focus:border-[#3730A3] focus:outline-none cursor-pointer"
                      >
                        <option value="todo">To Do</option>
                        <option value="in_progress">In Progress</option>
                        <option value="done">Done</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => void onDeleteTask(task.id)}
                        title="Delete task"
                        aria-label={`Delete ${task.title}`}
                        className="p-1.5 rounded-md text-[#64748B] hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Expandable plain-English explanation row */}
                  {expanded && (
                    <div className="px-5 pb-4 pl-13 pr-6">
                      <div className="bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg p-4 space-y-2 text-sm">
                        {task.plainExplanation && (
                          <div>
                            <p className="text-xs font-medium text-[#3730A3] mb-0.5">
                              In plain English
                            </p>
                            <p className="text-[#334155] leading-relaxed">{task.plainExplanation}</p>
                          </div>
                        )}
                        {task.description && task.description !== task.plainExplanation && (
                          <p className="text-xs text-[#64748B] leading-relaxed">
                            From brief: {task.description}
                          </p>
                        )}
                        {task.deliverable && (
                          <p className="text-xs text-[#475569] pt-1 border-t border-[#E2E6ED]">
                            Expected output: <span className="font-medium text-[#0F172A]">{task.deliverable}</span>
                          </p>
                        )}
                      </div>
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
