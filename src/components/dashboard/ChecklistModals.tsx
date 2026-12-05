'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type {
  BudgetCategory,
  BudgetItem,
  ChecklistItem,
  ChecklistStatus,
  WeddingMemberInfo,
} from '@/types/database';
import {
  CHECKLIST_CATEGORIES,
  ROLE_DISPLAY_LABELS,
  STANDARD_CHECKLIST_TIMEFRAMES,
  getChecklistDeadlineInfo,
  resolveBudgetCategoryFromChecklist,
  suggestChecklistDeadline,
} from '@/lib/checklist-presets';
import { BUDGET_CATEGORY_OPTIONS } from './BudgetModals';
import { Calendar, Check, Sparkles, Tag, Users, Wallet, X } from 'lucide-react';

export interface ChecklistFormValues {
  title: string;
  category: string;
  timeframe: string;
  status: ChecklistStatus;
  deadline: string;
  assigned_to: string;
  notes: string;
  hasBudget: boolean;
  budgetCategory: BudgetCategory;
  vendorName: string;
  estimatedCost: number;
  actualCost: number;
}

interface ChecklistFormModalProps {
  mode: 'add' | 'edit';
  initialTask?: ChecklistItem;
  linkedBudget?: BudgetItem;
  canAccessFinance?: boolean;
  defaultTimeframe?: string;
  weddingDate?: string;
  weddingMembers: WeddingMemberInfo[];
  isSubmitting: boolean;
  onOpenTeam?: () => void;
  onClose: () => void;
  onSubmit: (values: ChecklistFormValues) => Promise<void>;
}

export function ChecklistFormModal({
  mode,
  initialTask,
  linkedBudget,
  canAccessFinance = true,
  defaultTimeframe,
  weddingDate,
  weddingMembers,
  isSubmitting,
  onOpenTeam,
  onClose,
  onSubmit,
}: ChecklistFormModalProps) {
  const initialCategory = initialTask?.category ?? CHECKLIST_CATEGORIES[1];
  const initialTitle = initialTask?.title ?? '';

  const [values, setValues] = useState<ChecklistFormValues>({
    title: initialTitle,
    category: initialCategory,
    timeframe: initialTask?.timeframe ?? defaultTimeframe ?? 'H-3 Bulan',
    status: initialTask?.status ?? 'todo',
    deadline: initialTask?.deadline ? initialTask.deadline.slice(0, 10) : '',
    assigned_to: initialTask?.assigned_to ?? '',
    notes: initialTask?.notes ?? '',
    hasBudget: Boolean(linkedBudget),
    budgetCategory:
      linkedBudget?.category ??
      resolveBudgetCategoryFromChecklist(initialCategory, initialTitle),
    vendorName: linkedBudget?.vendor_name ?? '',
    estimatedCost: linkedBudget?.estimated_cost ?? 0,
    actualCost: linkedBudget?.actual_cost ?? 0,
  });
  const [budgetCatTouched, setBudgetCatTouched] = useState<boolean>(Boolean(linkedBudget));

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSubmitting, onClose]);

  const categoryOptions: string[] = [...CHECKLIST_CATEGORIES];
  if (values.category && !categoryOptions.includes(values.category)) {
    categoryOptions.unshift(values.category);
  }

  const timeframeOptions: string[] = [...STANDARD_CHECKLIST_TIMEFRAMES];
  if (values.timeframe && !timeframeOptions.includes(values.timeframe)) {
    timeframeOptions.push(values.timeframe);
  }

  const suggestedDeadline = suggestChecklistDeadline(weddingDate, values.timeframe);
  const suggestedFormatted = suggestedDeadline
    ? getChecklistDeadlineInfo(suggestedDeadline, 'todo')?.formattedShort ?? suggestedDeadline
    : '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!values.title.trim() || isSubmitting) return;
    await onSubmit(values);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="checklist-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-white border-3 border-[#1C1917] rounded-3xl p-5 sm:p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-hard-xl"
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h3
              id="checklist-modal-title"
              className="font-serif text-lg sm:text-xl font-bold text-[#1C1917]"
            >
              {mode === 'add' ? 'Tambah Tugas Persiapan' : 'Edit Tugas Persiapan'}
            </h3>
            <p className="text-xs text-stone-600 mt-0.5">
              Catat rencana kerja, target milestone, penanggung jawab (PIC), dan catatan penting.
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="p-2 rounded-xl border border-[#1C1917] bg-stone-100 hover:bg-stone-200 disabled:opacity-50"
            aria-label="Tutup modal tugas"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          <div>
            <label
              htmlFor="checklist-title-input"
              className="block text-xs font-bold text-stone-700 uppercase mb-1"
            >
              Judul Tugas <span className="text-rose-600">*</span>
            </label>
            <input
              id="checklist-title-input"
              type="text"
              required
              autoFocus
              placeholder="Contoh: Booking Mobil Pengantin & Dekorasi Bunga"
              value={values.title}
              onChange={(e) => setValues((prev) => ({ ...prev, title: e.target.value }))}
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm border-2 border-[#1C1917] rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-300 min-h-[44px]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="checklist-category-select"
                className="block text-xs font-bold text-stone-700 uppercase mb-1"
              >
                Kategori
              </label>
              <select
                id="checklist-category-select"
                value={values.category}
                onChange={(e) => {
                  const nextCat = e.target.value;
                  setValues((prev) => ({
                    ...prev,
                    category: nextCat,
                    budgetCategory: budgetCatTouched
                      ? prev.budgetCategory
                      : resolveBudgetCategoryFromChecklist(nextCat, prev.title),
                  }));
                }}
                className="w-full px-3 py-2.5 text-xs font-bold border-2 border-[#1C1917] rounded-xl focus:outline-none bg-white min-h-[44px]"
              >
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="checklist-timeframe-select"
                className="block text-xs font-bold text-stone-700 uppercase mb-1"
              >
                Target Waktu (Milestone)
              </label>
              <select
                id="checklist-timeframe-select"
                value={values.timeframe}
                onChange={(e) => setValues((prev) => ({ ...prev, timeframe: e.target.value }))}
                className="w-full px-3 py-2.5 text-xs font-bold border-2 border-[#1C1917] rounded-xl focus:outline-none bg-white min-h-[44px]"
              >
                {timeframeOptions.map((tf) => (
                  <option key={tf} value={tf}>
                    {tf}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="checklist-status-select"
                className="block text-xs font-bold text-stone-700 uppercase mb-1"
              >
                Status Pengerjaan
              </label>
              <select
                id="checklist-status-select"
                value={values.status}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, status: e.target.value as ChecklistStatus }))
                }
                className="w-full px-3 py-2.5 text-xs font-bold border-2 border-[#1C1917] rounded-xl focus:outline-none bg-white min-h-[44px]"
              >
                <option value="todo">Belum Mulai</option>
                <option value="in_progress">Sedang Proses</option>
                <option value="done">Selesai</option>
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label
                  htmlFor="checklist-pic-select"
                  className="block text-xs font-bold text-stone-700 uppercase"
                >
                  Penanggung Jawab (PIC)
                </label>
                {onOpenTeam && (
                  <button
                    type="button"
                    onClick={onOpenTeam}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-purple-700 hover:text-purple-900 underline"
                  >
                    <Users className="w-3 h-3" />
                    <span>Kelola Tim</span>
                  </button>
                )}
              </div>
              <select
                id="checklist-pic-select"
                value={values.assigned_to}
                onChange={(e) => setValues((prev) => ({ ...prev, assigned_to: e.target.value }))}
                className="w-full px-3 py-2.5 text-xs font-bold border-2 border-[#1C1917] rounded-xl focus:outline-none bg-white min-h-[44px]"
              >
                <option value="">Belum Ditentukan</option>
                {weddingMembers.map((member) => (
                  <option key={member.user_id} value={member.user_id}>
                    {member.full_name} ({ROLE_DISPLAY_LABELS[member.role] ?? member.role})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label
                htmlFor="checklist-deadline-input"
                className="block text-xs font-bold text-stone-700 uppercase"
              >
                Batas Tanggal (Opsional)
              </label>
              {suggestedDeadline && values.deadline !== suggestedDeadline && (
                <button
                  type="button"
                  onClick={() =>
                    setValues((prev) => ({ ...prev, deadline: suggestedDeadline }))
                  }
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 hover:text-rose-900 underline"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Pakai saran ({suggestedFormatted})</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <input
                id="checklist-deadline-input"
                type="date"
                value={values.deadline}
                onChange={(e) => setValues((prev) => ({ ...prev, deadline: e.target.value }))}
                className="flex-1 px-3.5 py-2.5 text-xs sm:text-sm border-2 border-[#1C1917] rounded-xl focus:outline-none min-h-[44px]"
              />
              {values.deadline && (
                <button
                  type="button"
                  onClick={() => setValues((prev) => ({ ...prev, deadline: '' }))}
                  className="px-3 py-2.5 text-xs font-bold border-2 border-[#1C1917] rounded-xl bg-stone-100 hover:bg-stone-200 min-h-[44px]"
                >
                  Hapus
                </button>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="checklist-notes-input"
              className="block text-xs font-bold text-stone-700 uppercase mb-1"
            >
              Catatan &amp; Detail Vendor (Opsional)
            </label>
            <textarea
              id="checklist-notes-input"
              rows={2}
              placeholder="Contoh: Kontak vendor, lokasi meeting, atau catatan perlengkapan..."
              value={values.notes}
              onChange={(e) => setValues((prev) => ({ ...prev, notes: e.target.value }))}
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm border-2 border-[#1C1917] rounded-xl focus:outline-none"
            />
          </div>

          {/* OPSI ANGGARAN TERINTEGRASI KE MENU BUDGET & TERMIN */}
          {canAccessFinance && (
            <div className="rounded-2xl border-2 border-[#1C1917] bg-[#FAF8F5] p-3.5 space-y-3">
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-amber-200 border border-[#1C1917] flex items-center justify-center shrink-0">
                    <Wallet className="w-4 h-4 text-[#1C1917]" />
                  </div>
                  <div>
                    <span className="block text-xs font-bold text-[#1C1917]">
                      Tugas ini memiliki anggaran / biaya
                    </span>
                    <span className="block text-[10px] text-stone-600">
                      Otomatis tersinkron ke menu Budget &amp; Termin Vendor.
                    </span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={values.hasBudget}
                  onChange={(e) =>
                    setValues((prev) => ({ ...prev, hasBudget: e.target.checked }))
                  }
                  className="w-4 h-4 accent-emerald-600 shrink-0"
                />
              </label>

              {mode === 'edit' && linkedBudget && !values.hasBudget && (
                <div className="p-2.5 rounded-xl bg-amber-100 border border-[#1C1917] text-[11px] font-semibold text-amber-950">
                  Pos anggaran <strong>&ldquo;{linkedBudget.item_name}&rdquo;</strong> di menu Budget &amp; Termin akan dihapus saat perubahan disimpan.
                </div>
              )}

              {values.hasBudget && (
                <div className="space-y-3 pt-2 border-t border-stone-300">
                  {linkedBudget && (
                    <div className="text-[11px] font-semibold text-emerald-900 bg-emerald-100 border border-[#1C1917] rounded-xl px-3 py-1.5 flex flex-wrap items-center justify-between gap-2">
                      <span>
                        Terhubung dengan Budget •{' '}
                        {(linkedBudget.milestones ?? []).filter((m) => m.is_paid).length} dari{' '}
                        {(linkedBudget.milestones ?? []).length} termin lunas
                      </span>
                      <Link
                        href="/dashboard/budget"
                        onClick={onClose}
                        className="font-bold text-emerald-950 underline hover:text-rose-700"
                      >
                        Kelola Termin →
                      </Link>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-stone-700 uppercase mb-1">
                        Kategori Budget
                      </label>
                      <select
                        value={values.budgetCategory}
                        onChange={(e) => {
                          setBudgetCatTouched(true);
                          setValues((prev) => ({
                            ...prev,
                            budgetCategory: e.target.value as BudgetCategory,
                          }));
                        }}
                        className="w-full px-2.5 py-2 text-xs font-bold border-2 border-[#1C1917] rounded-xl bg-white min-h-[40px]"
                      >
                        {BUDGET_CATEGORY_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-stone-700 uppercase mb-1">
                        Nama Vendor (Opsional)
                      </label>
                      <input
                        type="text"
                        placeholder="Contoh: Griya Pengantin"
                        value={values.vendorName}
                        onChange={(e) =>
                          setValues((prev) => ({ ...prev, vendorName: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-xs border-2 border-[#1C1917] rounded-xl bg-white focus:outline-none min-h-[40px]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-stone-700 uppercase mb-1">
                        Estimasi Biaya (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={50000}
                        placeholder="0"
                        value={values.estimatedCost}
                        onChange={(e) =>
                          setValues((prev) => ({
                            ...prev,
                            estimatedCost: Number(e.target.value || 0),
                          }))
                        }
                        className="w-full px-3 py-2 text-xs border-2 border-[#1C1917] rounded-xl bg-white focus:outline-none min-h-[40px]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-stone-700 uppercase mb-1">
                        Biaya Deal / Aktual (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={50000}
                        placeholder="0"
                        value={values.actualCost}
                        onChange={(e) =>
                          setValues((prev) => ({
                            ...prev,
                            actualCost: Number(e.target.value || 0),
                          }))
                        }
                        className="w-full px-3 py-2 text-xs border-2 border-[#1C1917] rounded-xl bg-white focus:outline-none min-h-[40px]"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="flex-1 sm:flex-initial px-4 py-2.5 text-xs font-bold border-2 border-[#1C1917] rounded-xl bg-white hover:bg-stone-50 min-h-[44px] disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !values.title.trim()}
              className="flex-1 sm:flex-initial px-5 py-2.5 text-xs font-bold border-2 border-[#1C1917] rounded-xl bg-rose-400 text-[#1C1917] shadow-hard-sm btn-pressable min-h-[44px] disabled:opacity-60"
            >
              {isSubmitting
                ? 'Menyimpan...'
                : mode === 'add'
                  ? 'Simpan Tugas'
                  : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ChecklistPresetModalProps {
  presets: Array<Omit<ChecklistItem, 'id' | 'wedding_id'>>;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: (selected: Array<Omit<ChecklistItem, 'id' | 'wedding_id'>>) => Promise<void>;
}

export function ChecklistPresetModal({
  presets,
  isSubmitting,
  onClose,
  onConfirm,
}: ChecklistPresetModalProps) {
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(
    () => new Set(presets.map((_, idx) => idx))
  );

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isSubmitting, onClose]);

  const toggleIndex = (idx: number) => {
    setSelectedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const handleSubmit = async () => {
    if (isSubmitting || selectedIndices.size === 0) return;
    const chosen = presets.filter((_, idx) => selectedIndices.has(idx));
    await onConfirm(chosen);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="preset-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-white border-3 border-[#1C1917] rounded-3xl p-5 sm:p-6 w-full max-w-2xl max-h-[90vh] flex flex-col shadow-hard-xl gap-4"
      >
        <div className="flex items-start justify-between gap-3 shrink-0">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 border border-[#1C1917] text-[11px] font-bold text-amber-900 mb-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Template Persiapan Pernikahan Indonesia</span>
            </div>
            <h3
              id="preset-modal-title"
              className="font-serif text-lg sm:text-xl font-bold text-[#1C1917]"
            >
              Pilih Paket Tugas Rekomendasi
            </h3>
            <p className="text-xs text-stone-600 mt-0.5">
              Centang tugas yang ingin Anda tambahkan. Tugas yang sudah ada di daftar Anda otomatis dilewati.
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Tutup modal paket rekomendasi"
            className="p-2 rounded-xl border border-[#1C1917] bg-stone-100 hover:bg-stone-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 pb-2 border-b border-stone-200 text-xs shrink-0">
          <span className="font-bold text-stone-700">
            {selectedIndices.size} dari {presets.length} tugas dipilih
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedIndices(new Set(presets.map((_, idx) => idx)))}
              className="px-2.5 py-1 rounded-lg border border-[#1C1917] bg-white hover:bg-stone-50 font-bold"
            >
              Pilih Semua
            </button>
            <button
              type="button"
              onClick={() => setSelectedIndices(new Set())}
              className="px-2.5 py-1 rounded-lg border border-stone-300 bg-stone-50 hover:bg-stone-100 font-bold text-stone-600"
            >
              Kosongkan
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {presets.map((item, idx) => {
            const checked = selectedIndices.has(idx);
            const deadlineInfo = getChecklistDeadlineInfo(item.deadline, 'todo');
            return (
              <label
                key={`${item.timeframe}-${item.title}`}
                className={`p-3 rounded-2xl border-2 cursor-pointer flex items-start gap-3 transition-all ${
                  checked
                    ? 'bg-[#FAF8F5] border-[#1C1917] shadow-hard-sm'
                    : 'bg-white border-stone-200 opacity-65 hover:opacity-100'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleIndex(idx)}
                  className="mt-0.5 w-4 h-4 rounded accent-rose-500 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-xs sm:text-sm text-[#1C1917]">{item.title}</div>
                  {item.notes && (
                    <p className="text-[11px] text-stone-600 mt-0.5">{item.notes}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[10px] font-bold">
                    <span className="px-2 py-0.5 rounded bg-amber-100 border border-[#1C1917] text-amber-900">
                      {item.timeframe}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-stone-100 border border-[#1C1917] text-stone-700">
                      <Tag className="w-2.5 h-2.5" />
                      {item.category}
                    </span>
                    {deadlineInfo && (
                      <span className="inline-flex items-center gap-1 text-stone-600 font-semibold">
                        <Calendar className="w-2.5 h-2.5" />
                        Saran: {deadlineInfo.formattedShort}
                      </span>
                    )}
                  </div>
                </div>
              </label>
            );
          })}
        </div>

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-stone-200 shrink-0">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="px-4 py-2.5 text-xs font-bold border-2 border-[#1C1917] rounded-xl bg-white hover:bg-stone-50 min-h-[44px]"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={isSubmitting || selectedIndices.size === 0}
            onClick={() => void handleSubmit()}
            className="px-5 py-2.5 text-xs font-bold border-2 border-[#1C1917] rounded-xl bg-amber-300 text-[#1C1917] shadow-hard-sm btn-pressable min-h-[44px] inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Check className="w-4 h-4" />
            <span>
              {isSubmitting
                ? 'Menambahkan...'
                : `Tambahkan (${selectedIndices.size} Tugas)`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
