import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  AssignmentRecord,
  KeyDeadline,
  MemberRecord,
  ParsedAssignmentPayload,
  RequirementItem,
  RubricCriterion,
  TaskPriority,
  TaskRecord,
  TaskStatus,
} from '../types';

function clamp(val: string, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

function safeDate(val: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(val ?? '') ? val : '';
}

function safeHex(val: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(val ?? '') ? val : '#3730A3';
}

export async function createAssignmentFromParsed(
  ownerId: string,
  payload: ParsedAssignmentPayload,
  initialMembers?: Array<{
    name: string;
    role: string;
    email: string;
    color: string;
    taskIndices: number[];
  }>
): Promise<string> {
  const assignmentsCol = collection(db, 'assignments');
  const assignmentRef = doc(assignmentsCol);
  const assignmentId = assignmentRef.id;

  const assignmentData = {
    ownerId,
    title: clamp(payload.title, 200) || 'Untitled Assignment',
    courseCode: clamp(payload.courseCode, 60),
    overviewSummary: clamp(payload.overviewSummary, 2500),
    sourceFileName: clamp(payload.sourceFileName, 200),
    finalDeadline: safeDate(payload.finalDeadline),
    keyDeadlines: (payload.keyDeadlines || []).slice(0, 20),
    requirements: (payload.requirements || []).slice(0, 40),
    rubrics: (payload.rubrics || []).slice(0, 30),
    notifyLeadDays: [1, 3, 7],
    notificationsEnabled: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  // Write parent document FIRST so subcollection security rule get()/exists() sees it
  try {
    await setDoc(assignmentRef, assignmentData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `assignments/${assignmentId}`);
  }

  // Create optional members and tasks in a single batch
  const batch = writeBatch(db);
  const taskIndexToMemberId = new Map<number, string>();

  if (initialMembers && initialMembers.length > 0) {
    for (const m of initialMembers) {
      const mRef = doc(collection(db, 'assignments', assignmentId, 'members'));
      m.taskIndices.forEach((idx) => taskIndexToMemberId.set(idx, mRef.id));
      batch.set(mRef, {
        assignmentId,
        ownerId,
        name: clamp(m.name, 100) || 'Team Member',
        role: clamp(m.role, 100),
        email: clamp(m.email, 160),
        color: safeHex(m.color),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  const tasks = (payload.tasks || []).slice(0, 40);
  tasks.forEach((t, idx) => {
    const tRef = doc(collection(db, 'assignments', assignmentId, 'tasks'));
    batch.set(tRef, {
      assignmentId,
      ownerId,
      title: clamp(t.title, 200) || `Task ${idx + 1}`,
      description: clamp(t.description, 1500),
      plainExplanation: clamp(t.plainExplanation, 1500),
      phase: clamp(t.phase, 80) || 'General',
      rubricCriterion: clamp(t.rubricCriterion, 160),
      deliverable: clamp(t.deliverable, 300),
      status: 'todo' as TaskStatus,
      priority: (['high', 'medium', 'low'].includes(t.priority) ? t.priority : 'medium') as TaskPriority,
      estimatedHours: Math.max(0, Math.min(500, Number(t.estimatedHours) || 0)),
      startDate: safeDate(t.startDate),
      dueDate: safeDate(t.dueDate),
      assigneeId: taskIndexToMemberId.get(idx) ?? '',
      snoozedUntil: '',
      order: Math.max(0, Math.min(10000, idx)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `assignments/${assignmentId}/tasks`);
  }

  return assignmentId;
}

export async function updateAssignmentMeta(
  assignmentId: string,
  updates: {
    title: string;
    courseCode: string;
    overviewSummary: string;
    finalDeadline: string;
    keyDeadlines: KeyDeadline[];
  }
): Promise<void> {
  const path = `assignments/${assignmentId}`;
  try {
    await updateDoc(doc(db, 'assignments', assignmentId), {
      title: clamp(updates.title, 200) || 'Untitled Assignment',
      courseCode: clamp(updates.courseCode, 60),
      overviewSummary: clamp(updates.overviewSummary, 2500),
      finalDeadline: safeDate(updates.finalDeadline),
      keyDeadlines: updates.keyDeadlines.slice(0, 20),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateAssignmentRequirements(
  assignmentId: string,
  requirements: RequirementItem[]
): Promise<void> {
  const path = `assignments/${assignmentId}`;
  try {
    await updateDoc(doc(db, 'assignments', assignmentId), {
      requirements: requirements.slice(0, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateAssignmentRubrics(
  assignmentId: string,
  rubrics: RubricCriterion[]
): Promise<void> {
  const path = `assignments/${assignmentId}`;
  try {
    await updateDoc(doc(db, 'assignments', assignmentId), {
      rubrics: rubrics.slice(0, 30),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateNotificationPrefs(
  assignmentId: string,
  prefs: { notifyLeadDays: number[]; notificationsEnabled: boolean }
): Promise<void> {
  const path = `assignments/${assignmentId}`;
  try {
    await updateDoc(doc(db, 'assignments', assignmentId), {
      notifyLeadDays: prefs.notifyLeadDays.slice(0, 5),
      notificationsEnabled: prefs.notificationsEnabled,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteAssignmentCascade(ownerId: string, assignmentId: string): Promise<void> {
  const tasksRef = collection(db, 'assignments', assignmentId, 'tasks');
  const membersRef = collection(db, 'assignments', assignmentId, 'members');
  try {
    const [taskSnap, memberSnap] = await Promise.all([
      getDocs(query(tasksRef, where('ownerId', '==', ownerId), limit(100))),
      getDocs(query(membersRef, where('ownerId', '==', ownerId), limit(100))),
    ]);
    const batch = writeBatch(db);
    taskSnap.forEach((d) => batch.delete(d.ref));
    memberSnap.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'assignments', assignmentId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `assignments/${assignmentId}`);
  }
}

export async function createTask(
  ownerId: string,
  assignmentId: string,
  task: Omit<TaskRecord, 'id' | 'assignmentId' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const ref = doc(collection(db, 'assignments', assignmentId, 'tasks'));
  try {
    await setDoc(ref, {
      assignmentId,
      ownerId,
      title: clamp(task.title, 200) || 'New Task',
      description: clamp(task.description, 1500),
      plainExplanation: clamp(task.plainExplanation, 1500),
      phase: clamp(task.phase, 80) || 'General',
      rubricCriterion: clamp(task.rubricCriterion, 160),
      deliverable: clamp(task.deliverable, 300),
      status: task.status,
      priority: task.priority,
      estimatedHours: Math.max(0, Math.min(500, Number(task.estimatedHours) || 0)),
      startDate: safeDate(task.startDate),
      dueDate: safeDate(task.dueDate),
      assigneeId: task.assigneeId || '',
      snoozedUntil: safeDate(task.snoozedUntil),
      order: Math.max(0, Math.min(10000, Math.round(task.order))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `assignments/${assignmentId}/tasks/${ref.id}`);
  }
}

export async function updateTaskStatus(
  assignmentId: string,
  taskId: string,
  status: TaskStatus
): Promise<void> {
  const path = `assignments/${assignmentId}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'assignments', assignmentId, 'tasks', taskId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateTaskAssignee(
  assignmentId: string,
  taskId: string,
  assigneeId: string
): Promise<void> {
  const path = `assignments/${assignmentId}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'assignments', assignmentId, 'tasks', taskId), {
      assigneeId: assigneeId || '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateTaskDates(
  assignmentId: string,
  taskId: string,
  startDate: string,
  dueDate: string
): Promise<void> {
  const path = `assignments/${assignmentId}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'assignments', assignmentId, 'tasks', taskId), {
      startDate: safeDate(startDate),
      dueDate: safeDate(dueDate),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateTaskSnooze(
  assignmentId: string,
  taskId: string,
  snoozedUntil: string
): Promise<void> {
  const path = `assignments/${assignmentId}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'assignments', assignmentId, 'tasks', taskId), {
      snoozedUntil: safeDate(snoozedUntil),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateTaskFull(
  assignmentId: string,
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
      | 'snoozedUntil'
      | 'order'
    >
  >
): Promise<void> {
  const path = `assignments/${assignmentId}/tasks/${taskId}`;
  const cleaned: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.title !== undefined) cleaned.title = clamp(updates.title, 200) || 'Task';
  if (updates.description !== undefined) cleaned.description = clamp(updates.description, 1500);
  if (updates.plainExplanation !== undefined) cleaned.plainExplanation = clamp(updates.plainExplanation, 1500);
  if (updates.phase !== undefined) cleaned.phase = clamp(updates.phase, 80) || 'General';
  if (updates.rubricCriterion !== undefined) cleaned.rubricCriterion = clamp(updates.rubricCriterion, 160);
  if (updates.deliverable !== undefined) cleaned.deliverable = clamp(updates.deliverable, 300);
  if (updates.status !== undefined) cleaned.status = updates.status;
  if (updates.priority !== undefined) cleaned.priority = updates.priority;
  if (updates.estimatedHours !== undefined)
    cleaned.estimatedHours = Math.max(0, Math.min(500, Number(updates.estimatedHours) || 0));
  if (updates.startDate !== undefined) cleaned.startDate = safeDate(updates.startDate);
  if (updates.dueDate !== undefined) cleaned.dueDate = safeDate(updates.dueDate);
  if (updates.assigneeId !== undefined) cleaned.assigneeId = updates.assigneeId || '';
  if (updates.snoozedUntil !== undefined) cleaned.snoozedUntil = safeDate(updates.snoozedUntil);
  if (updates.order !== undefined) cleaned.order = Math.max(0, Math.min(10000, Math.round(updates.order)));

  try {
    await updateDoc(doc(db, 'assignments', assignmentId, 'tasks', taskId), cleaned);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteTask(assignmentId: string, taskId: string): Promise<void> {
  const path = `assignments/${assignmentId}/tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'assignments', assignmentId, 'tasks', taskId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createMember(
  ownerId: string,
  assignmentId: string,
  member: { name: string; role: string; email: string; color: string }
): Promise<string> {
  const ref = doc(collection(db, 'assignments', assignmentId, 'members'));
  try {
    await setDoc(ref, {
      assignmentId,
      ownerId,
      name: clamp(member.name, 100) || 'Team Member',
      role: clamp(member.role, 100),
      email: clamp(member.email, 160),
      color: safeHex(member.color),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `assignments/${assignmentId}/members/${ref.id}`);
  }
}

export async function updateMember(
  assignmentId: string,
  memberId: string,
  updates: { name: string; role: string; email: string; color: string }
): Promise<void> {
  const path = `assignments/${assignmentId}/members/${memberId}`;
  try {
    await updateDoc(doc(db, 'assignments', assignmentId, 'members', memberId), {
      name: clamp(updates.name, 100) || 'Team Member',
      role: clamp(updates.role, 100),
      email: clamp(updates.email, 160),
      color: safeHex(updates.color),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function removeMemberAndUnassign(
  assignmentId: string,
  memberId: string,
  assignedTaskIds: string[]
): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const taskId of assignedTaskIds) {
      batch.update(doc(db, 'assignments', assignmentId, 'tasks', taskId), {
        assigneeId: '',
        updatedAt: serverTimestamp(),
      });
    }
    batch.delete(doc(db, 'assignments', assignmentId, 'members', memberId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `assignments/${assignmentId}/members/${memberId}`);
  }
}

export async function batchAssignTasks(
  assignmentId: string,
  assignments: Array<{ taskId: string; assigneeId: string }>
): Promise<void> {
  if (assignments.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const item of assignments) {
      batch.update(doc(db, 'assignments', assignmentId, 'tasks', item.taskId), {
        assigneeId: item.assigneeId,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `assignments/${assignmentId}/tasks`);
  }
}

export type { AssignmentRecord, MemberRecord, TaskRecord };
