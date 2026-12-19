export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type TaskPriority = 'high' | 'medium' | 'low';
export type DeadlineType = 'checkpoint' | 'draft' | 'presentation' | 'submission';
export type ViewTab = 'checklist' | 'rubric' | 'gantt' | 'team' | 'reminders';

export interface KeyDeadline {
  id: string;
  label: string;
  date: string; // YYYY-MM-DD
  type: DeadlineType;
  description: string;
}

export interface RequirementItem {
  id: string;
  title: string;
  originalText: string;
  plainExplanation: string;
  actionTip: string;
  checked: boolean;
}

export interface RubricCriterion {
  id: string;
  criterion: string;
  weightPercent: number;
  originalDescription: string;
  plainExplanation: string;
  fullMarksGuide: string;
  commonPitfall: string;
}

export interface AssignmentRecord {
  id: string;
  ownerId: string;
  title: string;
  courseCode: string;
  overviewSummary: string;
  sourceFileName: string;
  finalDeadline: string; // YYYY-MM-DD
  keyDeadlines: KeyDeadline[];
  requirements: RequirementItem[];
  rubrics: RubricCriterion[];
  notifyLeadDays: number[];
  notificationsEnabled: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TaskRecord {
  id: string;
  assignmentId: string;
  ownerId: string;
  title: string;
  description: string;
  plainExplanation: string;
  phase: string;
  rubricCriterion: string;
  deliverable: string;
  status: TaskStatus;
  priority: TaskPriority;
  estimatedHours: number;
  startDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  assigneeId: string; // member doc id or ''
  snoozedUntil: string; // YYYY-MM-DD or ''
  order: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MemberRecord {
  id: string;
  assignmentId: string;
  ownerId: string;
  name: string;
  role: string;
  email: string;
  color: string; // #RRGGBB
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ParsedAssignmentPayload {
  title: string;
  courseCode: string;
  overviewSummary: string;
  sourceFileName: string;
  finalDeadline: string;
  keyDeadlines: KeyDeadline[];
  requirements: RequirementItem[];
  rubrics: RubricCriterion[];
  tasks: Array<{
    title: string;
    phase: string;
    description: string;
    plainExplanation: string;
    rubricCriterion: string;
    deliverable: string;
    priority: TaskPriority;
    estimatedHours: number;
    startDate: string;
    dueDate: string;
    order: number;
  }>;
}
