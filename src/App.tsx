import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  AlertCircle,
  Bell,
  FileUp,
  LogOut,
  Menu,
  Trash2,
  X,
} from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './lib/firebase';
import {
  batchAssignTasks,
  createAssignmentFromParsed,
  createMember,
  createTask,
  deleteAssignmentCascade,
  deleteTask,
  removeMemberAndUnassign,
  updateAssignmentRequirements,
  updateAssignmentRubrics,
  updateMember,
  updateNotificationPrefs,
  updateTaskAssignee,
  updateTaskDates,
  updateTaskFull,
  updateTaskSnooze,
  updateTaskStatus,
} from './lib/firestoreService';
import { buildSampleAssignment } from './data/sampleAssignment';
import type {
  AssignmentRecord,
  MemberRecord,
  ParsedAssignmentPayload,
  RequirementItem,
  RubricCriterion,
  TaskPriority,
  TaskRecord,
  TaskStatus,
  ViewTab,
} from './types';
import { formatShortDate, getDeadlineUrgency, getTodayIso } from './utils/dates';
import { SignInLanding } from './components/SignInLanding';
import { PdfUploadModal } from './components/PdfUploadModal';
import { ChecklistView } from './components/ChecklistView';
import { RubricGuideView } from './components/RubricGuideView';
import { GanttView } from './components/GanttView';
import { TeamView } from './components/TeamView';
import { RemindersView } from './components/RemindersView';
import { TaskDrawer } from './components/TaskDrawer';

function getInitialNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission;
}

const NAV_TABS: Array<{ key: ViewTab; label: string }> = [
  { key: 'checklist', label: 'Checklist' },
  { key: 'rubric', label: 'Rubric Guide' },
  { key: 'gantt', label: 'Gantt Chart' },
  { key: 'team', label: 'Team' },
  { key: 'reminders', label: 'Reminders' },
];

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [assignments, setAssignments] = useState<AssignmentRecord[]>([]);
  const [loadingAssignments, setLoadingAssignments] = useState(true);
  const [activeAssignmentId, setActiveAssignmentId] = useState<string | null>(null);

  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [activeTab, setActiveTab] = useState<ViewTab>('checklist');
  const [checklistMemberFilter, setChecklistMemberFilter] = useState<string>('all');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<TaskRecord | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'error' } | null>(null);
  const [bannerDismissedFor, setBannerDismissedFor] = useState<string | null>(null);
  const [loadingSample, setLoadingSample] = useState(false);

  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(getInitialNotificationPermission);
  const notifiedKeysRef = useRef<Set<string>>(new Set());

  const showToast = useCallback((text: string, tone: 'info' | 'error' = 'info') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((cur) => (cur?.text === text ? null : cur));
    }, 3600);
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setAssignments([]);
        setTasks([]);
        setMembers([]);
        setActiveAssignmentId(null);
        setLoadingAssignments(false);
      }
    });
    return unsub;
  }, []);

  // Assignments live listener (owner-scoped)
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) return;
    setLoadingAssignments(true);
    const q = query(
      collection(db, 'assignments'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const list: AssignmentRecord[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AssignmentRecord, 'id'>),
        }));
        list.sort((a, b) => (a.finalDeadline || '9999-99-99').localeCompare(b.finalDeadline || '9999-99-99'));
        setAssignments(list);
        setLoadingAssignments(false);
        setActiveAssignmentId((prev) => {
          if (prev && list.some((item) => item.id === prev)) return prev;
          return list[0]?.id ?? null;
        });
      },
      (error) => {
        setLoadingAssignments(false);
        handleFirestoreError(error, OperationType.LIST, 'assignments');
      }
    );
    return unsub;
  }, [authReady, uid]);

  // Tasks & members live listeners for active assignment
  useEffect(() => {
    if (!authReady || !uid || !activeAssignmentId) {
      setTasks([]);
      setMembers([]);
      setLoadingDetail(false);
      return;
    }

    setLoadingDetail(true);
    const tasksPath = `assignments/${activeAssignmentId}/tasks`;
    const membersPath = `assignments/${activeAssignmentId}/members`;

    const unsubTasks = onSnapshot(
      query(collection(db, tasksPath), where('ownerId', '==', uid), limit(100)),
      (snapshot) => {
        const list: TaskRecord[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TaskRecord, 'id'>),
        }));
        list.sort((a, b) => a.order - b.order);
        setTasks(list);
        setLoadingDetail(false);
        setSelectedTask((cur) => (cur ? list.find((t) => t.id === cur.id) ?? null : null));
      },
      (error) => {
        setLoadingDetail(false);
        handleFirestoreError(error, OperationType.LIST, tasksPath);
      }
    );

    const unsubMembers = onSnapshot(
      query(collection(db, membersPath), where('ownerId', '==', uid), limit(50)),
      (snapshot) => {
        const list: MemberRecord[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MemberRecord, 'id'>),
        }));
        list.sort((a, b) => a.name.localeCompare(b.name));
        setMembers(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, membersPath);
      }
    );

    return () => {
      unsubTasks();
      unsubMembers();
    };
  }, [authReady, uid, activeAssignmentId]);

  const activeAssignment = useMemo(
    () => assignments.find((a) => a.id === activeAssignmentId) ?? null,
    [assignments, activeAssignmentId]
  );

  const todayIso = getTodayIso();

  const urgentTasks = useMemo(() => {
    if (!activeAssignment) return [];
    const leadDays = activeAssignment.notifyLeadDays || [1, 3];
    const maxLead = Math.max(2, ...leadDays);
    return tasks.filter((t) => {
      if (t.status === 'done' || !t.dueDate) return false;
      if (t.snoozedUntil && t.snoozedUntil > todayIso) return false;
      const u = getDeadlineUrgency(t.dueDate, t.status, todayIso);
      return u.tone === 'overdue' || (u.daysLeft >= 0 && u.daysLeft <= Math.min(3, maxLead));
    });
  }, [activeAssignment, tasks, todayIso]);

  // Send real browser notifications for matching upcoming deadlines once per session
  useEffect(() => {
    if (
      !activeAssignment ||
      !activeAssignment.notificationsEnabled ||
      notificationPermission !== 'granted' ||
      typeof Notification === 'undefined'
    ) {
      return;
    }
    const leadDays = new Set(activeAssignment.notifyLeadDays || [1, 3, 7]);
    for (const task of tasks) {
      if (task.status === 'done' || !task.dueDate) continue;
      if (task.snoozedUntil && task.snoozedUntil > todayIso) continue;
      const u = getDeadlineUrgency(task.dueDate, task.status, todayIso);
      const shouldNotify = u.tone === 'overdue' || leadDays.has(u.daysLeft);
      const dedupeKey = `${activeAssignment.id}:${task.id}:${todayIso}`;
      if (shouldNotify && !notifiedKeysRef.current.has(dedupeKey)) {
        notifiedKeysRef.current.add(dedupeKey);
        try {
          new Notification(`BriefMap · ${u.label}`, {
            body: `${task.title} (${activeAssignment.title})`,
          });
        } catch {
          // Ignore browser restrictions inside sandboxed frames
        }
      }
    }
  }, [activeAssignment, notificationPermission, tasks, todayIso]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google Sign-In was cancelled or blocked.'
      );
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleParsedUpload = async (payload: ParsedAssignmentPayload) => {
    if (!user) return;
    const id = await createAssignmentFromParsed(user.uid, payload);
    setActiveAssignmentId(id);
    setActiveTab('checklist');
    showToast(`Imported "${payload.title}" with ${payload.tasks.length} tasks.`);
  };

  const handleLoadSample = async () => {
    if (!user) return;
    setLoadingSample(true);
    try {
      const { assignment, sampleMembers } = buildSampleAssignment();
      const id = await createAssignmentFromParsed(user.uid, assignment, sampleMembers);
      setActiveAssignmentId(id);
      setActiveTab('checklist');
      showToast('Loaded sample assignment: Urban Microclimate Sensor Study.');
    } finally {
      setLoadingSample(false);
    }
  };

  const handleDeleteAssignment = async (id: string) => {
    if (!user) return;
    if (activeAssignmentId === id) {
      const next = assignments.find((a) => a.id !== id)?.id ?? null;
      setActiveAssignmentId(next);
    }
    await deleteAssignmentCascade(user.uid, id);
    showToast('Assignment removed.');
  };

  const handleRequestPermission = async (): Promise<NotificationPermission | 'unsupported'> => {
    if (typeof window === 'undefined' || typeof Notification === 'undefined') {
      setNotificationPermission('unsupported');
      return 'unsupported';
    }
    try {
      const res = await Notification.requestPermission();
      setNotificationPermission(res);
      return res;
    } catch {
      return Notification.permission || 'unsupported';
    }
  };

  const handleSendTestNotification = async (): Promise<boolean> => {
    if (typeof window === 'undefined' || typeof Notification === 'undefined') return false;
    let perm = Notification.permission;
    if (perm === 'default') {
      perm = await Notification.requestPermission();
      setNotificationPermission(perm);
    }
    if (perm !== 'granted') return false;
    try {
      new Notification('BriefMap reminder test', {
        body: activeAssignment
          ? `Deadline alerts are active for ${activeAssignment.title}.`
          : 'Deadline alerts are active in BriefMap.',
      });
      return true;
    } catch {
      return false;
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F7F9] flex items-center justify-center">
        <p className="text-sm text-[#64748B]">Loading BriefMap...</p>
      </div>
    );
  }

  if (!user) {
    return <SignInLanding onSignIn={handleSignIn} error={authError} />;
  }

  const sidebarContent = (
    <div className="h-full flex flex-col bg-white border-r border-[#E2E6ED]">
      <div className="px-5 py-4 border-b border-[#E2E6ED] flex items-center justify-between">
        <span className="font-display text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap">
          BriefMap
        </span>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-md text-[#64748B] hover:bg-[#EFF2F6]"
          aria-label="Close navigation menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4">
        <button
          type="button"
          onClick={() => {
            setUploadOpen(true);
            setMobileMenuOpen(false);
          }}
          className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#3730A3] text-white hover:bg-[#312E81] transition-colors cursor-pointer whitespace-nowrap"
        >
          <FileUp className="w-4 h-4" />
          New assignment PDF
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-4">
        <p className="px-2 pb-2 text-xs font-medium text-[#64748B]">Assignments</p>
        {loadingAssignments ? (
          <div className="space-y-2 px-2">
            <div className="h-11 rounded-lg bg-[#EFF2F6] animate-pulse" />
            <div className="h-11 rounded-lg bg-[#EFF2F6] animate-pulse" />
          </div>
        ) : assignments.length === 0 ? (
          <p className="px-2 text-xs text-[#64748B] leading-relaxed">
            No briefs uploaded yet. Import a PDF or load the sample project.
          </p>
        ) : (
          <ul className="space-y-1">
            {assignments.map((item) => {
              const active = item.id === activeAssignmentId;
              return (
                <li key={item.id} className="group flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveAssignmentId(item.id);
                      setChecklistMemberFilter('all');
                      setMobileMenuOpen(false);
                    }}
                    className={`flex-1 min-w-0 text-left px-3 py-2 rounded-lg transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#EEF2FF] text-[#3730A3]'
                        : 'text-[#334155] hover:bg-[#F6F7F9]'
                    }`}
                  >
                    <p className="text-xs font-semibold truncate">{item.title}</p>
                    <p className="text-[11px] font-mono text-[#64748B] truncate mt-0.5 tabular-nums">
                      {item.finalDeadline ? `Due ${formatShortDate(item.finalDeadline)}` : 'No deadline'}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteAssignment(item.id)}
                    title="Delete assignment"
                    aria-label={`Delete ${item.title}`}
                    className="p-1.5 rounded-md text-[#64748B] opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-red-700 hover:bg-red-50 transition-all cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Signed-in user footer */}
      <div className="p-4 border-t border-[#E2E6ED] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#0F172A] truncate">
            {user.displayName || 'Student'}
          </p>
          <p className="text-[11px] text-[#64748B] truncate">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={() => void handleSignOut()}
          title="Sign out"
          aria-label="Sign out"
          className="p-2 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#EFF2F6] transition-colors shrink-0 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F7F9] flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-[256px] shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[268px] max-w-[82vw] h-full">{sidebarContent}</div>
          <div
            className="flex-1 bg-[#0F172A]/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Main workspace column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean single-row 3-zone top bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E2E6ED] px-4 lg:px-8 h-16 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[#475569] hover:bg-[#EFF2F6] shrink-0"
              aria-label="Open assignments menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display text-base lg:text-lg font-semibold text-[#0F172A] truncate">
              {activeAssignment ? activeAssignment.title : 'Workspace'}
            </h1>
          </div>

          {activeAssignment && (
            <nav
              className="hidden md:flex items-center gap-6 h-full shrink-0"
              aria-label="Workspace sections"
            >
              {NAV_TABS.map((tab) => {
                const isActive = activeTab === tab.key;
                const badgeCount = tab.key === 'reminders' ? urgentTasks.length : 0;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`relative h-full inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isActive ? 'text-[#3730A3]' : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {badgeCount > 0 && (
                      <span className="font-mono text-[11px] font-semibold text-amber-800 tabular-nums">
                        ({badgeCount})
                      </span>
                    )}
                    {isActive && (
                      <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#3730A3]" />
                    )}
                  </button>
                );
              })}
            </nav>
          )}

          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#3730A3] text-white hover:bg-[#312E81] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileUp className="w-3.5 h-3.5" />
            Upload PDF
          </button>
        </header>

        {/* Mobile sub-nav */}
        {activeAssignment && (
          <nav
            className="md:hidden flex items-center gap-4 overflow-x-auto bg-white border-b border-[#E2E6ED] px-4 py-2.5"
            aria-label="Mobile workspace sections"
          >
            {NAV_TABS.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`text-xs font-medium whitespace-nowrap shrink-0 pb-1 border-b-2 transition-colors ${
                    isActive
                      ? 'text-[#3730A3] border-[#3730A3]'
                      : 'text-[#475569] border-transparent'
                  }`}
                >
                  {tab.label}
                  {tab.key === 'reminders' && urgentTasks.length > 0 ? ` (${urgentTasks.length})` : ''}
                </button>
              );
            })}
          </nav>
        )}

        {/* Main viewport */}
        <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 lg:px-8 py-6 lg:py-8">
          {/* Non-intrusive upcoming deadline reminder banner */}
          {activeAssignment &&
            urgentTasks.length > 0 &&
            bannerDismissedFor !== activeAssignment.id &&
            activeTab !== 'reminders' && (
              <div className="mb-6 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-sm text-amber-950">
                  <Bell className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>
                    <strong className="font-semibold tabular-nums">
                      {urgentTasks.length} upcoming deadline{urgentTasks.length === 1 ? '' : 's'}
                    </strong>{' '}
                    need attention soon ({urgentTasks[0].title}
                    {urgentTasks.length > 1 ? ` and ${urgentTasks.length - 1} more` : ''}).
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab('reminders')}
                    className="text-xs font-semibold text-amber-900 underline underline-offset-4 cursor-pointer whitespace-nowrap"
                  >
                    Open reminders
                  </button>
                  <button
                    type="button"
                    onClick={() => setBannerDismissedFor(activeAssignment.id)}
                    aria-label="Dismiss reminder banner"
                    className="text-amber-800 hover:text-amber-950 p-1 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

          {loadingAssignments ? (
            <div className="space-y-4">
              <div className="h-36 bg-white border border-[#E2E6ED] rounded-xl animate-pulse" />
              <div className="h-64 bg-white border border-[#E2E6ED] rounded-xl animate-pulse" />
            </div>
          ) : !activeAssignment ? (
            /* Empty state */
            <section className="bg-white border border-[#E2E6ED] rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-6 p-8 lg:p-12 flex flex-col justify-center">
                <h2 className="font-display text-2xl lg:text-3xl font-bold text-[#0F172A] [text-wrap:balance] mb-3">
                  Start with an assignment brief PDF
                </h2>
                <p className="text-sm text-[#475569] leading-relaxed max-w-[46ch] mb-6">
                  Drop your syllabus or instruction sheet to automatically build a phased task
                  checklist, plain-English rubric breakdown, team assignment board, Gantt chart,
                  and deadline alerts.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setUploadOpen(true)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#3730A3] text-white hover:bg-[#312E81] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <FileUp className="w-4 h-4" />
                    Upload PDF brief
                  </button>
                  <button
                    type="button"
                    disabled={loadingSample}
                    onClick={() => void handleLoadSample()}
                    className="px-4 py-2.5 text-sm font-medium rounded-lg border border-[#E2E6ED] text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {loadingSample ? 'Loading sample...' : 'Load sample project'}
                  </button>
                </div>
              </div>
              <div className="lg:col-span-6 min-h-[260px] bg-[#EFF2F6]">
                <img
                  src="/src/assets/images/empty_pdf_workspace_1797665512381.jpg"
                  alt="Neatly stacked assignment papers on a cool stone desk"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </section>
          ) : loadingDetail ? (
            <div className="space-y-4">
              <div className="h-36 bg-white border border-[#E2E6ED] rounded-xl animate-pulse" />
              <div className="h-64 bg-white border border-[#E2E6ED] rounded-xl animate-pulse" />
            </div>
          ) : (
            <>
              {activeTab === 'checklist' && (
                <ChecklistView
                  key={`${activeAssignment.id}-${checklistMemberFilter}`}
                  assignment={activeAssignment}
                  tasks={tasks}
                  members={members}
                  initialMemberFilter={checklistMemberFilter}
                  onStatusChange={async (taskId: string, status: TaskStatus) => {
                    await updateTaskStatus(activeAssignment.id, taskId, status);
                  }}
                  onAssign={async (taskId: string, assigneeId: string) => {
                    await updateTaskAssignee(activeAssignment.id, taskId, assigneeId);
                  }}
                  onDateChange={async (taskId: string, startDate: string, dueDate: string) => {
                    await updateTaskDates(activeAssignment.id, taskId, startDate, dueDate);
                  }}
                  onDeleteTask={async (taskId: string) => {
                    await deleteTask(activeAssignment.id, taskId);
                    showToast('Task deleted.');
                  }}
                  onAddTask={async (draft: {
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
                  }) => {
                    await createTask(user.uid, activeAssignment.id, {
                      ...draft,
                      description: '',
                      status: 'todo',
                      snoozedUntil: '',
                      order: tasks.length,
                    });
                    showToast('Task added to checklist.');
                  }}
                  onSelectTask={(task) => setSelectedTask(task)}
                />
              )}

              {activeTab === 'rubric' && (
                <RubricGuideView
                  assignment={activeAssignment}
                  onUpdateRequirements={async (requirements: RequirementItem[]) => {
                    await updateAssignmentRequirements(activeAssignment.id, requirements);
                  }}
                  onUpdateRubrics={async (rubrics: RubricCriterion[]) => {
                    await updateAssignmentRubrics(activeAssignment.id, rubrics);
                    showToast('Saved clearer explanation.');
                  }}
                />
              )}

              {activeTab === 'gantt' && (
                <GanttView
                  assignment={activeAssignment}
                  tasks={tasks}
                  members={members}
                  onSelectTask={(task) => setSelectedTask(task)}
                />
              )}

              {activeTab === 'team' && (
                <TeamView
                  members={members}
                  tasks={tasks}
                  onAddMember={async (member) => {
                    await createMember(user.uid, activeAssignment.id, member);
                    showToast(`Added ${member.name} to the team.`);
                  }}
                  onUpdateMember={async (memberId, updates) => {
                    await updateMember(activeAssignment.id, memberId, updates);
                    showToast('Groupmate updated.');
                  }}
                  onRemoveMember={async (memberId, assignedTaskIds) => {
                    await removeMemberAndUnassign(activeAssignment.id, memberId, assignedTaskIds);
                    showToast('Groupmate removed.');
                  }}
                  onBatchAssign={async (updates) => {
                    await batchAssignTasks(activeAssignment.id, updates);
                    showToast(`Auto-assigned ${updates.length} tasks evenly.`);
                  }}
                  onFilterMemberTasks={(memberId) => {
                    setChecklistMemberFilter(memberId);
                    setActiveTab('checklist');
                  }}
                />
              )}

              {activeTab === 'reminders' && (
                <RemindersView
                  assignment={activeAssignment}
                  tasks={tasks}
                  members={members}
                  notificationPermission={notificationPermission}
                  onRequestPermission={handleRequestPermission}
                  onSendTestNotification={handleSendTestNotification}
                  onUpdatePrefs={async (prefs) => {
                    await updateNotificationPrefs(activeAssignment.id, prefs);
                  }}
                  onMarkDone={async (taskId) => {
                    await updateTaskStatus(activeAssignment.id, taskId, 'done');
                    showToast('Task marked complete.');
                  }}
                  onSnooze={async (taskId, until) => {
                    await updateTaskSnooze(activeAssignment.id, taskId, until);
                    showToast(`Reminder snoozed until ${formatShortDate(until)}.`);
                  }}
                  onSelectTask={(task) => setSelectedTask(task)}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Upload PDF modal */}
      <PdfUploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onParsed={handleParsedUpload}
        onLoadSample={handleLoadSample}
      />

      {/* Task edit slide-over drawer */}
      {activeAssignment && (
        <TaskDrawer
          task={selectedTask}
          members={members}
          rubrics={activeAssignment.rubrics}
          onClose={() => setSelectedTask(null)}
          onSave={async (taskId, updates) => {
            await updateTaskFull(activeAssignment.id, taskId, updates);
            showToast('Task updated.');
          }}
          onDelete={async (taskId) => {
            await deleteTask(activeAssignment.id, taskId);
            showToast('Task deleted.');
          }}
        />
      )}

      {/* Toast feedback */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-medium border shadow-sm ${
            toast.tone === 'error'
              ? 'bg-red-50 text-red-800 border-red-200'
              : 'bg-[#0F172A] text-white border-[#0F172A]'
          }`}
          role="status"
        >
          {toast.tone === 'error' && <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}
