import { useMemo, useState } from 'react';
import { Calendar, Check } from 'lucide-react';
import type { AssignmentRecord, MemberRecord, TaskRecord } from '../types';
import {
  addDaysIso,
  diffDays,
  formatShortDate,
  getDeadlineUrgency,
  getInitials,
  getTodayIso,
} from '../utils/dates';

interface GanttViewProps {
  assignment: AssignmentRecord;
  tasks: TaskRecord[];
  members: MemberRecord[];
  onSelectTask: (task: TaskRecord) => void;
}

type GroupMode = 'phase' | 'member';

export function GanttView({ assignment, tasks, members, onSelectTask }: GanttViewProps) {
  const todayIso = getTodayIso();
  const [groupMode, setGroupMode] = useState<GroupMode>('phase');

  const memberMap = useMemo(() => {
    const map = new Map<string, MemberRecord>();
    members.forEach((m) => map.set(m.id, m));
    return map;
  }, [members]);

  const timeline = useMemo(() => {
    const dates: string[] = [todayIso];
    tasks.forEach((t) => {
      if (t.startDate) dates.push(t.startDate);
      if (t.dueDate) dates.push(t.dueDate);
    });
    if (assignment.finalDeadline) dates.push(assignment.finalDeadline);

    dates.sort();
    const minIso = addDaysIso(dates[0], -1);
    const maxIso = addDaysIso(dates[dates.length - 1], 1);
    const totalDays = Math.max(10, Math.min(180, diffDays(minIso, maxIso) + 1));

    // Aim for 5-6 clean, evenly spaced date labels
    const labelCount = Math.min(6, Math.max(4, Math.floor(totalDays / 4)));
    const step = Math.max(1, Math.ceil(totalDays / labelCount));
    const ticks: Array<{ iso: string; dayIndex: number; label: string }> = [];
    for (let i = 0; i < totalDays; i += step) {
      const iso = addDaysIso(minIso, i);
      ticks.push({ iso, dayIndex: i, label: formatShortDate(iso) });
    }

    const todayIndex = diffDays(minIso, todayIso);
    return { minIso, maxIso, totalDays, ticks, todayIndex };
  }, [assignment.finalDeadline, tasks, todayIso]);

  const rows = useMemo(() => {
    if (groupMode === 'member') {
      const groups = new Map<string, { label: string; items: TaskRecord[] }>();
      members.forEach((m) => groups.set(m.id, { label: m.name, items: [] }));
      groups.set('unassigned', { label: 'Unassigned', items: [] });

      tasks.forEach((t) => {
        const key = t.assigneeId && groups.has(t.assigneeId) ? t.assigneeId : 'unassigned';
        groups.get(key)!.items.push(t);
      });

      return Array.from(groups.values()).filter((g) => g.items.length > 0);
    }

    const sorted = [...tasks].sort((a, b) => a.order - b.order);
    const groups = new Map<string, TaskRecord[]>();
    sorted.forEach((t) => {
      const key = t.phase || 'General';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(t);
    });
    return Array.from(groups.entries()).map(([label, items]) => ({ label, items }));
  }, [groupMode, members, tasks]);

  const pctLeft = (iso: string) => {
    const idx = diffDays(timeline.minIso, iso || todayIso);
    return Math.max(0, Math.min(100, (idx / timeline.totalDays) * 100));
  };

  const pctWidth = (startIso: string, dueIso: string) => {
    const s = startIso || dueIso || todayIso;
    const e = dueIso && dueIso >= s ? dueIso : s;
    const span = diffDays(s, e) + 1;
    return Math.max(3, Math.min(100, (span / timeline.totalDays) * 100));
  };

  if (tasks.length === 0) {
    return (
      <div className="bg-white border border-[#E2E6ED] rounded-xl py-16 px-6 text-center">
        <Calendar className="w-8 h-8 text-[#64748B] mx-auto mb-3" />
        <h3 className="font-display text-lg font-semibold text-[#0F172A]">Nothing scheduled yet</h3>
        <p className="text-sm text-[#64748B] mt-1">
          Add tasks in the Tasks tab to see them laid out on your timeline.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Simple header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
            Timeline
          </h2>
          <p className="text-sm text-[#475569] mt-1">
            {formatShortDate(timeline.minIso)} – {formatShortDate(timeline.maxIso)} · Click any bar to adjust dates or owner.
          </p>
        </div>

        <div className="flex items-center gap-0.5 p-1 bg-[#E9ECF2] rounded-lg">
          {(
            [
              ['phase', 'By Phase'],
              ['member', 'By Member'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setGroupMode(key)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                groupMode === key
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Minimal 4-item legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#64748B]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-2 rounded-full bg-[#CBD5E1]" />
          To do
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-2 rounded-full bg-[#3730A3]" />
          In progress
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-2 rounded-full bg-emerald-600" />
          Done
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-2 rounded-full bg-red-600" />
          Overdue
        </span>
      </div>

      {/* Clean horizontal Gantt board */}
      <div className="bg-white border border-[#E2E6ED] rounded-xl overflow-hidden">
        <div className="overflow-x-auto timeline-scroll">
          <div className="min-w-[680px]">
            {/* Date header */}
            <div className="grid grid-cols-[240px_1fr] border-b border-[#E2E6ED] bg-[#F8FAFC]">
              <div className="px-5 py-3 text-xs font-medium text-[#64748B]">Task</div>
              <div className="relative h-10 flex items-center">
                {timeline.ticks.map((tick) => (
                  <span
                    key={tick.iso}
                    style={{ left: `${(tick.dayIndex / timeline.totalDays) * 100}%` }}
                    className="absolute text-[11px] font-mono text-[#64748B] whitespace-nowrap tabular-nums pl-1"
                  >
                    {tick.label}
                  </span>
                ))}
                {timeline.todayIndex >= 0 && timeline.todayIndex <= timeline.totalDays && (
                  <span
                    style={{ left: `${(timeline.todayIndex / timeline.totalDays) * 100}%` }}
                    className="absolute -translate-x-1/2 bottom-0 text-[10px] font-mono font-semibold text-[#3730A3] bg-white px-1 rounded-t"
                  >
                    Today
                  </span>
                )}
              </div>
            </div>

            {/* Rows */}
            <div className="divide-y divide-[#E2E6ED]">
              {rows.map((group) => (
                <div key={group.label}>
                  <div className="px-5 py-2 bg-[#F8FAFC]/70 text-xs font-semibold text-[#475569] border-b border-[#E2E6ED]">
                    {group.label}
                  </div>
                  <div className="divide-y divide-[#F1F3F6]">
                    {group.items.map((task) => {
                      const member = task.assigneeId ? memberMap.get(task.assigneeId) : undefined;
                      const urgency = getDeadlineUrgency(task.dueDate, task.status, todayIso);
                      const left = pctLeft(task.startDate || task.dueDate);
                      const width = pctWidth(task.startDate, task.dueDate);

                      const barClass =
                        task.status === 'done'
                          ? 'bg-emerald-600'
                          : urgency.tone === 'overdue'
                            ? 'bg-red-600'
                            : task.status === 'in_progress'
                              ? 'bg-[#3730A3]'
                              : 'bg-[#CBD5E1]';

                      return (
                        <button
                          key={task.id}
                          type="button"
                          onClick={() => onSelectTask(task)}
                          className="w-full grid grid-cols-[240px_1fr] items-center hover:bg-[#F8FAFC] transition-colors text-left cursor-pointer"
                        >
                          <div className="px-5 py-3 flex items-center justify-between gap-2 min-w-0">
                            <span
                              className={`text-sm truncate ${
                                task.status === 'done'
                                  ? 'line-through text-[#64748B]'
                                  : 'text-[#0F172A]'
                              }`}
                            >
                              {task.title}
                            </span>
                            {member && (
                              <span
                                title={member.name}
                                style={{ backgroundColor: member.color }}
                                className="w-6 h-6 rounded-full text-white text-[10px] font-semibold flex items-center justify-center shrink-0"
                              >
                                {getInitials(member.name)}
                              </span>
                            )}
                          </div>

                          <div className="relative h-12 mr-5 flex items-center">
                            {/* Today reference line */}
                            {timeline.todayIndex >= 0 && timeline.todayIndex <= timeline.totalDays && (
                              <div
                                style={{ left: `${(timeline.todayIndex / timeline.totalDays) * 100}%` }}
                                className="absolute top-0 bottom-0 w-px bg-[#3730A3]/35 pointer-events-none"
                              />
                            )}

                            {/* Clean solid bar */}
                            <div
                              style={{ left: `${left}%`, width: `${width}%` }}
                              title={`${task.title}: ${formatShortDate(task.startDate)} – ${formatShortDate(task.dueDate)} (${urgency.label})`}
                              className={`absolute h-4 rounded-full transition-transform hover:scale-y-125 flex items-center justify-end pr-1.5 ${barClass}`}
                            >
                              {task.status === 'done' && (
                                <Check className="w-2.5 h-2.5 text-white shrink-0" />
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Compact key dates strip */}
      {assignment.keyDeadlines.length > 0 && (
        <section className="space-y-2.5">
          <h3 className="text-xs font-semibold text-[#64748B]">Key dates</h3>
          <div className="bg-white border border-[#E2E6ED] rounded-xl divide-y divide-[#E2E6ED]">
            {assignment.keyDeadlines.map((dl) => (
              <div
                key={dl.id}
                className="px-5 py-3 flex items-center justify-between gap-4 text-sm"
              >
                <span className="text-[#0F172A] font-medium truncate">{dl.label}</span>
                <span
                  className={`font-mono text-xs tabular-nums shrink-0 ${
                    dl.type === 'submission' ? 'text-red-700 font-semibold' : 'text-[#64748B]'
                  }`}
                >
                  {formatShortDate(dl.date)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
