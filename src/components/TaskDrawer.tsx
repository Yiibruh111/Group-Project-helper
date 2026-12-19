import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import type { MemberRecord, RubricCriterion, TaskPriority, TaskRecord, TaskStatus } from '../types';

interface TaskDrawerProps {
  task: TaskRecord | null;
  members: MemberRecord[];
  rubrics: RubricCriterion[];
  onClose: () => void;
  onSave: (
    taskId: string,
    updates: Partial<
      Pick<
        TaskRecord,
        | 'title'
        | 'description'
        | 'plainExplanation'
        | 'phase'
        | 'rubricCriterion'
        | 'deliverable'
        | 'status'
        | 'priority'
        | 'estimatedHours'
        | 'startDate'
        | 'dueDate'
        | 'assigneeId'
      >
    >
  ) => Promise<void>;
  onDelete: (taskId: string) => Promise<void>;
}

export function TaskDrawer({ task, members, rubrics, onClose, onSave, onDelete }: TaskDrawerProps) {
  const [title, setTitle] = useState('');
  const [phase, setPhase] = useState('');
  const [plainExplanation, setPlainExplanation] = useState('');
  const [description, setDescription] = useState('');
  const [deliverable, setDeliverable] = useState('');
  const [rubricCriterion, setRubricCriterion] = useState('');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [estimatedHours, setEstimatedHours] = useState('2');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!task) return;
    setTitle(task.title);
    setPhase(task.phase);
    setPlainExplanation(task.plainExplanation);
    setDescription(task.description);
    setDeliverable(task.deliverable);
    setRubricCriterion(task.rubricCriterion);
    setStatus(task.status);
    setPriority(task.priority);
    setEstimatedHours(String(task.estimatedHours));
    setStartDate(task.startDate);
    setDueDate(task.dueDate);
    setAssigneeId(task.assigneeId);
  }, [task]);

  if (!task) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const normalizedStart = startDate && dueDate && startDate > dueDate ? dueDate : startDate;
      await onSave(task.id, {
        title: title.trim(),
        phase: phase.trim() || 'General',
        plainExplanation: plainExplanation.trim(),
        description: description.trim(),
        deliverable: deliverable.trim(),
        rubricCriterion,
        status,
        priority,
        estimatedHours: Math.max(0, Math.min(500, Number(estimatedHours) || 0)),
        startDate: normalizedStart,
        dueDate,
        assigneeId,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/35 backdrop-blur-[1px]">
      <div
        className="flex-1"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className="w-full max-w-md bg-white border-l border-[#E2E6ED] h-full flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-drawer-title"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E6ED]">
          <h2 id="task-drawer-title" className="font-display text-base font-semibold text-[#0F172A]">
            Edit task details
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#EFF2F6] cursor-pointer"
            aria-label="Close task editor"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#475569]">Task title</span>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E6ED] rounded-lg focus:border-[#3730A3] focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#475569]">Status</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full px-3 py-2 text-sm border border-[#E2E6ED] rounded-lg bg-white focus:border-[#3730A3] focus:outline-none"
              >
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="done">Done</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#475569]">Priority</span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full px-3 py-2 text-sm border border-[#E2E6ED] rounded-lg bg-white focus:border-[#3730A3] focus:outline-none"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#475569]">Start date</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-[#E2E6ED] rounded-lg focus:border-[#3730A3] focus:outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#475569]">Due date</span>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-[#E2E6ED] rounded-lg focus:border-[#3730A3] focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#475569]">Assigned to</span>
              <select
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E2E6ED] rounded-lg bg-white focus:border-[#3730A3] focus:outline-none"
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#475569]">Estimated hours</span>
              <input
                type="number"
                min="0"
                max="500"
                step="0.5"
                value={estimatedHours}
                onChange={(e) => setEstimatedHours(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-[#E2E6ED] rounded-lg focus:border-[#3730A3] focus:outline-none tabular-nums"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#475569]">Phase</span>
              <input
                type="text"
                value={phase}
                onChange={(e) => setPhase(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E2E6ED] rounded-lg focus:border-[#3730A3] focus:outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#475569]">Rubric link</span>
              <select
                value={rubricCriterion}
                onChange={(e) => setRubricCriterion(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E2E6ED] rounded-lg bg-white focus:border-[#3730A3] focus:outline-none"
              >
                <option value="">None</option>
                {rubrics.map((r) => (
                  <option key={r.id} value={r.criterion}>
                    {r.criterion}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#475569]">Plain-English guide</span>
            <textarea
              rows={3}
              value={plainExplanation}
              onChange={(e) => setPlainExplanation(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E6ED] rounded-lg focus:border-[#3730A3] focus:outline-none"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#475569]">Original instruction note</span>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E6ED] rounded-lg focus:border-[#3730A3] focus:outline-none"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#475569]">Deliverable</span>
            <input
              type="text"
              value={deliverable}
              onChange={(e) => setDeliverable(e.target.value)}
              placeholder="e.g., 1-page site map & photo sheet"
              className="w-full px-3 py-2 text-sm border border-[#E2E6ED] rounded-lg focus:border-[#3730A3] focus:outline-none"
            />
          </label>

          <div className="pt-4 border-t border-[#E2E6ED] flex items-center justify-between">
            <button
              type="button"
              onClick={async () => {
                await onDelete(task.id);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete task
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-medium text-[#475569] hover:bg-[#EFF2F6] rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3730A3] text-white hover:bg-[#312E81] disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </div>
        </form>
      </aside>
    </div>
  );
}
