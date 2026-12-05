'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Header from '@/components/dashboard/Header';
import { useDashboard } from '@/components/dashboard/DashboardContext';
import type { BudgetCategory, BudgetItem, PaymentMilestone } from '@/types/database';
import type { BudgetItemInput, PaymentMilestoneInput } from '@/lib/wedding-data-service';
import { getChecklistDeadlineInfo } from '@/lib/checklist-presets';
import { confirmWeddingAction, showWeddingToast } from '@/lib/wedding-swal';
import {
  BUDGET_CATEGORY_LABELS,
  BUDGET_CATEGORY_OPTIONS,
  BudgetItemModal,
  MilestoneFormModal,
} from '@/components/dashboard/BudgetModals';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Eye,
  Lock,
  Pencil,
  Plus,
  Receipt,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

export default function BudgetPage() {
  const {
    wedding,
    budgetItems,
    checklists,
    canAccessFinance,
    updateTargetBudget,
    addBudgetItem,
    updateBudgetItem,
    deleteBudgetItem,
    addPaymentMilestone,
    updatePaymentMilestone,
    deletePaymentMilestone,
    toggleMilestone,
    uploadMilestoneReceipt,
    removeMilestoneReceipt,
    openMilestoneReceipt,
  } = useDashboard();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<'all' | BudgetCategory>('all');
  const [unpaidOnly, setUnpaidOnly] = useState(false);

  const [itemModal, setItemModal] = useState<
    { mode: 'add' } | { mode: 'edit'; item: BudgetItem } | null
  >(null);

  const [milestoneModal, setMilestoneModal] = useState<
    | { mode: 'add'; budgetItem: BudgetItem }
    | { mode: 'edit'; budgetItem: BudgetItem; milestone: PaymentMilestone }
    | null
  >(null);

  const [editingPlafon, setEditingPlafon] = useState(false);
  const [plafonDraft, setPlafonDraft] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadingMsId, setUploadingMsId] = useState<string | null>(null);

  const receiptInputRef = useRef<HTMLInputElement | null>(null);
  const pendingReceiptTarget = useRef<{ itemId: string; milestoneId: string } | null>(null);

  const targetBudget = Number(wedding.target_budget || 0);
  const totalActual = budgetItems.reduce(
    (acc, curr) => acc + Number(curr.actual_cost || 0),
    0
  );
  const totalPaid = budgetItems
    .flatMap((b) => b.milestones || [])
    .filter((m) => m.is_paid)
    .reduce((acc, m) => acc + Number(m.amount || 0), 0);
  const totalUnpaid = totalActual - totalPaid;
  const budgetRemaining = targetBudget - totalActual;
  const paidPercent = totalActual > 0 ? Math.round((totalPaid / totalActual) * 100) : 0;

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return budgetItems.filter((item) => {
      if (filterCategory !== 'all' && item.category !== filterCategory) return false;
      if (unpaidOnly) {
        const msList = item.milestones ?? [];
        const hasUnpaid =
          msList.length === 0
            ? Number(item.actual_cost || 0) > 0
            : msList.some((m) => !m.is_paid);
        if (!hasUnpaid) return false;
      }
      if (q) {
        const hay = `${item.item_name} ${item.vendor_name ?? ''} ${item.notes ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [budgetItems, filterCategory, unpaidOnly, searchQuery]);

  if (!canAccessFinance) {
    return (
      <div>
        <Header
          title="Wedding Budget & Termin Tagihan"
          subtitle="Kelola alokasi pengeluaran, termin pembayaran vendor, dan bukti transfer."
        />
        <div className="p-4 sm:p-6 lg:p-8 max-w-3xl mx-auto">
          <div className="bg-white border-2 border-[#1C1917] rounded-2xl p-8 shadow-hard text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 border-2 border-[#1C1917] flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6 text-[#1C1917]" />
            </div>
            <h2 className="font-serif text-xl font-bold text-[#1C1917]">
              Akses Anggaran Dibatasi
            </h2>
            <p className="text-xs sm:text-sm text-stone-600">
              Peran <strong>Penerima Tamu</strong> difokuskan untuk check-in tamu hari-H dan tidak memiliki akses ke rincian finansial maupun kontrak vendor pengantin.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const handleSavePlafon = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(plafonDraft.replace(/\D/g, '') || 0);
    setIsSubmitting(true);
    const ok = await updateTargetBudget(numeric);
    setIsSubmitting(false);
    if (ok) {
      setEditingPlafon(false);
      void showWeddingToast({
        title: 'Plafon Anggaran Diperbarui',
        text: `Rp ${numeric.toLocaleString('id-ID')}`,
      });
    }
  };

  const handleItemFormSubmit = async (values: BudgetItemInput) => {
    if (!itemModal) return;
    setIsSubmitting(true);
    const isAdd = itemModal.mode === 'add';
    const ok = isAdd
      ? await addBudgetItem(values)
      : await updateBudgetItem(itemModal.item.id, values);
    setIsSubmitting(false);
    if (!ok) return;

    setItemModal(null);
    void showWeddingToast({
      title: isAdd ? 'Pos Anggaran Ditambahkan' : 'Pos Anggaran Diperbarui',
      text: values.item_name.trim(),
    });
  };

  const handleDeleteItem = async (item: BudgetItem) => {
    const confirmed = await confirmWeddingAction({
      title: 'Hapus Pos Anggaran?',
      text: `"${item.item_name}" beserta seluruh termin pembayarannya akan dihapus.`,
      confirmText: 'Ya, Hapus',
      variant: 'danger',
    });
    if (!confirmed) return;

    const ok = await deleteBudgetItem(item.id);
    if (ok) {
      void showWeddingToast({
        title: 'Pos Anggaran Dihapus',
        text: item.item_name,
        icon: 'info',
      });
    }
  };

  const handleMilestoneSubmit = async (values: PaymentMilestoneInput) => {
    if (!milestoneModal) return;
    setIsSubmitting(true);
    const isAdd = milestoneModal.mode === 'add';
    const ok = isAdd
      ? await addPaymentMilestone(milestoneModal.budgetItem.id, values)
      : await updatePaymentMilestone(
          milestoneModal.budgetItem.id,
          milestoneModal.milestone.id,
          values
        );
    setIsSubmitting(false);
    if (!ok) return;

    setMilestoneModal(null);
    void showWeddingToast({
      title: isAdd ? 'Termin Ditambahkan' : 'Termin Diperbarui',
      text: `${milestoneModal.budgetItem.item_name} — ${values.milestone_title.trim()}`,
    });
  };

  const handleDeleteMilestone = async (item: BudgetItem, ms: PaymentMilestone) => {
    const confirmed = await confirmWeddingAction({
      title: 'Hapus Termin Pembayaran?',
      text: `Termin "${ms.milestone_title}" pada "${item.item_name}" akan dihapus.`,
      confirmText: 'Ya, Hapus',
      variant: 'danger',
    });
    if (!confirmed) return;

    const ok = await deletePaymentMilestone(item.id, ms.id);
    if (ok) {
      void showWeddingToast({
        title: 'Termin Dihapus',
        text: ms.milestone_title,
        icon: 'info',
      });
    }
  };

  const toggleMilestonePaid = async (itemId: string, milestoneId: string) => {
    const item = budgetItems.find((b) => b.id === itemId);
    const ms = item?.milestones?.find((m) => m.id === milestoneId);
    const ok = await toggleMilestone(itemId, milestoneId);
    if (ok && ms) {
      const nextPaid = !ms.is_paid;
      void showWeddingToast({
        title: nextPaid ? 'Pembayaran Termin Dicatat!' : 'Status Termin Diubah',
        text: `${item?.item_name ?? 'Vendor'} — ${ms.milestone_title}`,
        icon: nextPaid ? 'success' : 'info',
      });
    }
  };

  const triggerReceiptPicker = (itemId: string, milestoneId: string) => {
    pendingReceiptTarget.current = { itemId, milestoneId };
    if (receiptInputRef.current) {
      receiptInputRef.current.value = '';
      receiptInputRef.current.click();
    }
  };

  const handleReceiptSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const target = pendingReceiptTarget.current;
    if (!file || !target) return;

    setUploadingMsId(target.milestoneId);
    const ok = await uploadMilestoneReceipt(target.itemId, target.milestoneId, file);
    setUploadingMsId(null);
    pendingReceiptTarget.current = null;
    if (ok) {
      void showWeddingToast({
        title: 'Kuitansi Tersimpan!',
        text: file.name,
      });
    }
  };

  const handleRemoveReceipt = async (itemId: string, ms: PaymentMilestone) => {
    const confirmed = await confirmWeddingAction({
      title: 'Hapus Lampiran Kuitansi?',
      text: `Bukti bayar untuk "${ms.milestone_title}" akan dihapus.`,
      confirmText: 'Ya, Hapus',
      variant: 'danger',
    });
    if (!confirmed) return;

    const ok = await removeMilestoneReceipt(itemId, ms.id);
    if (ok) {
      void showWeddingToast({
        title: 'Kuitansi Dihapus',
        icon: 'info',
      });
    }
  };

  return (
    <div>
      <input
        ref={receiptInputRef}
        type="file"
        accept=".pdf,image/jpeg,image/png,image/webp"
        onChange={(e) => void handleReceiptSelected(e)}
        className="hidden"
      />

      <Header
        title="Wedding Budget & Termin Tagihan"
        subtitle="Kelola alokasi pengeluaran, termin pembayaran vendor (DP, Termin, Pelunasan), dan arsip kuitansi."
      />

      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-5 sm:space-y-6">
        {/* 1. RINGKASAN KEUANGAN */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          <div className="bg-white border-2 border-[#1C1917] rounded-2xl p-4 sm:p-5 shadow-hard flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[11px] sm:text-xs font-bold text-stone-500 uppercase tracking-wider">
                  Target Anggaran
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPlafonDraft(String(targetBudget));
                    setEditingPlafon((prev) => !prev);
                  }}
                  className="text-[11px] font-bold text-rose-700 hover:underline inline-flex items-center gap-0.5"
                >
                  <Pencil className="w-3 h-3" />
                  <span>Ubah</span>
                </button>
              </div>
              {editingPlafon ? (
                <form onSubmit={(e) => void handleSavePlafon(e)} className="mt-2 space-y-2">
                  <input
                    type="number"
                    min={0}
                    step={500000}
                    autoFocus
                    value={plafonDraft}
                    onChange={(e) => setPlafonDraft(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-bold border-2 border-[#1C1917] rounded-lg"
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="flex-1 py-1 text-[11px] font-bold bg-emerald-300 border border-[#1C1917] rounded-lg"
                    >
                      Simpan
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingPlafon(false)}
                      className="px-2.5 py-1 text-[11px] font-bold bg-stone-100 border border-[#1C1917] rounded-lg"
                    >
                      Batal
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="font-serif text-2xl sm:text-3xl font-bold text-[#1C1917]">
                    Rp {(targetBudget / 1000000).toFixed(1)} Jt
                  </div>
                  <div className="text-[11px] sm:text-xs text-stone-600 mt-1 sm:mt-2 font-medium">
                    Batas plafon rencana biaya
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="bg-white border-2 border-[#1C1917] rounded-2xl p-4 sm:p-5 shadow-hard">
            <span className="text-[11px] sm:text-xs font-bold text-stone-500 uppercase tracking-wider block mb-1">
              Total Realisasi Kontrak
            </span>
            <div className="font-serif text-2xl sm:text-3xl font-bold text-[#1C1917]">
              Rp {(totalActual / 1000000).toFixed(1)} Jt
            </div>
            <div
              className={`text-[11px] sm:text-xs font-bold mt-1 sm:mt-2 flex items-center gap-1 ${
                budgetRemaining >= 0 ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {budgetRemaining >= 0 ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Sisa Plafon Rp {(budgetRemaining / 1000000).toFixed(1)} Jt</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Melebihi Plafon Rp {(Math.abs(budgetRemaining) / 1000000).toFixed(1)} Jt
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="bg-white border-2 border-[#1C1917] rounded-2xl p-4 sm:p-5 shadow-hard">
            <span className="text-[11px] sm:text-xs font-bold text-stone-500 uppercase tracking-wider block mb-1">
              Sudah Dibayarkan
            </span>
            <div className="font-serif text-2xl sm:text-3xl font-bold text-blue-700">
              Rp {(totalPaid / 1000000).toFixed(1)} Jt
            </div>
            <div className="text-[11px] sm:text-xs text-stone-600 mt-1 sm:mt-2 font-medium">
              {paidPercent}% dari total kontrak
            </div>
          </div>

          <div className="bg-white border-2 border-[#1C1917] rounded-2xl p-4 sm:p-5 shadow-hard">
            <span className="text-[11px] sm:text-xs font-bold text-stone-500 uppercase tracking-wider block mb-1">
              Sisa Wajib Dilunasi
            </span>
            <div className="font-serif text-2xl sm:text-3xl font-bold text-rose-700">
              Rp {(Math.max(0, totalUnpaid) / 1000000).toFixed(1)} Jt
            </div>
            <div className="text-[11px] sm:text-xs font-bold text-rose-700 mt-1 sm:mt-2">
              {totalUnpaid > 0
                ? 'Jatuh tempo s/d Hari-H'
                : totalActual > 0
                  ? 'Seluruh kontrak telah lunas ✓'
                  : 'Belum ada tagihan'}
            </div>
          </div>
        </div>

        {/* 2. TOOLBAR PENCARIAN, FILTER & TAMBAH POS */}
        <div className="bg-white border-2 border-[#1C1917] rounded-2xl p-4 shadow-hard-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Cari pos anggaran atau nama vendor..."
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

            <select
              aria-label="Filter kategori anggaran"
              value={filterCategory}
              onChange={(e) =>
                setFilterCategory(e.target.value as 'all' | BudgetCategory)
              }
              className="px-3 py-2 text-xs font-bold border-2 border-[#1C1917] rounded-xl bg-[#FAF8F5] focus:bg-white min-h-[42px]"
            >
              <option value="all">Semua Kategori</option>
              {BUDGET_CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setUnpaidOnly((prev) => !prev)}
              aria-pressed={unpaidOnly}
              className={`px-3 py-2 rounded-xl border-2 border-[#1C1917] text-xs font-bold min-h-[42px] transition-colors ${
                unpaidOnly
                  ? 'bg-rose-200 text-[#1C1917] shadow-hard-sm'
                  : 'bg-white text-stone-700 hover:bg-stone-50'
              }`}
            >
              Belum Lunas Saja
            </button>
          </div>

          <button
            type="button"
            onClick={() => setItemModal({ mode: 'add' })}
            className="w-full lg:w-auto px-4 py-2.5 bg-rose-400 text-[#1C1917] font-bold text-xs border-2 border-[#1C1917] rounded-xl shadow-hard-sm btn-pressable flex items-center justify-center gap-1.5 min-h-[42px] shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Pos Anggaran</span>
          </button>
        </div>

        {/* 3. DAFTAR POS ANGGARAN & TERMIN PEMBAYARAN */}
        <div className="bg-white border-2 border-[#1C1917] rounded-2xl p-5 sm:p-6 shadow-hard">
          <div className="pb-3 sm:pb-4 mb-4 sm:mb-6 border-b-2 border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-lg sm:text-xl font-bold text-[#1C1917]">
                Rincian Kontrak &amp; Termin Pembayaran Vendor
              </h3>
              <p className="text-xs text-stone-600 mt-0.5">
                Tambahkan termin DP/pelunasan, tandai lunas, dan simpan scan bukti transfer.
              </p>
            </div>
            <span className="text-xs font-bold text-stone-600">
              Menampilkan {filteredItems.length} dari {budgetItems.length} pos
            </span>
          </div>

          {filteredItems.length === 0 ? (
            <div className="p-8 rounded-2xl border-2 border-dashed border-stone-300 text-center text-xs font-medium text-stone-600 space-y-3">
              <p>
                {budgetItems.length === 0
                  ? 'Belum ada rincian biaya atau vendor untuk pernikahan ini.'
                  : 'Tidak ada pos anggaran yang cocok dengan pencarian atau filter.'}
              </p>
              {budgetItems.length === 0 && (
                <button
                  type="button"
                  onClick={() => setItemModal({ mode: 'add' })}
                  className="px-4 py-2 bg-rose-400 text-[#1C1917] font-bold text-xs border-2 border-[#1C1917] rounded-xl shadow-hard-sm btn-pressable inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah Pos Pertama</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredItems.map((item) => {
                const milestones = item.milestones ?? [];
                const itemPaid = milestones
                  .filter((m) => m.is_paid)
                  .reduce((acc, m) => acc + Number(m.amount || 0), 0);
                const itemRemaining = Number(item.actual_cost || 0) - itemPaid;
                const linkedChecklist = checklists.find(
                  (c) => c.budget_item_id === item.id
                );

                return (
                  <div
                    key={item.id}
                    className="bg-[#FAF8F5] border-2 border-[#1C1917] rounded-2xl p-4 sm:p-5 shadow-hard-sm space-y-3.5"
                  >
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-3 pb-3 border-b border-stone-300">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-100 border border-[#1C1917] text-amber-900">
                            {BUDGET_CATEGORY_LABELS[item.category] ?? item.category}
                          </span>
                          {linkedChecklist && (
                            <Link
                              href="/dashboard/checklist"
                              className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-sky-100 border border-[#1C1917] text-sky-900 hover:bg-sky-200"
                            >
                              <CheckSquare className="w-3 h-3" />
                              <span>Dari Checklist: {linkedChecklist.title}</span>
                            </Link>
                          )}
                          {itemRemaining <= 0 && Number(item.actual_cost || 0) > 0 && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-200 border border-[#1C1917] text-emerald-950">
                              Lunas Penuh ✓
                            </span>
                          )}
                        </div>
                        <h4 className="font-bold text-sm sm:text-base text-[#1C1917]">
                          {item.item_name}
                        </h4>
                        <div className="text-xs font-medium text-stone-600 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span>
                            Vendor:{' '}
                            <strong className="text-stone-900">
                              {item.vendor_name || '-'}
                            </strong>
                          </span>
                          <span>•</span>
                          <span>
                            Estimasi:{' '}
                            <strong>
                              Rp {Number(item.estimated_cost || 0).toLocaleString('id-ID')}
                            </strong>
                          </span>
                          <span>•</span>
                          <span>
                            Kontrak Aktual:{' '}
                            <strong className="text-[#1C1917]">
                              Rp {Number(item.actual_cost || 0).toLocaleString('id-ID')}
                            </strong>
                          </span>
                          {itemRemaining > 0 && (
                            <>
                              <span>•</span>
                              <span className="text-rose-700 font-bold">
                                Sisa: Rp {itemRemaining.toLocaleString('id-ID')}
                              </span>
                            </>
                          )}
                        </div>
                        {item.notes && (
                          <p className="text-[11px] text-stone-600 italic">{item.notes}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setMilestoneModal({ mode: 'add', budgetItem: item })
                          }
                          className="px-3 py-1.5 text-xs font-bold border border-[#1C1917] rounded-xl bg-emerald-200 hover:bg-emerald-300 text-[#1C1917] inline-flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Tambah Termin</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setItemModal({ mode: 'edit', item })}
                          title="Edit pos anggaran"
                          aria-label={`Edit ${item.item_name}`}
                          className="p-2 rounded-xl border border-[#1C1917] bg-white hover:bg-amber-100 text-[#1C1917]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteItem(item)}
                          title="Hapus pos anggaran"
                          aria-label={`Hapus ${item.item_name}`}
                          className="p-2 rounded-xl border border-[#1C1917] bg-white hover:bg-rose-100 text-rose-700"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {milestones.length === 0 ? (
                      <div className="p-3 rounded-xl border border-dashed border-stone-300 bg-white text-xs text-stone-600 flex flex-wrap items-center justify-between gap-2">
                        <span>
                          Belum ada termin pembayaran. Tambahkan DP atau jadwal pelunasan agar mudah dilacak.
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setMilestoneModal({ mode: 'add', budgetItem: item })
                          }
                          className="font-bold text-rose-700 hover:underline"
                        >
                          + Buat Termin Pertama
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {milestones.map((m) => {
                          const dueInfo =
                            !m.is_paid && m.due_date
                              ? getChecklistDeadlineInfo(m.due_date, 'todo')
                              : null;
                          const isUploadingThis = uploadingMsId === m.id;

                          return (
                            <div
                              key={m.id}
                              className={`p-3.5 rounded-xl border-2 border-[#1C1917] flex flex-col justify-between transition-all ${
                                m.is_paid
                                  ? 'bg-emerald-100/70'
                                  : dueInfo?.isOverdue
                                    ? 'bg-rose-50/70'
                                    : 'bg-white'
                              }`}
                            >
                              <div>
                                <div className="flex items-start justify-between gap-2 mb-1">
                                  <span className="font-bold text-xs text-[#1C1917]">
                                    {m.milestone_title}
                                  </span>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <span
                                      className={`text-[9px] sm:text-[10px] font-bold px-2 py-0.5 rounded-full border border-[#1C1917] ${
                                        m.is_paid
                                          ? 'bg-emerald-300 text-emerald-950'
                                          : dueInfo?.isOverdue
                                            ? 'bg-rose-300 text-rose-950'
                                            : 'bg-rose-200 text-rose-900'
                                      }`}
                                    >
                                      {m.is_paid
                                        ? 'LUNAS'
                                        : dueInfo?.isOverdue
                                          ? 'TERLEWAT'
                                          : 'BELUM'}
                                    </span>
                                  </div>
                                </div>

                                <div className="font-serif font-bold text-sm sm:text-base text-[#1C1917]">
                                  Rp {Number(m.amount || 0).toLocaleString('id-ID')}
                                </div>

                                <div className="text-[10px] sm:text-[11px] text-stone-600 mt-1 flex items-center gap-1">
                                  <Calendar className="w-3 h-3 shrink-0" />
                                  <span>
                                    {m.is_paid && m.paid_date
                                      ? `Dibayar: ${m.paid_date}`
                                      : `Jatuh Tempo: ${dueInfo?.formattedShort ?? m.due_date ?? 'Menyesuaikan'}`}
                                  </span>
                                </div>
                              </div>

                              <div className="mt-3 pt-2.5 border-t border-stone-200 space-y-2">
                                <div className="flex items-center justify-between gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => void toggleMilestonePaid(item.id, m.id)}
                                    className={`text-[10px] sm:text-[11px] font-bold px-2.5 py-1.5 rounded-lg border border-[#1C1917] shadow-hard-sm btn-pressable min-h-[34px] flex items-center justify-center ${
                                      m.is_paid
                                        ? 'bg-stone-200 text-stone-800'
                                        : 'bg-emerald-300 text-emerald-950'
                                    }`}
                                  >
                                    {m.is_paid ? 'Batal Lunas' : 'Tandai Lunas ✓'}
                                  </button>

                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setMilestoneModal({
                                          mode: 'edit',
                                          budgetItem: item,
                                          milestone: m,
                                        })
                                      }
                                      title="Edit termin"
                                      aria-label={`Edit termin ${m.milestone_title}`}
                                      className="p-1.5 rounded-lg border border-[#1C1917] bg-white hover:bg-amber-100"
                                    >
                                      <Pencil className="w-3 h-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleDeleteMilestone(item, m)}
                                      title="Hapus termin"
                                      aria-label={`Hapus termin ${m.milestone_title}`}
                                      className="p-1.5 rounded-lg border border-[#1C1917] bg-white hover:bg-rose-100 text-rose-700"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </div>
                                </div>

                                {/* Kuitansi Actions */}
                                <div className="flex items-center justify-between gap-2 text-[11px]">
                                  {m.receipt_url ? (
                                    <div className="flex items-center gap-2">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void openMilestoneReceipt(m.receipt_url!)
                                        }
                                        className="font-bold text-blue-700 hover:underline inline-flex items-center gap-1"
                                      >
                                        <Eye className="w-3 h-3" />
                                        <span>Lihat Kuitansi</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void handleRemoveReceipt(item.id, m)
                                        }
                                        className="font-semibold text-rose-700 hover:underline"
                                      >
                                        Hapus
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={isUploadingThis}
                                      onClick={() => triggerReceiptPicker(item.id, m.id)}
                                      className="font-bold text-stone-700 hover:text-[#1C1917] inline-flex items-center gap-1 disabled:opacity-50"
                                    >
                                      {isUploadingThis ? (
                                        <span>Mengunggah...</span>
                                      ) : (
                                        <>
                                          <Upload className="w-3 h-3" />
                                          <Receipt className="w-3 h-3" />
                                          <span>Upload Kuitansi</span>
                                        </>
                                      )}
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {itemModal && (
          <BudgetItemModal
            mode={itemModal.mode}
            initialItem={itemModal.mode === 'edit' ? itemModal.item : undefined}
            isSubmitting={isSubmitting}
            onClose={() => setItemModal(null)}
            onSubmit={handleItemFormSubmit}
          />
        )}

        {milestoneModal && (
          <MilestoneFormModal
            mode={milestoneModal.mode}
            budgetItemName={milestoneModal.budgetItem.item_name}
            initialMilestone={
              milestoneModal.mode === 'edit' ? milestoneModal.milestone : undefined
            }
            isSubmitting={isSubmitting}
            onClose={() => setMilestoneModal(null)}
            onSubmit={handleMilestoneSubmit}
          />
        )}
      </div>
    </div>
  );
}
