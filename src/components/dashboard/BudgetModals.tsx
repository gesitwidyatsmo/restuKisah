'use client';

import { useEffect, useState } from 'react';
import type { BudgetCategory, BudgetItem, PaymentMilestone } from '@/types/database';
import type { BudgetItemInput, PaymentMilestoneInput } from '@/lib/wedding-data-service';
import { X } from 'lucide-react';

export const BUDGET_CATEGORY_OPTIONS: Array<{ value: BudgetCategory; label: string }> = [
  { value: 'venue', label: 'Venue / Gedung' },
  { value: 'catering', label: 'Catering & Konsumsi' },
  { value: 'decoration', label: 'Dekorasi & Tata Ruang' },
  { value: 'attire_mua', label: 'MUA & Busana' },
  { value: 'documentation', label: 'Dokumentasi Foto/Video' },
  { value: 'entertainment', label: 'Hiburan, MC & Sound' },
  { value: 'invitation_souvenir', label: 'Undangan & Souvenir' },
  { value: 'legal_admin', label: 'Legalitas & KUA' },
  { value: 'emergency_fund', label: 'Dana Cadangan' },
  { value: 'other', label: 'Lainnya' },
];

export const BUDGET_CATEGORY_LABELS: Record<BudgetCategory, string> = Object.fromEntries(
  BUDGET_CATEGORY_OPTIONS.map((o) => [o.value, o.label])
) as Record<BudgetCategory, string>;

interface BudgetItemModalProps {
  mode: 'add' | 'edit';
  initialItem?: BudgetItem;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (values: BudgetItemInput) => Promise<void>;
}

export function BudgetItemModal({
  mode,
  initialItem,
  isSubmitting,
  onClose,
  onSubmit,
}: BudgetItemModalProps) {
  const [values, setValues] = useState<BudgetItemInput>({
    category: initialItem?.category ?? 'venue',
    item_name: initialItem?.item_name ?? '',
    vendor_name: initialItem?.vendor_name ?? '',
    estimated_cost: initialItem?.estimated_cost ?? 0,
    actual_cost: initialItem?.actual_cost ?? 0,
    notes: initialItem?.notes ?? '',
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isSubmitting, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!values.item_name.trim() || isSubmitting) return;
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
        onClick={(e) => e.stopPropagation()}
        className="bg-white border-3 border-[#1C1917] rounded-3xl p-5 sm:p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-hard-xl"
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h3 className="font-serif text-lg sm:text-xl font-bold text-[#1C1917]">
              {mode === 'add' ? 'Tambah Pos Anggaran Vendor' : 'Edit Pos Anggaran'}
            </h3>
            <p className="text-xs text-stone-600 mt-0.5">
              Catat estimasi biaya dan nilai kontrak aktual dengan vendor pernikahan.
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Tutup modal anggaran"
            className="p-2 rounded-xl border border-[#1C1917] bg-stone-100 hover:bg-stone-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
                Kategori
              </label>
              <select
                value={values.category}
                onChange={(e) =>
                  setValues((prev) => ({
                    ...prev,
                    category: e.target.value as BudgetCategory,
                  }))
                }
                className="w-full px-3 py-2.5 text-xs font-bold border-2 border-[#1C1917] rounded-xl bg-white min-h-[44px]"
              >
                {BUDGET_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
                Nama Vendor (Opsional)
              </label>
              <input
                type="text"
                placeholder="Contoh: Sari Rasa Catering"
                value={values.vendor_name ?? ''}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, vendor_name: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm border-2 border-[#1C1917] rounded-xl focus:outline-none min-h-[44px]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
              Nama Pos / Paket Kontrak *
            </label>
            <input
              type="text"
              required
              autoFocus
              placeholder="Contoh: Paket Buffet & Stall 800 Pax"
              value={values.item_name}
              onChange={(e) =>
                setValues((prev) => ({ ...prev, item_name: e.target.value }))
              }
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm border-2 border-[#1C1917] rounded-xl focus:outline-none min-h-[44px]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
                Estimasi Awal (Rp)
              </label>
              <input
                type="number"
                min={0}
                step={50000}
                value={values.estimated_cost}
                onChange={(e) =>
                  setValues((prev) => ({
                    ...prev,
                    estimated_cost: Number(e.target.value || 0),
                  }))
                }
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm border-2 border-[#1C1917] rounded-xl focus:outline-none min-h-[44px]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
                Nilai Kontrak Aktual (Rp) *
              </label>
              <input
                type="number"
                min={0}
                step={50000}
                required
                value={values.actual_cost}
                onChange={(e) =>
                  setValues((prev) => ({
                    ...prev,
                    actual_cost: Number(e.target.value || 0),
                  }))
                }
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm border-2 border-[#1C1917] rounded-xl focus:outline-none min-h-[44px]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
              Catatan Kontrak (Opsional)
            </label>
            <textarea
              rows={2}
              placeholder="Contoh: Sudah termasuk listrik, sound standar, atau bonus stall..."
              value={values.notes ?? ''}
              onChange={(e) => setValues((prev) => ({ ...prev, notes: e.target.value }))}
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm border-2 border-[#1C1917] rounded-xl focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-bold border-2 border-[#1C1917] rounded-xl bg-white hover:bg-stone-50 min-h-[44px]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !values.item_name.trim()}
              className="px-5 py-2.5 text-xs font-bold border-2 border-[#1C1917] rounded-xl bg-rose-400 text-[#1C1917] shadow-hard-sm btn-pressable min-h-[44px] disabled:opacity-60"
            >
              {isSubmitting
                ? 'Menyimpan...'
                : mode === 'add'
                  ? 'Simpan Pos Anggaran'
                  : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface MilestoneFormModalProps {
  mode: 'add' | 'edit';
  budgetItemName: string;
  initialMilestone?: PaymentMilestone;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (values: PaymentMilestoneInput) => Promise<void>;
}

export function MilestoneFormModal({
  mode,
  budgetItemName,
  initialMilestone,
  isSubmitting,
  onClose,
  onSubmit,
}: MilestoneFormModalProps) {
  const [values, setValues] = useState<PaymentMilestoneInput>({
    milestone_title: initialMilestone?.milestone_title ?? '',
    amount: initialMilestone?.amount ?? 0,
    due_date: initialMilestone?.due_date ? initialMilestone.due_date.slice(0, 10) : '',
    is_paid: initialMilestone?.is_paid ?? false,
    paid_date: initialMilestone?.paid_date ? initialMilestone.paid_date.slice(0, 10) : '',
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isSubmitting, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!values.milestone_title.trim() || isSubmitting) return;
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
        onClick={(e) => e.stopPropagation()}
        className="bg-white border-3 border-[#1C1917] rounded-3xl p-5 sm:p-6 w-full max-w-md max-h-[90vh] overflow-y-auto shadow-hard-xl"
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h3 className="font-serif text-lg sm:text-xl font-bold text-[#1C1917]">
              {mode === 'add' ? 'Tambah Termin Pembayaran' : 'Edit Termin Pembayaran'}
            </h3>
            <p className="text-xs text-stone-600 mt-0.5 truncate max-w-[300px]">
              Pos: <strong>{budgetItemName}</strong>
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Tutup modal termin"
            className="p-2 rounded-xl border border-[#1C1917] bg-stone-100 hover:bg-stone-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
              Nama Termin (DP / Pelunasan) *
            </label>
            <input
              type="text"
              required
              autoFocus
              placeholder="Contoh: DP Booking (30%) atau Pelunasan H-7"
              value={values.milestone_title}
              onChange={(e) =>
                setValues((prev) => ({ ...prev, milestone_title: e.target.value }))
              }
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm border-2 border-[#1C1917] rounded-xl focus:outline-none min-h-[44px]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
                Nominal Tagihan (Rp) *
              </label>
              <input
                type="number"
                min={0}
                step={50000}
                required
                value={values.amount}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, amount: Number(e.target.value || 0) }))
                }
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm border-2 border-[#1C1917] rounded-xl focus:outline-none min-h-[44px]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
                Jatuh Tempo (Opsional)
              </label>
              <input
                type="date"
                value={values.due_date ?? ''}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, due_date: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm border-2 border-[#1C1917] rounded-xl focus:outline-none min-h-[44px]"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-bold text-stone-700 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(values.is_paid)}
              onChange={(e) =>
                setValues((prev) => ({
                  ...prev,
                  is_paid: e.target.checked,
                  paid_date: e.target.checked
                    ? prev.paid_date || new Date().toISOString().split('T')[0]
                    : '',
                }))
              }
              className="w-4 h-4 accent-emerald-600"
            />
            <span>Sudah dibayar / lunas</span>
          </label>

          {values.is_paid && (
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
                Tanggal Pembayaran
              </label>
              <input
                type="date"
                value={values.paid_date ?? ''}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, paid_date: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm border-2 border-[#1C1917] rounded-xl focus:outline-none min-h-[44px]"
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-bold border-2 border-[#1C1917] rounded-xl bg-white hover:bg-stone-50 min-h-[44px]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !values.milestone_title.trim()}
              className="px-5 py-2.5 text-xs font-bold border-2 border-[#1C1917] rounded-xl bg-emerald-300 text-[#1C1917] shadow-hard-sm btn-pressable min-h-[44px] disabled:opacity-60"
            >
              {isSubmitting
                ? 'Menyimpan...'
                : mode === 'add'
                  ? 'Tambah Termin'
                  : 'Simpan Termin'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
