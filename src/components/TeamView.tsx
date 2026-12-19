import React, { useMemo, useState } from 'react';
import { Scale, Trash2, UserPlus } from 'lucide-react';
import type { MemberRecord, TaskRecord } from '../types';
import {
  formatShortDate,
  getDeadlineUrgency,
  getInitials,
  getTodayIso,
  MEMBER_PALETTE,
} from '../utils/dates';

interface TeamViewProps {
  members: MemberRecord[];
  tasks: TaskRecord[];
  onAddMember: (member: { name: string; role: string; email: string; color: string }) => Promise<void>;
  onUpdateMember: (
    memberId: string,
    updates: { name: string; role: string; email: string; color: string }
  ) => Promise<void>;
  onRemoveMember: (memberId: string, assignedTaskIds: string[]) => Promise<void>;
  onBatchAssign: (assignments: Array<{ taskId: string; assigneeId: string }>) => Promise<void>;
  onFilterMemberTasks: (memberId: string) => void;
}

export function TeamView({
  members,
  tasks,
  onAddMember,
  onUpdateMember,
  onRemoveMember,
  onBatchAssign,
  onFilterMemberTasks,
}: TeamViewProps) {
  const todayIso = getTodayIso();
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [email, setEmail] = useState('');
  const [color, setColor] = useState(MEMBER_PALETTE[members.length % MEMBER_PALETTE.length]);
  const [saving, setSaving] = useState(false);
  const [balancing, setBalancing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState('');
  const [editEmail, setEditEmail] = useState('');

  const unassignedTasks = useMemo(
    () => tasks.filter((t) => !t.assigneeId && t.status !== 'done'),
    [tasks]
  );

  const memberStats = useMemo(() => {
    return members.map((member) => {
      const owned = tasks.filter((t) => t.assigneeId === member.id);
      const done = owned.filter((t) => t.status === 'done').length;
      const totalHours = owned.reduce((s, t) => s + (Number(t.estimatedHours) || 0), 0);
      const remainingHours = owned
        .filter((t) => t.status !== 'done')
        .reduce((s, t) => s + (Number(t.estimatedHours) || 0), 0);
      const overdue = owned.filter(
        (t) => getDeadlineUrgency(t.dueDate, t.status, todayIso).tone === 'overdue'
      ).length;
      const nextDue = owned
        .filter((t) => t.status !== 'done' && t.dueDate)
        .map((t) => t.dueDate)
        .sort()[0];
      return {
        member,
        taskIds: owned.map((t) => t.id),
        totalTasks: owned.length,
        doneTasks: done,
        totalHours,
        remainingHours,
        overdue,
        nextDue,
      };
    });
  }, [members, tasks, todayIso]);

  const maxHours = Math.max(
    1,
    ...memberStats.map((s) => s.totalHours)
  );

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onAddMember({
        name: name.trim(),
        role: role.trim(),
        email: email.trim(),
        color,
      });
      setName('');
      setRole('');
      setEmail('');
      setColor(MEMBER_PALETTE[(members.length + 1) % MEMBER_PALETTE.length]);
    } finally {
      setSaving(false);
    }
  };

  const handleAutoBalance = async () => {
    if (members.length === 0 || unassignedTasks.length === 0) return;
    setBalancing(true);
    try {
      // Greedy load balancing by fewest remaining hours
      const load = new Map<string, number>();
      memberStats.forEach((s) => load.set(s.member.id, s.remainingHours));

      const sortedUnassigned = [...unassignedTasks].sort(
        (a, b) => (Number(b.estimatedHours) || 0) - (Number(a.estimatedHours) || 0)
      );

      const updates: Array<{ taskId: string; assigneeId: string }> = [];
      for (const task of sortedUnassigned) {
        let bestId = members[0].id;
        let bestLoad = Infinity;
        for (const m of members) {
          const cur = load.get(m.id) ?? 0;
          if (cur < bestLoad) {
            bestLoad = cur;
            bestId = m.id;
          }
        }
        updates.push({ taskId: task.id, assigneeId: bestId });
        load.set(bestId, bestLoad + (Number(task.estimatedHours) || 1));
      }

      await onBatchAssign(updates);
    } finally {
      setBalancing(false);
    }
  };

  const startEdit = (m: MemberRecord) => {
    setEditingId(m.id);
    setEditName(m.name);
    setEditRole(m.role);
    setEditEmail(m.email);
  };

  const saveEdit = async (m: MemberRecord) => {
    if (!editName.trim()) return;
    await onUpdateMember(m.id, {
      name: editName.trim(),
      role: editRole.trim(),
      email: editEmail.trim(),
      color: m.color,
    });
    setEditingId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#0F172A]">
            Groupmates &amp; workload
          </h2>
          <p className="text-sm text-[#475569] mt-0.5">
            Add team members, monitor hours fairly, and distribute unassigned tasks automatically.
          </p>
        </div>

        {members.length > 0 && unassignedTasks.length > 0 && (
          <button
            type="button"
            disabled={balancing}
            onClick={() => void handleAutoBalance()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#3730A3] text-white hover:bg-[#312E81] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Scale className="w-4 h-4" />
            {balancing
              ? 'Balancing...'
              : `Auto-assign ${unassignedTasks.length} unassigned`}
          </button>
        )}
      </div>

      {/* Add groupmate form */}
      <form
        onSubmit={handleAdd}
        className="bg-white border border-[#E2E6ED] rounded-xl p-5"
      >
        <p className="text-xs font-semibold text-[#334155] mb-3 flex items-center gap-1.5">
          <UserPlus className="w-3.5 h-3.5 text-[#3730A3]" />
          Add groupmate
        </p>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full name (e.g., Jordan Lee)"
            className="md:col-span-3 px-3 py-2 text-sm border border-[#E2E6ED] rounded-lg focus:border-[#3730A3] focus:outline-none"
          />
          <input
            type="text"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder="Role (e.g., Research, Slides)"
            className="md:col-span-3 px-3 py-2 text-sm border border-[#E2E6ED] rounded-lg focus:border-[#3730A3] focus:outline-none"
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email (optional, private to you)"
            className="md:col-span-3 px-3 py-2 text-sm border border-[#E2E6ED] rounded-lg focus:border-[#3730A3] focus:outline-none"
          />
          <div className="md:col-span-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              {MEMBER_PALETTE.slice(0, 5).map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setColor(hex)}
                  aria-label={`Choose color ${hex}`}
                  style={{ backgroundColor: hex }}
                  className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                    color === hex ? 'ring-2 ring-offset-2 ring-[#0F172A] scale-110' : 'opacity-80 hover:opacity-100'
                  }`}
                />
              ))}
            </div>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F172A] text-white hover:bg-[#1E293B] disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              {saving ? 'Adding...' : 'Add'}
            </button>
          </div>
        </div>
      </form>

      {/* Roster grid */}
      {members.length === 0 ? (
        <div className="bg-white border border-[#E2E6ED] rounded-xl py-14 px-6 text-center">
          <p className="font-display text-base font-semibold text-[#0F172A] mb-1">
            No groupmates added yet
          </p>
          <p className="text-sm text-[#64748B]">
            Add your teammates above to assign checklist tasks and balance workload hours.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {memberStats.map((stat) => {
            const { member } = stat;
            const loadPct = Math.round((stat.totalHours / maxHours) * 100);
            const isEditing = editingId === member.id;

            return (
              <div
                key={member.id}
                className="bg-white border border-[#E2E6ED] rounded-xl p-5 space-y-4"
              >
                {isEditing ? (
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full px-3 py-1.5 text-sm border border-[#E2E6ED] rounded-lg"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={editRole}
                        onChange={(e) => setEditRole(e.target.value)}
                        placeholder="Role"
                        className="px-3 py-1.5 text-sm border border-[#E2E6ED] rounded-lg"
                      />
                      <input
                        type="email"
                        value={editEmail}
                        onChange={(e) => setEditEmail(e.target.value)}
                        placeholder="Email"
                        className="px-3 py-1.5 text-sm border border-[#E2E6ED] rounded-lg"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3 py-1.5 text-xs text-[#475569] hover:bg-[#EFF2F6] rounded-lg cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => void saveEdit(member)}
                        className="px-3 py-1.5 text-xs font-semibold bg-[#3730A3] text-white rounded-lg cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        style={{ backgroundColor: member.color }}
                        className="w-10 h-10 rounded-full text-white text-sm font-semibold flex items-center justify-center shrink-0"
                      >
                        {getInitials(member.name)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-display text-base font-semibold text-[#0F172A] truncate">
                          {member.name}
                        </h3>
                        <p className="text-xs text-[#64748B] truncate">
                          {member.role || 'Team Member'}
                          {member.email ? ` · ${member.email}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEdit(member)}
                        className="px-2.5 py-1 text-xs font-medium text-[#475569] hover:text-[#0F172A] hover:bg-[#EFF2F6] rounded-md cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void onRemoveMember(member.id, stat.taskIds)}
                        aria-label={`Remove ${member.name}`}
                        title="Remove member and unassign their tasks"
                        className="p-1.5 text-[#64748B] hover:text-red-700 hover:bg-red-50 rounded-md cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Workload bar */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-[#475569]">Assigned effort</span>
                    <span className="font-mono text-[#0F172A] font-medium tabular-nums">
                      {stat.totalHours.toFixed(1)}h total · {stat.remainingHours.toFixed(1)}h left
                    </span>
                  </div>
                  <div className="h-2 bg-[#EFF2F6] rounded-full overflow-hidden">
                    <div
                      style={{ width: `${loadPct}%`, backgroundColor: member.color }}
                      className="h-full rounded-full transition-all duration-300"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E2E6ED] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-3 text-[#475569] font-mono tabular-nums">
                    <span>
                      {stat.doneTasks}/{stat.totalTasks} done
                    </span>
                    {stat.overdue > 0 && (
                      <span className="text-red-700 font-semibold">{stat.overdue} overdue</span>
                    )}
                    {stat.nextDue && (
                      <span>Next: {formatShortDate(stat.nextDue)}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onFilterMemberTasks(member.id)}
                    className="font-medium text-[#3730A3] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    View tasks
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Unassigned callout row */}
      {unassignedTasks.length > 0 && (
        <div className="bg-white border border-[#E2E6ED] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#0F172A]">
              {unassignedTasks.length} active task{unassignedTasks.length === 1 ? '' : 's'} still unassigned
            </p>
            <p className="text-xs text-[#64748B] mt-0.5">
              Assign manually in the Checklist tab or use Auto-assign to spread effort evenly.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onFilterMemberTasks('unassigned')}
            className="text-xs font-semibold text-[#3730A3] hover:underline cursor-pointer whitespace-nowrap"
          >
            Show unassigned tasks
          </button>
        </div>
      )}
    </div>
  );
}
