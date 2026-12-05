'use client';

import Link from 'next/link';
import type {
  BudgetItem,
  ChecklistItem,
  ChecklistStatus,
  WeddingMemberInfo,
} from '@/types/database';
import {
  CHECKLIST_STATUS_META,
  getChecklistDeadlineInfo,
  getChecklistModuleLink,
  getMemberDisplayName,
} from '@/lib/checklist-presets';
import {
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  Clock,
  Pencil,
  Tag,
  Trash2,
  User,
  Wallet,
} from 'lucide-react';

interface ChecklistTaskCardProps {
  task: ChecklistItem;
  linkedBudget?: BudgetItem;
  weddingMembers: WeddingMemberInfo[];
  canEdit: boolean;
  compact?: boolean;
  hideTimeframeBadge?: boolean;
  selectionMode?: boolean;
  isSelected?: boolean;
  onToggleSelect?: (taskId: string) => void;
  onToggleDone: (task: ChecklistItem) => void;
  onChangeStatus: (task: ChecklistItem, nextStatus: ChecklistStatus) => void;
  onEdit: (task: ChecklistItem) => void;
  onDelete: (task: ChecklistItem) => void;
  onDragStart?: (e: React.DragEvent<HTMLDivElement>, taskId: string) => void;
}

const STATUS_ORDER: ChecklistStatus[] = ['todo', 'in_progress', 'done'];

export function ChecklistTaskCard({
  task,
  linkedBudget,
  weddingMembers,
  canEdit,
  compact = false,
  hideTimeframeBadge = false,
  selectionMode = false,
  isSelected = false,
  onToggleSelect,
  onToggleDone,
  onChangeStatus,
  onEdit,
  onDelete,
  onDragStart,
}: ChecklistTaskCardProps) {
  const isDone = task.status === 'done';
  const deadlineInfo = getChecklistDeadlineInfo(task.deadline, task.status);
  const picName = getMemberDisplayName(task.assigned_to, weddingMembers);
  const moduleLink = getChecklistModuleLink(task.category, task.title);

  const budgetDisplay = (() => {
    if (!linkedBudget) return null;
    const actual = Number(linkedBudget.actual_cost || 0);
    const estimated = Number(linkedBudget.estimated_cost || 0);
    const amount = actual > 0 ? actual : estimated;
    const paid = (linkedBudget.milestones ?? [])
      .filter((m) => m.is_paid)
      .reduce((acc, m) => acc + Number(m.amount || 0), 0);
    const isFullyPaid = actual > 0 && paid >= actual;
    const paidPercent =
      actual > 0 && paid > 0 && paid < actual ? Math.round((paid / actual) * 100) : 0;
    return {
      amount,
      isEstimateOnly: actual === 0 && estimated > 0,
      isFullyPaid,
      paidPercent,
    };
  })();

  return (
    <div
      draggable={canEdit && !selectionMode && Boolean(onDragStart)}
      onDragStart={
        !selectionMode && onDragStart ? (e) => onDragStart(e, task.id) : undefined
      }
      className={`rounded-2xl border-2 border-[#1C1917] transition-all flex flex-col justify-between gap-3 ${
        compact ? 'p-3.5' : 'p-4 sm:flex-row sm:items-center sm:gap-4'
      } ${
        isSelected
          ? 'bg-rose-50 ring-2 ring-rose-400 shadow-hard'
          : isDone
            ? 'bg-emerald-50/75 shadow-hard-sm opacity-85'
            : deadlineInfo?.isOverdue
              ? 'bg-rose-50/60 shadow-hard hover:shadow-hard-lg'
              : 'bg-white shadow-hard hover:shadow-hard-lg'
      } ${canEdit && !selectionMode && onDragStart ? 'cursor-grab active:cursor-grabbing' : ''}`}
    >
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <div className="pt-0.5 shrink-0">
          {selectionMode && onToggleSelect ? (
            <input
              type="checkbox"
              checked={isSelected}
              aria-label={`Pilih "${task.title}" untuk aksi massal`}
              onChange={() => onToggleSelect(task.id)}
              className="w-5 h-5 rounded-md border-2 border-[#1C1917] accent-rose-500 focus:ring-2 focus:ring-rose-300 cursor-pointer"
            />
          ) : (
            <input
              type="checkbox"
              checked={isDone}
              disabled={!canEdit}
              aria-label={`Tandai "${task.title}" ${isDone ? 'belum selesai' : 'selesai'}`}
              onChange={() => onToggleDone(task)}
              className="w-5 h-5 rounded-md border-2 border-[#1C1917] accent-emerald-600 focus:ring-2 focus:ring-rose-300 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
            />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3
              className={`font-bold text-[#1C1917] ${
                compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'
              } ${isDone ? 'line-through text-stone-500' : ''}`}
            >
              {task.title}
            </h3>

            {deadlineInfo?.isOverdue && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-200 border border-[#1C1917] text-rose-950">
                <AlertTriangle className="w-3 h-3" />
                Terlewat
              </span>
            )}
            {!deadlineInfo?.isOverdue && deadlineInfo?.isDueSoon && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-200 border border-[#1C1917] text-amber-950">
                <Clock className="w-3 h-3" />
                {deadlineInfo.daysRemaining === 0
                  ? 'Hari ini'
                  : `${deadlineInfo.daysRemaining} hari lagi`}
              </span>
            )}
          </div>

          {task.notes && (
            <p className="text-xs text-stone-600 mt-1 leading-relaxed">{task.notes}</p>
          )}

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mt-2">
            <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-md bg-stone-100 border border-[#1C1917] text-stone-700">
              <Tag className="w-3 h-3" />
              {task.category}
            </span>

            {!hideTimeframeBadge && (
              <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-100 border border-[#1C1917] text-amber-900">
                <Clock className="w-3 h-3" />
                {task.timeframe}
              </span>
            )}

            {picName && (
              <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-md bg-sky-100 border border-[#1C1917] text-sky-900">
                <User className="w-3 h-3" />
                {picName}
              </span>
            )}

            {deadlineInfo && (
              <span
                className={`inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold ${
                  deadlineInfo.isOverdue ? 'text-rose-700' : 'text-stone-600'
                }`}
              >
                <Calendar className="w-3 h-3" />
                Batas: {deadlineInfo.formattedShort}
              </span>
            )}

            {budgetDisplay && (
              <span
                className={`inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-md border border-[#1C1917] ${
                  budgetDisplay.isFullyPaid
                    ? 'bg-emerald-100 text-emerald-900'
                    : 'bg-amber-50 text-stone-800'
                }`}
              >
                <Wallet className="w-3 h-3" />
                <span>
                  {budgetDisplay.isEstimateOnly ? 'Est. ' : ''}Rp{' '}
                  {budgetDisplay.amount.toLocaleString('id-ID')}
                  {budgetDisplay.isFullyPaid
                    ? ' • Lunas'
                    : budgetDisplay.paidPercent > 0
                      ? ` • DP ${budgetDisplay.paidPercent}%`
                      : ''}
                </span>
              </span>
            )}

            {moduleLink && (
              <Link
                href={moduleLink.href}
                className="inline-flex items-center gap-0.5 text-[10px] sm:text-[11px] font-bold text-rose-700 hover:text-rose-900 underline ml-0.5"
              >
                <span>{moduleLink.label}</span>
                <ArrowUpRight className="w-3 h-3" />
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Kontrol Status 3-Tahap + Edit/Hapus */}
      <div
        className={`shrink-0 flex flex-wrap items-center gap-2 pt-2 border-t border-stone-200 ${
          compact ? 'justify-between' : 'sm:pt-0 sm:border-t-0 sm:justify-end'
        }`}
      >
        {canEdit ? (
          <div
            role="group"
            aria-label={`Ubah status ${task.title}`}
            className="inline-flex items-center rounded-xl border border-[#1C1917] bg-stone-100 p-0.5"
          >
            {STATUS_ORDER.map((statusOption) => {
              const active = task.status === statusOption;
              const meta = CHECKLIST_STATUS_META[statusOption];
              return (
                <button
                  key={statusOption}
                  type="button"
                  onClick={() => onChangeStatus(task, statusOption)}
                  aria-pressed={active}
                  className={`px-2 py-1 rounded-lg text-[10px] sm:text-[11px] font-bold transition-all min-h-[28px] ${
                    active
                      ? `${meta.badgeClass} border border-[#1C1917] shadow-xs`
                      : 'text-stone-600 hover:text-[#1C1917]'
                  }`}
                >
                  {meta.shortLabel}
                </button>
              );
            })}
          </div>
        ) : (
          <span
            className={`text-[11px] font-bold px-2.5 py-1 rounded-full border border-[#1C1917] ${
              CHECKLIST_STATUS_META[task.status]?.badgeClass ?? 'bg-stone-200 text-stone-800'
            }`}
          >
            {CHECKLIST_STATUS_META[task.status]?.label ?? 'Belum Mulai'}
          </span>
        )}

        {canEdit && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onEdit(task)}
              title="Edit tugas"
              aria-label={`Edit ${task.title}`}
              className="p-2 rounded-lg border border-[#1C1917] bg-white hover:bg-amber-100 text-[#1C1917] shadow-hard-sm transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(task)}
              title="Hapus tugas"
              aria-label={`Hapus ${task.title}`}
              className="p-2 rounded-lg border border-[#1C1917] bg-white hover:bg-rose-100 text-rose-700 shadow-hard-sm transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
