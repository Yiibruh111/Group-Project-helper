export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDaysIso(iso: string, delta: number): string {
  const dt = parseIsoDate(iso);
  dt.setDate(dt.getDate() + delta);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function diffDays(fromIso: string, toIso: string): number {
  const a = parseIsoDate(fromIso);
  const b = parseIsoDate(toIso);
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

export function formatShortDate(iso: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return 'Unscheduled';
  const dt = parseIsoDate(iso);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatFullDate(iso: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return 'No date set';
  const dt = parseIsoDate(iso);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function getDeadlineUrgency(dueDate: string, status: string, todayIso: string): {
  label: string;
  tone: 'done' | 'overdue' | 'soon' | 'week' | 'later' | 'none';
  daysLeft: number;
} {
  if (status === 'done') {
    return { label: 'Completed', tone: 'done', daysLeft: 999 };
  }
  if (!dueDate) {
    return { label: 'No due date', tone: 'none', daysLeft: 999 };
  }
  const days = diffDays(todayIso, dueDate);
  if (days < 0) {
    const abs = Math.abs(days);
    return { label: `${abs}d overdue`, tone: 'overdue', daysLeft: days };
  }
  if (days === 0) return { label: 'Due today', tone: 'soon', daysLeft: 0 };
  if (days === 1) return { label: 'Due tomorrow', tone: 'soon', daysLeft: 1 };
  if (days <= 3) return { label: `Due in ${days}d`, tone: 'soon', daysLeft: days };
  if (days <= 7) return { label: `Due in ${days}d`, tone: 'week', daysLeft: days };
  return { label: `${formatShortDate(dueDate)}`, tone: 'later', daysLeft: days };
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const MEMBER_PALETTE = [
  '#3730A3', // Deep Indigo
  '#0F766E', // Slate Teal
  '#B45309', // Warm Ochre
  '#9F1239', // Muted Crimson
  '#1D4ED8', // Cobalt Blue
  '#6D28D9', // Royal Violet
  '#15803D', // Forest Green
  '#475569', // Steel Slate
];
