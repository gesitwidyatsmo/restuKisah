'use client';

import { useState, useMemo, useCallback, useSyncExternalStore } from 'react';
import Header from '@/components/dashboard/Header';
import { useDashboard } from '@/components/dashboard/DashboardContext';
import type { ChecklistItem, ChecklistStatus } from '@/types/database';
import { formatWeddingDateIndo } from '@/lib/wedding-data-service';
import {
  CHECKLIST_CATEGORIES,
  CHECKLIST_STATUS_META,
  ROLE_DISPLAY_LABELS,
  buildChecklistShareText,
  getAvailableTimeframes,
  getChecklistDeadlineInfo,
  planChecklistDeadlineFill,
  planChecklistPresetInsert,
  sortChecklistItems,
} from '@/lib/checklist-presets';
import {
  confirmWeddingAction,
  showWeddingModal,
  showWeddingToast,
} from '@/lib/wedding-swal';
import {
  ChecklistFormModal,
  ChecklistPresetModal,
  type ChecklistFormValues,
} from '@/components/dashboard/ChecklistModals';
import { ChecklistPrintView } from '@/components/dashboard/ChecklistPrintView';
import { ChecklistTaskCard } from '@/components/dashboard/ChecklistTaskCard';
import {
  AlertTriangle,
  CalendarPlus,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Columns3,
  Copy,
  Eye,
  EyeOff,
  Filter,
  Layers,
  List,
  Plus,
  Printer,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';

type ViewMode = 'grouped' | 'list' | 'kanban';
type StatusFilter = 'all' | ChecklistStatus | 'overdue';

const KANBAN_COLUMNS: ChecklistStatus[] = ['todo', 'in_progress', 'done'];
const PREFS_EVENT = 'restukisah_checklist_prefs_changed';

interface ChecklistPrefs {
  viewMode: ViewMode;
  hideCompleted: boolean;
}

const DEFAULT_PREFS_JSON = JSON.stringify({ viewMode: 'grouped', hideCompleted: false });

function writeChecklistPrefs(weddingId: string, next: ChecklistPrefs) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`restukisah_checklist_prefs_${weddingId}`, JSON.stringify(next));
    window.dispatchEvent(new Event(PREFS_EVENT));
  } catch {
    // Abaikan jika storage diblokir
  }
}

export default function ChecklistPage() {
  const {
    wedding,
    userProfile,
    stats,
    checklists: tasks,
    budgetItems,
    weddingMembers,
    canEditPlanning,
    canAccessFinance,
    openTeamModal,
    toggleChecklist,
    addChecklist,
    addChecklistBatch,
    updateChecklist,
    deleteChecklist,
    bulkUpdateChecklists,
    bulkDeleteChecklists,
    bulkSetChecklistDeadlines,
  } = useDashboard();

  const budgetById = useMemo(
    () => new Map(budgetItems.map((b) => [b.id, b])),
    [budgetItems]
  );

  const prefsJson = useSyncExternalStore(
    useCallback((onChange: () => void) => {
      if (typeof window === 'undefined') return () => {};
      window.addEventListener(PREFS_EVENT, onChange);
      window.addEventListener('storage', onChange);
      return () => {
        window.removeEventListener(PREFS_EVENT, onChange);
        window.removeEventListener('storage', onChange);
      };
    }, []),
    () => {
      if (typeof window === 'undefined') return DEFAULT_PREFS_JSON;
      try {
        return (
          localStorage.getItem(`restukisah_checklist_prefs_${wedding.id}`) ||
          DEFAULT_PREFS_JSON
        );
      } catch {
        return DEFAULT_PREFS_JSON;
      }
    },
    () => DEFAULT_PREFS_JSON
  );

  const prefs: ChecklistPrefs = useMemo(() => {
    try {
      const parsed = JSON.parse(prefsJson) as Partial<ChecklistPrefs>;
      const validView: ViewMode =
        parsed.viewMode === 'list' || parsed.viewMode === 'kanban'
          ? parsed.viewMode
          : 'grouped';
      return {
        viewMode: validView,
        hideCompleted: Boolean(parsed.hideCompleted),
      };
    } catch {
      return { viewMode: 'grouped', hideCompleted: false };
    }
  }, [prefsJson]);

  const { viewMode, hideCompleted } = prefs;
  const setViewMode = (nextMode: ViewMode) =>
    writeChecklistPrefs(wedding.id, { ...prefs, viewMode: nextMode });
  const toggleHideCompleted = () =>
    writeChecklistPrefs(wedding.id, { ...prefs, hideCompleted: !prefs.hideCompleted });

  const [filterTimeframe, setFilterTimeframe] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<StatusFilter>('all');
  const [filterPic, setFilterPic] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [mobileKanbanCol, setMobileKanbanCol] = useState<ChecklistStatus>('todo');
  const [collapsedPhases, setCollapsedPhases] = useState<Set<string>>(() => new Set());

  const [selectionMode, setSelectionMode] = useState<boolean>(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkPicTarget, setBulkPicTarget] = useState<string>('__prompt__');

  const [modalState, setModalState] = useState<
    | { mode: 'add'; defaultTimeframe?: string }
    | { mode: 'edit'; task: ChecklistItem }
    | null
  >(null);
  const [showPresetModal, setShowPresetModal] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<ChecklistStatus | null>(null);

  const sortedTasks = useMemo(() => sortChecklistItems(tasks), [tasks]);
  const availableTimeframes = useMemo(
    () => getAvailableTimeframes(sortedTasks),
    [sortedTasks]
  );

  const effectiveTimeframe =
    filterTimeframe === 'all' || availableTimeframes.includes(filterTimeframe)
      ? filterTimeframe
      : 'all';

  const categoryOptions = useMemo(() => {
    const set = new Set<string>(CHECKLIST_CATEGORIES);
    for (const t of sortedTasks) {
      if (t.category?.trim()) set.add(t.category.trim());
    }
    return Array.from(set);
  }, [sortedTasks]);

  const completedCount = useMemo(
    () => sortedTasks.filter((t) => t.status === 'done').length,
    [sortedTasks]
  );
  const inProgressCount = useMemo(
    () => sortedTasks.filter((t) => t.status === 'in_progress').length,
    [sortedTasks]
  );
  const overdueCount = useMemo(
    () =>
      sortedTasks.filter(
        (t) => getChecklistDeadlineInfo(t.deadline, t.status)?.isOverdue
      ).length,
    [sortedTasks]
  );
  const myPendingCount = useMemo(
    () =>
      sortedTasks.filter(
        (t) => t.assigned_to === userProfile.id && t.status !== 'done'
      ).length,
    [sortedTasks, userProfile.id]
  );

  const progressPercent =
    sortedTasks.length > 0 ? Math.round((completedCount / sortedTasks.length) * 100) : 0;

  const missingPresets = useMemo(
    () => planChecklistPresetInsert(sortedTasks, wedding.wedding_date),
    [sortedTasks, wedding.wedding_date]
  );

  const deadlineFillPlan = useMemo(
    () => planChecklistDeadlineFill(sortedTasks, wedding.wedding_date),
    [sortedTasks, wedding.wedding_date]
  );

  // Tugas legalitas yang bisa disinkronkan otomatis jika berkas KUA/Capil sudah 100%
  const pendingLegalSyncTask = useMemo(() => {
    if (stats.docsTotal === 0 || stats.docsPercent < 100) return null;
    return (
      sortedTasks.find(
        (t) =>
          t.status !== 'done' &&
          (t.category.toLowerCase().includes('legal') ||
            t.title.toLowerCase().includes('kua') ||
            t.title.toLowerCase().includes('catatan sipil'))
      ) ?? null
    );
  }, [sortedTasks, stats.docsPercent, stats.docsTotal]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredTasks = useMemo(() => {
    return sortedTasks.filter((task) => {
      if (effectiveTimeframe !== 'all' && task.timeframe !== effectiveTimeframe) {
        return false;
      }
      if (filterCategory !== 'all' && task.category !== filterCategory) {
        return false;
      }
      if (hideCompleted && task.status === 'done') {
        return false;
      }
      if (filterStatus === 'overdue') {
        if (!getChecklistDeadlineInfo(task.deadline, task.status)?.isOverdue) {
          return false;
        }
      } else if (filterStatus !== 'all' && task.status !== filterStatus) {
        return false;
      }
      if (filterPic === 'unassigned') {
        if (task.assigned_to) return false;
      } else if (filterPic !== 'all' && task.assigned_to !== filterPic) {
        return false;
      }
      if (normalizedQuery) {
        const hay = `${task.title} ${task.notes ?? ''} ${task.category}`.toLowerCase();
        if (!hay.includes(normalizedQuery)) return false;
      }
      return true;
    });
  }, [
    sortedTasks,
    effectiveTimeframe,
    filterCategory,
    hideCompleted,
    filterStatus,
    filterPic,
    normalizedQuery,
  ]);

  const groupedSections = useMemo(() => {
    const map = new Map<string, ChecklistItem[]>();
    for (const task of filteredTasks) {
      const key = task.timeframe || 'Lainnya';
      const arr = map.get(key) ?? [];
      arr.push(task);
      map.set(key, arr);
    }
    return Array.from(map.entries());
  }, [filteredTasks]);

  const validSelectedIds = useMemo(() => {
    const existing = new Set(sortedTasks.map((t) => t.id));
    return Array.from(selectedIds).filter((id) => existing.has(id));
  }, [selectedIds, sortedTasks]);

  const hasActiveFilters =
    effectiveTimeframe !== 'all' ||
    filterCategory !== 'all' ||
    filterStatus !== 'all' ||
    filterPic !== 'all' ||
    hideCompleted ||
    normalizedQuery !== '';

  const resetFilters = () => {
    setFilterTimeframe('all');
    setFilterCategory('all');
    setFilterStatus('all');
    setFilterPic('all');
    if (hideCompleted) toggleHideCompleted();
    setSearchQuery('');
  };

  const togglePhaseCollapse = (timeframe: string) => {
    setCollapsedPhases((prev) => {
      const next = new Set(prev);
      if (next.has(timeframe)) next.delete(timeframe);
      else next.add(timeframe);
      return next;
    });
  };

  const triggerCompletionCelebration = async () => {
    try {
      const confettiModule = await import('canvas-confetti');
      const confetti = confettiModule.default;
      void confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.65 },
      });
    } catch {
      // Abaikan jika confetti gagal dimuat
    }
  };

  const handleStatusTransition = async (
    task: ChecklistItem,
    nextStatus: ChecklistStatus
  ) => {
    if (!canEditPlanning || task.status === nextStatus) return;

    const willHitFullCompletion =
      nextStatus === 'done' &&
      task.status !== 'done' &&
      sortedTasks.length > 0 &&
      completedCount + 1 === sortedTasks.length;

    const ok = await toggleChecklist(task.id, nextStatus);
    if (!ok) return;

    if (willHitFullCompletion) {
      void triggerCompletionCelebration();
      void showWeddingToast({
        title: 'Luar Biasa! 100% Persiapan Selesai!',
        text: 'Seluruh tugas checklist pernikahan telah beres.',
        icon: 'success',
        timer: 3400,
      });
      return;
    }

    const label = CHECKLIST_STATUS_META[nextStatus].label;
    void showWeddingToast({
      title: nextStatus === 'done' ? 'Tugas Selesai!' : `Status: ${label}`,
      text: task.title,
      icon: nextStatus === 'done' ? 'success' : 'info',
    });
  };

  const handleToggleDone = (task: ChecklistItem) => {
    const nextStatus: ChecklistStatus = task.status === 'done' ? 'todo' : 'done';
    void handleStatusTransition(task, nextStatus);
  };

  const handleFormSubmit = async (values: ChecklistFormValues) => {
    if (!modalState) return;
    setIsSubmitting(true);

    const budgetInput =
      canAccessFinance && values.hasBudget
        ? {
            category: values.budgetCategory,
            item_name: values.title.trim(),
            vendor_name: values.vendorName.trim() || undefined,
            estimated_cost: Number(values.estimatedCost || 0),
            actual_cost: Number(values.actualCost || 0),
            notes: values.notes.trim() || undefined,
          }
        : null;

    let ok = false;
    if (modalState.mode === 'add') {
      ok = await addChecklist(
        {
          title: values.title.trim(),
          category: values.category,
          timeframe: values.timeframe,
          status: values.status,
          deadline: values.deadline || undefined,
          assigned_to: values.assigned_to || undefined,
          notes: values.notes.trim() || undefined,
        },
        budgetInput
      );
    } else {
      const linkedBudget = modalState.task.budget_item_id
        ? budgetById.get(modalState.task.budget_item_id)
        : undefined;
      const hadLinkedBudget = Boolean(linkedBudget);
      const syncedItemName =
        linkedBudget && linkedBudget.item_name !== modalState.task.title
          ? linkedBudget.item_name
          : values.title.trim();

      const budgetSync =
        budgetInput
          ? ({
              mode: 'upsert',
              input: { ...budgetInput, item_name: syncedItemName },
            } as const)
          : hadLinkedBudget
            ? ({ mode: 'unlink_and_delete' } as const)
            : ({ mode: 'none' } as const);

      ok = await updateChecklist(
        modalState.task.id,
        {
          title: values.title.trim(),
          category: values.category,
          timeframe: values.timeframe,
          status: values.status,
          deadline: values.deadline || null,
          assigned_to: values.assigned_to || null,
          notes: values.notes.trim() || null,
        },
        budgetSync
      );
    }

    setIsSubmitting(false);
    if (!ok) return;

    const isAdd = modalState.mode === 'add';
    setModalState(null);
    void showWeddingToast({
      title: isAdd ? 'Tugas Baru Ditambahkan' : 'Tugas Diperbarui',
      text: values.hasBudget
        ? `${values.title.trim()} (tersinkron ke Budget & Termin)`
        : values.title.trim(),
    });
  };

  const handleDeleteTask = async (task: ChecklistItem) => {
    if (!canEditPlanning) return;
    const hasLinkedBudget = Boolean(
      task.budget_item_id && budgetById.has(task.budget_item_id)
    );
    const confirmed = await confirmWeddingAction({
      title: 'Hapus Tugas Checklist?',
      text: hasLinkedBudget
        ? `Tugas "${task.title}" akan dihapus dari daftar persiapan. (Pos anggaran terkait di menu Budget & Termin tetap dipertahankan.)`
        : `Tugas "${task.title}" akan dihapus dari daftar persiapan.`,
      confirmText: 'Ya, Hapus',
      variant: 'danger',
    });
    if (!confirmed) return;

    const ok = await deleteChecklist(task.id);
    if (ok) {
      void showWeddingToast({
        title: 'Tugas Dihapus',
        text: task.title,
        icon: 'info',
      });
    }
  };

  const handleConfirmPresetModal = async (
    chosen: Array<Omit<ChecklistItem, 'id' | 'wedding_id'>>
  ) => {
    if (!canEditPlanning || chosen.length === 0) return;
    setIsSubmitting(true);
    const result = await addChecklistBatch(chosen);
    setIsSubmitting(false);

    if (result.success) {
      setShowPresetModal(false);
      void showWeddingModal({
        title: 'Paket Checklist Ditambahkan!',
        text: `${result.added} tugas persiapan pernikahan baru berhasil disusun secara kronologis.`,
        icon: 'success',
        variant: 'emerald',
      });
    }
  };

  const handleFillMissingDeadlines = async () => {
    if (!canEditPlanning || deadlineFillPlan.length === 0) return;
    setIsSubmitting(true);
    const ok = await bulkSetChecklistDeadlines(deadlineFillPlan);
    setIsSubmitting(false);
    if (ok) {
      void showWeddingToast({
        title: 'Saran Tanggal Diterapkan!',
        text: `${deadlineFillPlan.length} tugas kini memiliki batas tanggal otomatis.`,
      });
    }
  };

  const handleToggleSelectTask = (taskId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  const handleBulkStatus = async (status: ChecklistStatus) => {
    if (validSelectedIds.length === 0) return;
    const selectedSet = new Set(validSelectedIds);
    const willHitFullCompletion =
      status === 'done' &&
      sortedTasks.length > 0 &&
      completedCount < sortedTasks.length &&
      sortedTasks.every((t) => selectedSet.has(t.id) || t.status === 'done');

    setIsSubmitting(true);
    const ok = await bulkUpdateChecklists(validSelectedIds, { status });
    setIsSubmitting(false);
    if (ok) {
      setSelectedIds(new Set());
      setSelectionMode(false);
      if (willHitFullCompletion) {
        void triggerCompletionCelebration();
        void showWeddingToast({
          title: 'Luar Biasa! 100% Persiapan Selesai!',
          text: 'Seluruh tugas checklist pernikahan telah beres.',
          icon: 'success',
          timer: 3400,
        });
        return;
      }
      void showWeddingToast({
        title: `${validSelectedIds.length} Tugas Diperbarui`,
        text: `Status diubah menjadi ${CHECKLIST_STATUS_META[status].label}.`,
      });
    }
  };

  const handleBulkAssignPic = async (targetUserId: string) => {
    if (validSelectedIds.length === 0) return;
    setIsSubmitting(true);
    const ok = await bulkUpdateChecklists(validSelectedIds, {
      assigned_to: targetUserId || null,
    });
    setIsSubmitting(false);
    setBulkPicTarget('__prompt__');
    if (ok) {
      setSelectedIds(new Set());
      setSelectionMode(false);
      void showWeddingToast({
        title: 'PIC Tugas Diperbarui',
        text: `${validSelectedIds.length} tugas berhasil diperbarui.`,
      });
    }
  };

  const handleBulkDelete = async () => {
    if (validSelectedIds.length === 0) return;
    const confirmed = await confirmWeddingAction({
      title: `Hapus ${validSelectedIds.length} Tugas Terpilih?`,
      text: 'Tindakan ini tidak dapat dibatalkan.',
      confirmText: `Hapus ${validSelectedIds.length} Tugas`,
      variant: 'danger',
    });
    if (!confirmed) return;

    setIsSubmitting(true);
    const ok = await bulkDeleteChecklists(validSelectedIds);
    setIsSubmitting(false);
    if (ok) {
      setSelectedIds(new Set());
      setSelectionMode(false);
      void showWeddingToast({
        title: `${validSelectedIds.length} Tugas Dihapus`,
        icon: 'info',
      });
    }
  };

  const formattedWeddingDate = formatWeddingDateIndo(wedding.wedding_date, 'long');

  const handleCopyWhatsApp = async () => {
    const text = buildChecklistShareText(
      wedding.title,
      formattedWeddingDate,
      sortedTasks,
      weddingMembers
    );
    try {
      await navigator.clipboard.writeText(text);
      void showWeddingToast({
        title: 'Ringkasan Checklist Disalin!',
        text: 'Siap ditempel ke grup WhatsApp pasangan, keluarga, atau WO.',
      });
    } catch {
      void showWeddingModal({
        title: 'Gagal Menyalin Otomatis',
        text: 'Browser memblokir akses clipboard. Anda tetap dapat mencetak/simpan PDF lewat tombol Cetak.',
        icon: 'warning',
        variant: 'rose',
      });
    }
  };

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, taskId: string) => {
    setDraggedTaskId(taskId);
    e.dataTransfer.setData('text/plain', taskId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDropToColumn = (
    e: React.DragEvent<HTMLDivElement>,
    targetStatus: ChecklistStatus
  ) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('text/plain') || draggedTaskId;
    setDraggedTaskId(null);
    setDragOverColumn(null);
    if (!taskId) return;
    const targetTask = sortedTasks.find((t) => t.id === taskId);
    if (targetTask && targetTask.status !== targetStatus) {
      void handleStatusTransition(targetTask, targetStatus);
    }
  };

  const renderKanbanColumn = (columnStatus: ChecklistStatus) => {
    const meta = CHECKLIST_STATUS_META[columnStatus];
    const columnTasks = filteredTasks.filter((t) => t.status === columnStatus);
    const isDropTarget = dragOverColumn === columnStatus;

    return (
      <div
        key={columnStatus}
        onDragOver={(e) => {
          if (!canEditPlanning) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          if (dragOverColumn !== columnStatus) {
            setDragOverColumn(columnStatus);
          }
        }}
        onDragLeave={() => {
          if (dragOverColumn === columnStatus) {
            setDragOverColumn(null);
          }
        }}
        onDrop={(e) => {
          if (!canEditPlanning) return;
          handleDropToColumn(e, columnStatus);
        }}
        className={`rounded-2xl border-2 border-[#1C1917] p-3.5 sm:p-4 shadow-hard space-y-3 min-h-[260px] transition-colors ${
          meta.columnBg
        } ${isDropTarget ? 'ring-3 ring-rose-400' : ''}`}
      >
        <div className="flex items-center justify-between pb-2.5 border-b-2 border-[#1C1917]/15">
          <div className="flex items-center gap-2">
            <span
              className={`w-2.5 h-2.5 rounded-full border border-[#1C1917] ${meta.dotClass}`}
            />
            <h3 className="font-serif text-base font-bold text-[#1C1917]">
              {meta.label}
            </h3>
          </div>
          <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-white border border-[#1C1917] text-[#1C1917]">
            {columnTasks.length}
          </span>
        </div>

        {columnTasks.length === 0 ? (
          <div className="p-6 rounded-xl border-2 border-dashed border-stone-300 text-center text-xs text-stone-500">
            {canEditPlanning
              ? 'Seret kartu ke kolom ini atau ubah status dari kartu lain.'
              : 'Tidak ada tugas di kolom ini.'}
          </div>
        ) : (
          <div className="space-y-3">
            {columnTasks.map((task) => (
              <ChecklistTaskCard
                key={task.id}
                task={task}
                linkedBudget={
                  task.budget_item_id ? budgetById.get(task.budget_item_id) : undefined
                }
                weddingMembers={weddingMembers}
                canEdit={canEditPlanning}
                compact
                selectionMode={selectionMode}
                isSelected={selectedIds.has(task.id)}
                onToggleSelect={handleToggleSelectTask}
                onToggleDone={handleToggleDone}
                onChangeStatus={(t, next) => void handleStatusTransition(t, next)}
                onEdit={(t) => setModalState({ mode: 'edit', task: t })}
                onDelete={(t) => void handleDeleteTask(t)}
                onDragStart={handleDragStart}
              />
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div>
      <Header
        title="Wedding Checklist & Timeline"
        subtitle="Daftar persiapan pernikahan terstruktur dari H-12 bulan hingga hari pernikahan."
      />

      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-5 sm:space-y-6 print:hidden">
        {!canEditPlanning && (
          <div className="bg-amber-50 border-2 border-[#1C1917] rounded-2xl px-4 py-3 text-xs font-semibold text-amber-950 shadow-hard-sm">
            Anda masuk sebagai <strong>Penerima Tamu</strong>. Daftar checklist dapat dilihat untuk koordinasi, namun perubahan hanya dapat dilakukan oleh Pasangan, WO, atau PIC Keluarga.
          </div>
        )}

        {/* SMART SYNC BANNER: ADMINISTRASI KUA 100% */}
        {canEditPlanning && pendingLegalSyncTask && (
          <div className="bg-blue-50 border-2 border-[#1C1917] rounded-2xl px-4 py-3 shadow-hard-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2.5 text-xs text-blue-950">
              <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0 mt-0.5 sm:mt-0" />
              <span>
                <strong>Sinkronisasi Cerdas:</strong> Seluruh berkas di{' '}
                <strong>Administrasi KUA</strong> sudah 100% selesai. Tandai tugas{' '}
                <em>&ldquo;{pendingLegalSyncTask.title}&rdquo;</em> sebagai selesai?
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleStatusTransition(pendingLegalSyncTask, 'done')}
              className="px-3.5 py-1.5 rounded-xl bg-blue-300 border-2 border-[#1C1917] text-xs font-bold text-[#1C1917] shadow-hard-sm btn-pressable shrink-0"
            >
              Tandai Selesai ✓
            </button>
          </div>
        )}

        {/* 1. HERO PROGRESS & AKSI UTAMA */}
        <div className="bg-white border-2 border-[#1C1917] rounded-2xl p-5 sm:p-6 shadow-hard space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 border border-[#1C1917] text-xs font-bold text-emerald-900">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {completedCount} dari {sortedTasks.length} Tugas Selesai
                  </span>
                </span>
                {inProgressCount > 0 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 border border-[#1C1917] text-[11px] font-bold text-amber-900">
                    {inProgressCount} Sedang Proses
                  </span>
                )}
                {overdueCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setFilterStatus('overdue')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-200 border border-[#1C1917] text-[11px] font-bold text-rose-950 hover:bg-rose-300 transition-colors"
                  >
                    <AlertTriangle className="w-3 h-3" />
                    <span>{overdueCount} Terlewat</span>
                  </button>
                )}
              </div>

              <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#1C1917]">
                Checklist Persiapan Menuju Hari-H
              </h2>
              <p className="text-xs text-stone-600 mt-1">
                Kelola status pengerjaan, tugaskan PIC ke tim Anda, atau pakai tampilan papan Kanban untuk koordinasi bersama pasangan &amp; WO.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 shrink-0">
              <div className="w-full sm:w-44">
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span>Kesiapan Acara</span>
                  <span className="text-emerald-700">{progressPercent}%</span>
                </div>
                <div className="w-full bg-stone-100 border border-[#1C1917] h-3.5 rounded-full overflow-hidden p-0.5">
                  <div
                    className="bg-emerald-400 h-full rounded-full transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>

              {canEditPlanning && (
                <button
                  type="button"
                  onClick={() => setModalState({ mode: 'add' })}
                  className="w-full sm:w-auto px-4 py-2.5 bg-rose-400 text-[#1C1917] font-bold text-xs border-2 border-[#1C1917] rounded-xl shadow-hard-sm btn-pressable flex items-center justify-center gap-1.5 shrink-0 min-h-[44px]"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah Tugas</span>
                </button>
              )}
            </div>
          </div>

          {/* Action Row */}
          <div className="pt-3 border-t border-stone-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {canEditPlanning && missingPresets.length > 0 && (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setShowPresetModal(true)}
                  className="px-3.5 py-2 bg-amber-200 text-[#1C1917] font-bold text-xs border-2 border-[#1C1917] rounded-xl shadow-hard-sm btn-pressable flex items-center gap-1.5 min-h-[38px] disabled:opacity-60"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Paket Rekomendasi (+{missingPresets.length})</span>
                </button>
              )}

              {canEditPlanning && deadlineFillPlan.length > 0 && (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void handleFillMissingDeadlines()}
                  className="px-3.5 py-2 bg-emerald-100 text-[#1C1917] font-bold text-xs border-2 border-[#1C1917] rounded-xl shadow-hard-sm btn-pressable flex items-center gap-1.5 min-h-[38px] disabled:opacity-60"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  <span>Isi Saran Tanggal ({deadlineFillPlan.length})</span>
                </button>
              )}

              <button
                type="button"
                onClick={openTeamModal}
                className="px-3.5 py-2 bg-purple-100 text-[#1C1917] font-bold text-xs border-2 border-[#1C1917] rounded-xl shadow-hard-sm btn-pressable flex items-center gap-1.5 min-h-[38px]"
              >
                <Users className="w-3.5 h-3.5" />
                <span>Tim &amp; PIC ({weddingMembers.length})</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyWhatsApp()}
                disabled={sortedTasks.length === 0}
                className="px-3.5 py-2 bg-white text-[#1C1917] font-bold text-xs border-2 border-[#1C1917] rounded-xl shadow-hard-sm btn-pressable flex items-center gap-1.5 min-h-[38px] disabled:opacity-50"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Salin WA</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                disabled={sortedTasks.length === 0}
                className="px-3.5 py-2 bg-stone-100 text-[#1C1917] font-bold text-xs border-2 border-[#1C1917] rounded-xl shadow-hard-sm btn-pressable flex items-center gap-1.5 min-h-[38px] disabled:opacity-50"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak / PDF</span>
              </button>
            </div>

            {/* View Switcher */}
            <div
              role="group"
              aria-label="Pilih mode tampilan checklist"
              className="inline-flex items-center rounded-xl border-2 border-[#1C1917] bg-stone-100 p-1 self-start lg:self-auto shrink-0"
            >
              <button
                type="button"
                onClick={() => setViewMode('grouped')}
                aria-pressed={viewMode === 'grouped'}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
                  viewMode === 'grouped'
                    ? 'bg-white border border-[#1C1917] shadow-xs text-[#1C1917]'
                    : 'text-stone-600 hover:text-[#1C1917]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Per Fase</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-pressed={viewMode === 'list'}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
                  viewMode === 'list'
                    ? 'bg-white border border-[#1C1917] shadow-xs text-[#1C1917]'
                    : 'text-stone-600 hover:text-[#1C1917]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>Daftar</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('kanban')}
                aria-pressed={viewMode === 'kanban'}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
                  viewMode === 'kanban'
                    ? 'bg-white border border-[#1C1917] shadow-xs text-[#1C1917]'
                    : 'text-stone-600 hover:text-[#1C1917]'
                }`}
              >
                <Columns3 className="w-3.5 h-3.5" />
                <span>Kanban</span>
              </button>
            </div>
          </div>
        </div>

        {/* 2. FILTER TOOLBAR */}
        <div className="bg-white border-2 border-[#1C1917] rounded-2xl p-4 shadow-hard-sm space-y-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-full lg:flex-[1.5] lg:min-w-[210px]">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Cari judul atau catatan tugas..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-8 py-2 text-xs font-medium border-2 border-[#1C1917] rounded-xl bg-[#FAF8F5] focus:bg-white focus:outline-none min-h-[42px]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Bersihkan pencarian"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-500 hover:text-[#1C1917]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 lg:flex lg:flex-[2] items-center gap-2.5 w-full lg:w-auto min-w-0">
              <select
                aria-label="Filter kategori"
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="w-full lg:flex-1 min-w-0 px-3 py-2 text-xs font-bold border-2 border-[#1C1917] rounded-xl bg-[#FAF8F5] focus:bg-white focus:outline-none min-h-[42px] truncate"
              >
                <option value="all">Semua Kategori</option>
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter status"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as StatusFilter)}
                className="w-full lg:flex-1 min-w-0 px-3 py-2 text-xs font-bold border-2 border-[#1C1917] rounded-xl bg-[#FAF8F5] focus:bg-white focus:outline-none min-h-[42px] truncate"
              >
                <option value="all">Semua Status</option>
                <option value="todo">Belum Mulai</option>
                <option value="in_progress">Sedang Proses</option>
                <option value="done">Selesai</option>
                <option value="overdue">Terlewat ({overdueCount})</option>
              </select>

              <select
                aria-label="Filter PIC"
                value={filterPic}
                onChange={(e) => setFilterPic(e.target.value)}
                className="w-full lg:flex-1 min-w-0 px-3 py-2 text-xs font-bold border-2 border-[#1C1917] rounded-xl bg-[#FAF8F5] focus:bg-white focus:outline-none min-h-[42px] truncate"
              >
                <option value="all">Semua PIC</option>
                <option value="unassigned">Belum Ada PIC</option>
                {weddingMembers.map((member) => (
                  <option key={member.user_id} value={member.user_id}>
                    {member.full_name} ({ROLE_DISPLAY_LABELS[member.role] ?? member.role})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() =>
                  setFilterPic((prev) =>
                    prev === userProfile.id ? 'all' : userProfile.id
                  )
                }
                aria-pressed={filterPic === userProfile.id}
                className={`px-3 py-2 rounded-xl border-2 border-[#1C1917] text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 min-h-[42px] whitespace-nowrap transition-all btn-pressable ${
                  filterPic === userProfile.id
                    ? 'bg-sky-200 text-[#1C1917] shadow-hard-sm'
                    : 'bg-white text-stone-700 hover:bg-stone-50'
                }`}
              >
                <UserCheck className="w-4 h-4 shrink-0" />
                <span>Tugas Saya{myPendingCount > 0 ? ` (${myPendingCount})` : ''}</span>
              </button>

              <button
                type="button"
                onClick={toggleHideCompleted}
                aria-pressed={hideCompleted}
                className={`px-3 py-2 rounded-xl border-2 border-[#1C1917] text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 min-h-[42px] whitespace-nowrap transition-all btn-pressable ${
                  hideCompleted
                    ? 'bg-rose-200 text-[#1C1917] shadow-hard-sm'
                    : 'bg-white text-stone-700 hover:bg-stone-50'
                }`}
              >
                {hideCompleted ? (
                  <EyeOff className="w-4 h-4 shrink-0" />
                ) : (
                  <Eye className="w-4 h-4 shrink-0" />
                )}
                <span>{hideCompleted ? 'Tampilkan Selesai' : 'Sembunyikan Selesai'}</span>
              </button>

              {canEditPlanning && sortedTasks.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectionMode((prev) => !prev);
                    setSelectedIds(new Set());
                  }}
                  aria-pressed={selectionMode}
                  className={`px-3 py-2 rounded-xl border-2 border-[#1C1917] text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 min-h-[42px] whitespace-nowrap transition-all btn-pressable ${
                    selectionMode
                      ? 'bg-amber-200 text-[#1C1917] shadow-hard-sm'
                      : 'bg-white text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  <CheckSquare className="w-4 h-4 shrink-0" />
                  <span>{selectionMode ? 'Selesai Pilih' : 'Pilih Banyak'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Bulk Action Bar */}
          {selectionMode && canEditPlanning && (
            <div className="p-3 rounded-xl border-2 border-[#1C1917] bg-amber-50 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#1C1917]">
                <span>{validSelectedIds.length} dipilih</span>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedIds(new Set(filteredTasks.map((t) => t.id)))
                  }
                  className="px-2.5 py-1 rounded-lg border border-[#1C1917] bg-white hover:bg-stone-50"
                >
                  Pilih Semua Terlihat ({filteredTasks.length})
                </button>
                {validSelectedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedIds(new Set())}
                    className="px-2.5 py-1 rounded-lg border border-stone-300 bg-white text-stone-600"
                  >
                    Batal Pilih
                  </button>
                )}
              </div>

              {validSelectedIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void handleBulkStatus('done')}
                    className="px-3 py-1.5 rounded-lg border border-[#1C1917] bg-emerald-200 hover:bg-emerald-300 text-xs font-bold text-emerald-950"
                  >
                    Tandai Selesai
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void handleBulkStatus('in_progress')}
                    className="px-3 py-1.5 rounded-lg border border-[#1C1917] bg-amber-200 hover:bg-amber-300 text-xs font-bold text-amber-950"
                  >
                    Sedang Proses
                  </button>
                  <select
                    aria-label="Atur PIC massal"
                    value={bulkPicTarget}
                    disabled={isSubmitting}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '__prompt__') return;
                      setBulkPicTarget(val);
                      void handleBulkAssignPic(val);
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-[#1C1917] bg-white text-xs font-bold"
                  >
                    <option value="__prompt__">Atur PIC...</option>
                    <option value="">Kosongkan PIC</option>
                    {weddingMembers.map((m) => (
                      <option key={m.user_id} value={m.user_id}>
                        {m.full_name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void handleBulkDelete()}
                    className="px-3 py-1.5 rounded-lg border border-[#1C1917] bg-rose-200 hover:bg-rose-300 text-xs font-bold text-rose-950 inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Milestone Pill Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-stone-200/80">
            <div className="flex items-center gap-2 overflow-x-auto py-1.5 max-w-full">
              <span className="text-xs font-bold text-stone-500 uppercase tracking-wider mr-0.5 shrink-0 flex items-center gap-1">
                <Filter className="w-3.5 h-3.5" />
                Milestone:
              </span>
              <button
                type="button"
                onClick={() => setFilterTimeframe('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border-2 transition-all shrink-0 min-h-[36px] btn-pressable ${
                  effectiveTimeframe === 'all'
                    ? 'bg-rose-300 border-[#1C1917] shadow-hard-sm text-[#1C1917]'
                    : 'bg-white border-stone-300 text-stone-700 hover:border-[#1C1917]'
                }`}
              >
                Semua ({sortedTasks.length})
              </button>
              {availableTimeframes.map((tf) => {
                const groupItems = sortedTasks.filter((t) => t.timeframe === tf);
                const groupDone = groupItems.filter((t) => t.status === 'done').length;
                const phaseComplete =
                  groupItems.length > 0 && groupDone === groupItems.length;
                return (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => setFilterTimeframe(tf)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border-2 transition-all shrink-0 min-h-[36px] btn-pressable inline-flex items-center gap-1 ${
                      effectiveTimeframe === tf
                        ? 'bg-rose-300 border-[#1C1917] shadow-hard-sm text-[#1C1917]'
                        : phaseComplete
                          ? 'bg-emerald-50 border-emerald-400 text-emerald-900 hover:border-[#1C1917]'
                          : 'bg-white border-stone-300 text-stone-700 hover:border-[#1C1917]'
                    }`}
                  >
                    {phaseComplete && <Check className="w-3 h-3 text-emerald-700" />}
                    <span>{tf}</span>
                    <span className="text-[10px] opacity-75">
                      ({groupDone}/{groupItems.length})
                    </span>
                  </button>
                );
              })}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-3 py-1.5 rounded-xl text-xs font-bold border border-[#1C1917] bg-stone-100 hover:bg-stone-200 text-stone-800 shrink-0 min-h-[36px]"
              >
                Reset Filter
              </button>
            )}
          </div>
        </div>

        {/* 3. KONTEN CHECKLIST */}
        {filteredTasks.length === 0 ? (
          <div className="bg-white border-2 border-[#1C1917] rounded-2xl p-8 text-center shadow-hard space-y-3">
            <p className="text-xs sm:text-sm font-medium text-stone-600">
              {sortedTasks.length === 0
                ? 'Belum ada tugas persiapan pernikahan. Buat tugas pertama Anda atau muat paket checklist rekomendasi.'
                : 'Tidak ada tugas yang cocok dengan filter atau pencarian saat ini.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {sortedTasks.length === 0 && canEditPlanning && missingPresets.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowPresetModal(true)}
                  className="px-4 py-2 bg-amber-200 text-[#1C1917] font-bold text-xs border-2 border-[#1C1917] rounded-xl shadow-hard-sm btn-pressable inline-flex items-center gap-1.5 min-h-[40px]"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Muat {missingPresets.length} Tugas Rekomendasi</span>
                </button>
              )}
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-4 py-2 bg-white text-[#1C1917] font-bold text-xs border-2 border-[#1C1917] rounded-xl shadow-hard-sm btn-pressable min-h-[40px]"
                >
                  Tampilkan Semua Tugas
                </button>
              )}
            </div>
          </div>
        ) : viewMode === 'grouped' ? (
          <div className="space-y-4">
            {groupedSections.map(([timeframe, groupTasks]) => {
              const allInPhase = sortedTasks.filter((t) => t.timeframe === timeframe);
              const doneInPhase = allInPhase.filter((t) => t.status === 'done').length;
              const phasePercent =
                allInPhase.length > 0
                  ? Math.round((doneInPhase / allInPhase.length) * 100)
                  : 0;
              const isCollapsed = collapsedPhases.has(timeframe);
              const isPhaseDone =
                allInPhase.length > 0 && doneInPhase === allInPhase.length;

              return (
                <section key={timeframe} className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <button
                      type="button"
                      onClick={() => togglePhaseCollapse(timeframe)}
                      aria-expanded={!isCollapsed}
                      className="flex items-center gap-2.5 text-left group"
                    >
                      <span
                        className={`px-3 py-1 rounded-xl border-2 border-[#1C1917] shadow-hard-sm text-xs font-bold text-[#1C1917] inline-flex items-center gap-1.5 ${
                          isPhaseDone ? 'bg-emerald-200' : 'bg-amber-200'
                        }`}
                      >
                        {isCollapsed ? (
                          <ChevronRight className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                        <span>{timeframe}</span>
                      </span>
                      <span className="text-xs font-bold text-stone-600 group-hover:text-[#1C1917]">
                        {doneInPhase} / {allInPhase.length} selesai ({phasePercent}%)
                      </span>
                    </button>

                    {canEditPlanning && (
                      <button
                        type="button"
                        onClick={() =>
                          setModalState({ mode: 'add', defaultTimeframe: timeframe })
                        }
                        className="text-xs font-bold text-rose-700 hover:text-rose-900 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-rose-50"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Tambah di {timeframe}</span>
                      </button>
                    )}
                  </div>

                  {!isCollapsed && (
                    <div className="space-y-2.5">
                      {groupTasks.map((task) => (
                        <ChecklistTaskCard
                          key={task.id}
                          task={task}
                          linkedBudget={
                            task.budget_item_id
                              ? budgetById.get(task.budget_item_id)
                              : undefined
                          }
                          weddingMembers={weddingMembers}
                          canEdit={canEditPlanning}
                          hideTimeframeBadge
                          selectionMode={selectionMode}
                          isSelected={selectedIds.has(task.id)}
                          onToggleSelect={handleToggleSelectTask}
                          onToggleDone={handleToggleDone}
                          onChangeStatus={(t, next) => void handleStatusTransition(t, next)}
                          onEdit={(t) => setModalState({ mode: 'edit', task: t })}
                          onDelete={(t) => void handleDeleteTask(t)}
                        />
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        ) : viewMode === 'list' ? (
          <div className="space-y-3">
            {filteredTasks.map((task) => (
              <ChecklistTaskCard
                key={task.id}
                task={task}
                linkedBudget={
                  task.budget_item_id ? budgetById.get(task.budget_item_id) : undefined
                }
                weddingMembers={weddingMembers}
                canEdit={canEditPlanning}
                selectionMode={selectionMode}
                isSelected={selectedIds.has(task.id)}
                onToggleSelect={handleToggleSelectTask}
                onToggleDone={handleToggleDone}
                onChangeStatus={(t, next) => void handleStatusTransition(t, next)}
                onEdit={(t) => setModalState({ mode: 'edit', task: t })}
                onDelete={(t) => void handleDeleteTask(t)}
              />
            ))}
          </div>
        ) : (
          /* KANBAN BOARD VIEW: Mobile Tabs + Desktop 3 Columns */
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2 lg:hidden">
              {KANBAN_COLUMNS.map((colStatus) => {
                const meta = CHECKLIST_STATUS_META[colStatus];
                const colCount = filteredTasks.filter(
                  (t) => t.status === colStatus
                ).length;
                const active = mobileKanbanCol === colStatus;
                return (
                  <button
                    key={colStatus}
                    type="button"
                    onClick={() => setMobileKanbanCol(colStatus)}
                    className={`px-2.5 py-2.5 rounded-xl border-2 border-[#1C1917] text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                      active
                        ? `${meta.badgeClass} shadow-hard-sm`
                        : 'bg-white text-stone-600'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${meta.dotClass}`} />
                    <span className="truncate">{meta.shortLabel}</span>
                    <span>({colCount})</span>
                  </button>
                );
              })}
            </div>

            <div className="lg:hidden">{renderKanbanColumn(mobileKanbanCol)}</div>

            <div className="hidden lg:grid lg:grid-cols-3 gap-5 items-start">
              {KANBAN_COLUMNS.map((columnStatus) => renderKanbanColumn(columnStatus))}
            </div>
          </div>
        )}

        {modalState && (
          <ChecklistFormModal
            key={
              modalState.mode === 'edit'
                ? `edit-${modalState.task.id}`
                : `add-${modalState.defaultTimeframe ?? 'default'}`
            }
            mode={modalState.mode}
            initialTask={modalState.mode === 'edit' ? modalState.task : undefined}
            linkedBudget={
              modalState.mode === 'edit' && modalState.task.budget_item_id
                ? budgetById.get(modalState.task.budget_item_id)
                : undefined
            }
            canAccessFinance={canAccessFinance}
            defaultTimeframe={
              modalState.mode === 'add' ? modalState.defaultTimeframe : undefined
            }
            weddingDate={wedding.wedding_date}
            weddingMembers={weddingMembers}
            isSubmitting={isSubmitting}
            onOpenTeam={openTeamModal}
            onClose={() => setModalState(null)}
            onSubmit={handleFormSubmit}
          />
        )}

        {showPresetModal && (
          <ChecklistPresetModal
            presets={missingPresets}
            isSubmitting={isSubmitting}
            onClose={() => setShowPresetModal(false)}
            onConfirm={handleConfirmPresetModal}
          />
        )}
      </div>

      {/* TAMPILAN CETAK A4 */}
      <ChecklistPrintView
        wedding={wedding}
        tasks={sortedTasks}
        weddingMembers={weddingMembers}
        formattedWeddingDate={formattedWeddingDate}
      />
    </div>
  );
}
