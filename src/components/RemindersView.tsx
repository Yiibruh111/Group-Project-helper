import { useMemo, useState } from 'react';
import { Bell, BellOff, Check, Clock, Send } from 'lucide-react';
import type { AssignmentRecord, MemberRecord, TaskRecord } from '../types';
import { addDaysIso, formatShortDate, getDeadlineUrgency, getTodayIso } from '../utils/dates';

interface RemindersViewProps {
  assignment: AssignmentRecord;
  tasks: TaskRecord[];
  members: MemberRecord[];
  notificationPermission: NotificationPermission | 'unsupported';
  onRequestPermission: () => Promise<NotificationPermission | 'unsupported'>;
  onSendTestNotification: () => Promise<boolean>;
  onUpdatePrefs: (prefs: { notifyLeadDays: number[]; notificationsEnabled: boolean }) => Promise<void>;
  onMarkDone: (taskId: string) => Promise<void>;
  onSnooze: (taskId: string, snoozedUntil: string) => Promise<void>;
  onSelectTask: (task: TaskRecord) => void;
}

export function RemindersView({
  assignment,
  tasks,
  members,
  notificationPermission,
  onRequestPermission,
  onSendTestNotification,
  onUpdatePrefs,
  onMarkDone,
  onSnooze,
  onSelectTask,
}: RemindersViewProps) {
  const todayIso = getTodayIso();
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  const memberMap = useMemo(() => {
    const map = new Map<string, MemberRecord>();
    members.forEach((m) => map.set(m.id, m));
    return map;
  }, [members]);

  const categorized = useMemo(() => {
    const active = tasks.filter((t) => t.status !== 'done' && t.dueDate);
    const overdue: TaskRecord[] = [];
    const soon: TaskRecord[] = [];
    const thisWeek: TaskRecord[] = [];
    const later: TaskRecord[] = [];

    active
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .forEach((t) => {
        const u = getDeadlineUrgency(t.dueDate, t.status, todayIso);
        if (u.tone === 'overdue') overdue.push(t);
        else if (u.daysLeft <= 2) soon.push(t);
        else if (u.daysLeft <= 7) thisWeek.push(t);
        else later.push(t);
      });

    return { overdue, soon, thisWeek, later };
  }, [tasks, todayIso]);

  const toggleLeadDay = async (day: number) => {
    const current = assignment.notifyLeadDays || [];
    const next = current.includes(day)
      ? current.filter((d) => d !== day)
      : [...current, day].sort((a, b) => a - b);
    await onUpdatePrefs({
      notifyLeadDays: next,
      notificationsEnabled: assignment.notificationsEnabled,
    });
  };

  const handleEnable = async () => {
    const result = await onRequestPermission();
    if (result === 'granted') {
      await onUpdatePrefs({
        notifyLeadDays: assignment.notifyLeadDays,
        notificationsEnabled: true,
      });
      setStatusFeedback('Browser push notifications enabled for upcoming deadlines.');
    } else if (result === 'denied') {
      setStatusFeedback(
        'Notifications are blocked in your browser settings. In-app reminders remain active below.'
      );
    } else {
      setStatusFeedback(
        'Your browser preview frame does not support system popups right now. In-app deadline alerts remain active.'
      );
    }
  };

  const handleTest = async () => {
    const sent = await onSendTestNotification();
    if (sent) {
      setStatusFeedback('Test notification sent! Check your browser or system notification tray.');
    } else {
      setStatusFeedback(
        'Could not display a system notification in this browser context. Allow notifications for this site to enable alerts.'
      );
    }
  };

  const renderGroup = (
    title: string,
    items: TaskRecord[],
    accentClass: string,
    emptyHint: string
  ) => (
    <section className="bg-white border border-[#E2E6ED] rounded-xl overflow-hidden">
      <div className="px-5 py-3 bg-[#F8FAFC] border-b border-[#E2E6ED] flex items-center justify-between">
        <h3 className={`text-sm font-semibold ${accentClass}`}>{title}</h3>
        <span className="font-mono text-xs text-[#64748B] tabular-nums">{items.length}</span>
      </div>
      {items.length === 0 ? (
        <p className="px-5 py-5 text-xs text-[#64748B]">{emptyHint}</p>
      ) : (
        <div className="divide-y divide-[#E2E6ED]">
          {items.map((task) => {
            const member = task.assigneeId ? memberMap.get(task.assigneeId) : undefined;
            const urgency = getDeadlineUrgency(task.dueDate, task.status, todayIso);
            const isSnoozed = Boolean(task.snoozedUntil && task.snoozedUntil > todayIso);

            return (
              <div
                key={task.id}
                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => onSelectTask(task)}
                    className="text-sm font-medium text-[#0F172A] hover:text-[#3730A3] text-left cursor-pointer"
                  >
                    {task.title}
                  </button>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#64748B]">
                    <span className="font-mono tabular-nums">{urgency.label}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatShortDate(task.dueDate)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{member ? member.name : 'Unassigned'}</span>
                    {isSnoozed && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#3730A3]">
                          Snoozed until {formatShortDate(task.snoozedUntil)}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void onSnooze(task.id, addDaysIso(todayIso, 1))}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-[#E2E6ED] text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer whitespace-nowrap"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    Snooze 1d
                  </button>
                  <button
                    type="button"
                    onClick={() => void onMarkDone(task.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Done
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-[#0F172A]">
          Deadline reminders &amp; notifications
        </h2>
        <p className="text-sm text-[#475569] mt-0.5">
          Control browser push alerts and review upcoming due dates in one focused feed.
        </p>
      </div>

      {/* Push notification preferences */}
      <section className="bg-white border border-[#E2E6ED] rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E2E6ED]">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#EEF2FF] text-[#3730A3] flex items-center justify-center shrink-0">
              {notificationPermission === 'granted' && assignment.notificationsEnabled ? (
                <Bell className="w-5 h-5" />
              ) : (
                <BellOff className="w-5 h-5" />
              )}
            </div>
            <div>
              <h3 className="font-display text-base font-semibold text-[#0F172A]">
                Browser push notifications
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Current status:{' '}
                <span className="font-medium text-[#0F172A]">
                  {notificationPermission === 'granted'
                    ? assignment.notificationsEnabled
                      ? 'Enabled'
                      : 'Paused for this assignment'
                    : notificationPermission === 'denied'
                      ? 'Blocked in browser settings'
                      : notificationPermission === 'unsupported'
                        ? 'Unavailable in this browser frame (in-app alerts active)'
                        : 'Not yet enabled'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {notificationPermission !== 'granted' ? (
              <button
                type="button"
                onClick={() => void handleEnable()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#3730A3] text-white hover:bg-[#312E81] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Bell className="w-3.5 h-3.5" />
                Enable notifications
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  void onUpdatePrefs({
                    notifyLeadDays: assignment.notifyLeadDays,
                    notificationsEnabled: !assignment.notificationsEnabled,
                  })
                }
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E2E6ED] text-[#334155] hover:bg-[#F8FAFC] cursor-pointer whitespace-nowrap"
              >
                {assignment.notificationsEnabled ? 'Pause alerts' : 'Resume alerts'}
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleTest()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E2E6ED] text-[#334155] hover:bg-[#F8FAFC] cursor-pointer whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              Send test alert
            </button>
          </div>
        </div>

        <div>
          <p className="text-xs font-medium text-[#334155] mb-2.5">Notify me ahead of deadlines:</p>
          <div className="flex flex-wrap gap-3">
            {[1, 2, 3, 7, 14].map((day) => {
              const active = (assignment.notifyLeadDays || []).includes(day);
              return (
                <label
                  key={day}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                    active
                      ? 'border-[#3730A3] bg-[#EEF2FF] text-[#3730A3]'
                      : 'border-[#E2E6ED] bg-white text-[#475569] hover:border-[#CBD2DD]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={() => void toggleLeadDay(day)}
                    className="sr-only"
                  />
                  <span>
                    {day} day{day === 1 ? '' : 's'} before
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        {statusFeedback && (
          <p className="text-xs text-[#334155] bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg px-3.5 py-2.5">
            {statusFeedback}
          </p>
        )}
      </section>

      {/* Deadline feed */}
      <div className="grid grid-cols-1 gap-4">
        {categorized.overdue.length > 0 &&
          renderGroup(
            'Overdue tasks',
            categorized.overdue,
            'text-red-700',
            'Nothing overdue.'
          )}
        {renderGroup(
          'Due within 48 hours',
          categorized.soon,
          'text-amber-800',
          'No tasks due in the next 48 hours.'
        )}
        {renderGroup(
          'Upcoming this week',
          categorized.thisWeek,
          'text-[#0F172A]',
          'No additional tasks due in the next 7 days.'
        )}
        {renderGroup(
          'Scheduled later',
          categorized.later,
          'text-[#475569]',
          'No later tasks remaining.'
        )}
      </div>
    </div>
  );
}
