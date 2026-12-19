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

type GroupMode = 'phase' | 'member' | 'date';
type ZoomMode = 'fit' | 'compact' | 'expanded';

export function GanttView({ assignment, tasks, members, onSelectTask }: GanttViewProps) {
  const todayIso = getTodayIso();
  const [groupMode, setGroupMode] = useState<GroupMode>('phase');
  const [zoomMode, setZoomMode] = useState<ZoomMode>('fit');

  const memberMap = useMemo(() => {
    const map = new Map<string, MemberRecord>();
    members.forEach((m) => map.set(m.id, m));
    return map;
  }, [members]);

  // Compute chart timeline window
  const timeline = useMemo(() => {
    const dates: string[] = [todayIso];
    tasks.forEach((t) => {
      if (t.startDate) dates.push(t.startDate);
      if (t.dueDate) dates.push(t.dueDate);
    });
    assignment.keyDeadlines.forEach((d) => {
      if (d.date) dates.push(d.date);
    });
    if (assignment.finalDeadline) dates.push(assignment.finalDeadline);

    dates.sort();
    const minIso = addDaysIso(dates[0], -1);
    const maxIso = addDaysIso(dates[dates.length - 1], 2);
    const totalDays = Math.max(14, Math.min(180, diffDays(minIso, maxIso) + 1));

    const ticks: Array<{ iso: string; dayIndex: number; label: string; isMajor: boolean }> = [];
    const step = totalDays > 42 ? 7 : totalDays > 21 ? 3 : 2;
    for (let i = 0; i < totalDays; i += step) {
      const iso = addDaysIso(minIso, i);
      ticks.push({
        iso,
        dayIndex: i,
        label: formatShortDate(iso),
        isMajor: i % (step * 2) === 0,
      });
    }

    const todayIndex = diffDays(minIso, todayIso);
    const finalIndex = assignment.finalDeadline ? diffDays(minIso, assignment.finalDeadline) : -1;

    return { minIso, maxIso, totalDays, ticks, todayIndex, finalIndex };
  }, [assignment.finalDeadline, assignment.keyDeadlines, tasks, todayIso]);

  const groupedRows = useMemo(() => {
    if (groupMode === 'date') {
      const sorted = [...tasks].sort((a, b) =>
        (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99')
      );
      return [{ label: 'All tasks by due date', color: '#3730A3', items: sorted }];
    }

    if (groupMode === 'member') {
      const buckets = new Map<string, { label: string; color: string; items: TaskRecord[] }>();
      members.forEach((m) =>
        buckets.set(m.id, { label: m.name, color: m.color, items: [] })
      );
      buckets.set('unassigned', { label: 'Unassigned', color: '#64748B', items: [] });

      tasks.forEach((t) => {
        const key = t.assigneeId && buckets.has(t.assigneeId) ? t.assigneeId : 'unassigned';
        buckets.get(key)!.items.push(t);
      });

      return Array.from(buckets.values()).filter((b) => b.items.length > 0);
    }

    // Group by phase
    const buckets = new Map<string, TaskRecord[]>();
    const sorted = [...tasks].sort((a, b) => a.order - b.order);
    sorted.forEach((t) => {
      const phase = t.phase || 'General';
      if (!buckets.has(phase)) buckets.set(phase, []);
      buckets.get(phase)!.push(t);
    });
    return Array.from(buckets.entries()).map(([label, items]) => ({
      label,
      color: '#3730A3',
      items,
    }));
  }, [groupMode, members, tasks]);

  const minChartWidthPx =
    zoomMode === 'expanded'
      ? Math.max(960, timeline.totalDays * 46)
      : zoomMode === 'compact'
        ? Math.max(760, timeline.totalDays * 28)
        : 760;

  const pctLeft = (iso: string) => {
    const idx = diffDays(timeline.minIso, iso || todayIso);
    return Math.max(0, Math.min(100, (idx / timeline.totalDays) * 100));
  };

  const pctWidth = (startIso: string, dueIso: string) => {
    const s = startIso || dueIso || todayIso;
    const e = dueIso && dueIso >= s ? dueIso : s;
    const span = diffDays(s, e) + 1;
    return Math.max(2.4, Math.min(100, (span / timeline.totalDays) * 100));
  };

  if (tasks.length === 0) {
    return (
      <div className="bg-white border border-[#E2E6ED] rounded-xl py-16 px-6 text-center">
        <Calendar className="w-8 h-8 text-[#64748B] mx-auto mb-3" />
        <h3 className="font-display text-lg font-semibold text-[#0F172A]">No scheduled tasks yet</h3>
        <p className="text-sm text-[#64748B] mt-1">
          Add tasks in the Checklist view or upload a brief PDF to generate a Gantt timeline.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & view controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#0F172A]">
            Project Gantt timeline
          </h2>
          <p className="text-sm text-[#475569] mt-0.5">
            {formatShortDate(timeline.minIso)} to {formatShortDate(timeline.maxIso)} · Click any bar to reschedule or reassign.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-0.5 p-1 bg-[#E9ECF2] rounded-lg">
            {(
              [
                ['phase', 'By Phase'],
                ['member', 'By Member'],
                ['date', 'By Due Date'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setGroupMode(key)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  groupMode === key
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-0.5 p-1 bg-[#E9ECF2] rounded-lg">
            {(
              [
                ['fit', 'Fit'],
                ['compact', 'Compact'],
                ['expanded', 'Days'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setZoomMode(key)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  zoomMode === key
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#475569]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-2.5 rounded-sm bg-[#3730A3]" />
          In progress
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-2.5 rounded-sm bg-[#CBD2DD]" />
          To do
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-2.5 rounded-sm bg-emerald-600" />
          Completed
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-2.5 rounded-sm bg-red-600" />
          Overdue
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rotate-45 bg-[#B45309] inline-block" />
          Milestone
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-0.5 h-3.5 bg-[#0F172A]" />
          Today ({formatShortDate(todayIso)})
        </span>
      </div>

      {/* Gantt surface */}
      <div className="bg-white border border-[#E2E6ED] rounded-xl overflow-hidden">
        <div className="overflow-x-auto timeline-scroll">
          <div style={{ minWidth: `${minChartWidthPx + 260}px` }}>
            {/* Top date ruler + milestone markers */}
            <div className="grid grid-cols-[260px_1fr] border-b border-[#E2E6ED] bg-[#F8FAFC]">
              <div className="px-4 py-3 text-xs font-medium text-[#64748B] flex items-end border-r border-[#E2E6ED]">
                Task / Assignee
              </div>

              <div className="relative h-14 select-none">
                {/* Date ticks */}
                {timeline.ticks.map((tick) => {
                  const left = (tick.dayIndex / timeline.totalDays) * 100;
                  return (
                    <div
                      key={tick.iso}
                      style={{ left: `${left}%` }}
                      className="absolute top-0 bottom-0 border-l border-[#E2E6ED] pl-1 pt-2"
                    >
                      <span className="text-[11px] font-mono text-[#64748B] whitespace-nowrap tabular-nums">
                        {tick.label}
                      </span>
                    </div>
                  );
                })}

                {/* Milestone diamonds */}
                {assignment.keyDeadlines.map((dl) => {
                  if (!dl.date) return null;
                  const left = pctLeft(dl.date);
                  const isFinal = dl.type === 'submission';
                  return (
                    <div
                      key={dl.id}
                      style={{ left: `${left}%` }}
                      title={`${dl.label} (${formatShortDate(dl.date)})`}
                      className="absolute bottom-2 -translate-x-1/2 flex flex-col items-center z-10"
                    >
                      <span
                        className={`w-2.5 h-2.5 rotate-45 block border border-white ${
                          isFinal ? 'bg-red-700' : 'bg-[#B45309]'
                        }`}
                      />
                    </div>
                  );
                })}

                {/* Today marker cap */}
                {timeline.todayIndex >= 0 && timeline.todayIndex <= timeline.totalDays && (
                  <div
                    style={{ left: `${(timeline.todayIndex / timeline.totalDays) * 100}%` }}
                    className="absolute top-0 bottom-0 w-px bg-[#0F172A] z-20"
                  >
                    <span className="absolute -translate-x-1/2 bottom-0.5 bg-[#0F172A] text-white text-[10px] font-mono px-1.5 py-0.5 rounded-sm whitespace-nowrap">
                      Today
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Grouped task rows */}
            {groupedRows.map((group) => (
              <div key={group.label}>
                <div className="grid grid-cols-[260px_1fr] bg-[#F6F7F9] border-b border-[#E2E6ED]">
                  <div className="px-4 py-2 text-xs font-semibold text-[#334155] border-r border-[#E2E6ED] flex items-center gap-2">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: group.color }}
                    />
                    <span className="truncate">{group.label}</span>
                    <span className="font-mono text-[#64748B] font-normal ml-auto tabular-nums">
                      {group.items.length}
                    </span>
                  </div>
                  <div className="relative">
                    {timeline.todayIndex >= 0 && timeline.todayIndex <= timeline.totalDays && (
                      <div
                        style={{ left: `${(timeline.todayIndex / timeline.totalDays) * 100}%` }}
                        className="absolute top-0 bottom-0 w-px bg-[#0F172A]/20 pointer-events-none"
                      />
                    )}
                  </div>
                </div>

                {group.items.map((task) => {
                  const member = task.assigneeId ? memberMap.get(task.assigneeId) : undefined;
                  const urgency = getDeadlineUrgency(task.dueDate, task.status, todayIso);
                  const left = pctLeft(task.startDate || task.dueDate);
                  const width = pctWidth(task.startDate, task.dueDate);

                  const barClass =
                    task.status === 'done'
                      ? 'bg-emerald-600 text-white'
                      : urgency.tone === 'overdue'
                        ? 'bg-red-600 text-white'
                        : task.status === 'in_progress'
                          ? 'bg-[#3730A3] text-white'
                          : 'bg-[#DCE1EE] text-[#0F172A] border border-[#B8C2D8]';

                  return (
                    <div
                      key={task.id}
                      className="grid grid-cols-[260px_1fr] border-b border-[#E2E6ED] last:border-b-0 hover:bg-[#FAFBFD] transition-colors"
                    >
                      {/* Left task label */}
                      <button
                        type="button"
                        onClick={() => onSelectTask(task)}
                        className="px-4 py-2.5 text-left border-r border-[#E2E6ED] flex items-center justify-between gap-2 min-w-0 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p
                            className={`text-xs font-medium truncate ${
                              task.status === 'done'
                                ? 'line-through text-[#64748B]'
                                : 'text-[#0F172A]'
                            }`}
                          >
                            {task.title}
                          </p>
                          <p className="text-[11px] font-mono text-[#64748B] tabular-nums mt-0.5">
                            {formatShortDate(task.startDate)} → {formatShortDate(task.dueDate)}
                          </p>
                        </div>

                        {member ? (
                          <span
                            title={member.name}
                            style={{ backgroundColor: member.color }}
                            className="w-6 h-6 rounded-full text-white text-[10px] font-semibold flex items-center justify-center shrink-0"
                          >
                            {getInitials(member.name)}
                          </span>
                        ) : (
                          <span className="text-[10px] text-[#64748B] shrink-0">—</span>
                        )}
                      </button>

                      {/* Right timeline track */}
                      <div className="relative h-12 flex items-center">
                        {/* Subtle grid lines */}
                        {timeline.ticks.map((tick) => (
                          <div
                            key={tick.iso}
                            style={{ left: `${(tick.dayIndex / timeline.totalDays) * 100}%` }}
                            className="absolute top-0 bottom-0 border-l border-[#E2E6ED]/60 pointer-events-none"
                          />
                        ))}

                        {/* Final deadline vertical guide */}
                        {timeline.finalIndex >= 0 && timeline.finalIndex <= timeline.totalDays && (
                          <div
                            style={{ left: `${(timeline.finalIndex / timeline.totalDays) * 100}%` }}
                            className="absolute top-0 bottom-0 border-l border-dashed border-red-400/70 pointer-events-none"
                          />
                        )}

                        {/* Today vertical guide */}
                        {timeline.todayIndex >= 0 && timeline.todayIndex <= timeline.totalDays && (
                          <div
                            style={{ left: `${(timeline.todayIndex / timeline.totalDays) * 100}%` }}
                            className="absolute top-0 bottom-0 w-px bg-[#0F172A]/40 pointer-events-none z-10"
                          />
                        )}

                        {/* Task Gantt bar */}
                        <button
                          type="button"
                          onClick={() => onSelectTask(task)}
                          style={{ left: `${left}%`, width: `${width}%` }}
                          title={`${task.title} · ${urgency.label} · ${task.estimatedHours}h${member ? ` · ${member.name}` : ''}`}
                          className={`absolute h-7 rounded-md px-2 flex items-center gap-1.5 text-[11px] font-medium overflow-hidden transition-transform hover:scale-[1.01] z-10 cursor-pointer ${barClass}`}
                        >
                          {task.status === 'done' && <Check className="w-3 h-3 shrink-0" />}
                          <span className="truncate whitespace-nowrap">
                            {task.estimatedHours}h · {urgency.tone === 'overdue' ? 'Overdue' : task.phase}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Key milestones summary row */}
      {assignment.keyDeadlines.length > 0 && (
        <section className="bg-white border border-[#E2E6ED] rounded-xl p-5">
          <h3 className="font-display text-sm font-semibold text-[#0F172A] mb-3">
            Key milestones extracted from brief
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {assignment.keyDeadlines.map((dl) => (
              <div key={dl.id} className="border border-[#E2E6ED] rounded-lg p-3.5">
                <div className="flex items-center justify-between gap-2 text-xs font-mono mb-1">
                  <span className={dl.type === 'submission' ? 'text-red-700 font-semibold' : 'text-[#B45309] font-medium'}>
                    {formatShortDate(dl.date)}
                  </span>
                  <span className="text-[#64748B] capitalize">{dl.type}</span>
                </div>
                <p className="text-sm font-medium text-[#0F172A]">{dl.label}</p>
                {dl.description && (
                  <p className="text-xs text-[#64748B] mt-1 leading-relaxed">{dl.description}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
