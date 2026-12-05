'use client';

import { useEffect, useState } from 'react';
import type { RundownItem } from '@/types/database';
import type { RundownItemInput } from '@/lib/wedding-data-service';
import { X } from 'lucide-react';

interface RundownFormModalProps {
  mode: 'add' | 'edit';
  initialItem?: RundownItem;
  defaultOrderIndex?: number;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (values: RundownItemInput) => Promise<void>;
}

export function RundownFormModal({
  mode,
  initialItem,
  defaultOrderIndex = 1,
  isSubmitting,
  onClose,
  onSubmit,
}: RundownFormModalProps) {
  const [values, setValues] = useState<RundownItemInput>({
    time_start: initialItem?.time_start ? initialItem.time_start.slice(0, 5) : '08:00',
    time_end: initialItem?.time_end ? initialItem.time_end.slice(0, 5) : '09:00',
    activity_title: initialItem?.activity_title ?? '',
    location: initialItem?.location ?? '',
    pic_name: initialItem?.pic_name ?? '',
    pic_contact: initialItem?.pic_contact ?? '',
    notes: initialItem?.notes ?? '',
    order_index: initialItem?.order_index ?? defaultOrderIndex,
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
    if (!values.activity_title.trim() || !values.time_start || !values.time_end || isSubmitting) {
      return;
    }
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
              {mode === 'add' ? 'Tambah Agenda Rundown Hari-H' : 'Edit Agenda Rundown'}
            </h3>
            <p className="text-xs text-stone-600 mt-0.5">
              Tentukan waktu pelaksanaan, lokasi, penanggung jawab (PIC), dan kontak darurat.
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Tutup modal rundown"
            className="p-2 rounded-xl border border-[#1C1917] bg-stone-100 hover:bg-stone-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
                Waktu Mulai (WIB) *
              </label>
              <input
                type="time"
                required
                value={values.time_start}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, time_start: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm border-2 border-[#1C1917] rounded-xl focus:outline-none min-h-[44px]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
                Waktu Selesai (WIB) *
              </label>
              <input
                type="time"
                required
                value={values.time_end}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, time_end: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm border-2 border-[#1C1917] rounded-xl focus:outline-none min-h-[44px]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
              Nama Aktivitas / Prosesi *
            </label>
            <input
              type="text"
              required
              autoFocus
              placeholder="Contoh: Prosesi Akad Nikah & Ijab Kabul"
              value={values.activity_title}
              onChange={(e) =>
                setValues((prev) => ({ ...prev, activity_title: e.target.value }))
              }
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm border-2 border-[#1C1917] rounded-xl focus:outline-none min-h-[44px]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
              Lokasi / Area (Opsional)
            </label>
            <input
              type="text"
              placeholder="Contoh: Ruang Utama Masjid / Pelaminan Ballroom"
              value={values.location ?? ''}
              onChange={(e) => setValues((prev) => ({ ...prev, location: e.target.value }))}
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm border-2 border-[#1C1917] rounded-xl focus:outline-none min-h-[44px]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
                Nama PIC (Opsional)
              </label>
              <input
                type="text"
                placeholder="Contoh: Koordinator WO / Pak Budi"
                value={values.pic_name ?? ''}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, pic_name: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm border-2 border-[#1C1917] rounded-xl focus:outline-none min-h-[44px]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
                Kontak WhatsApp PIC
              </label>
              <input
                type="tel"
                placeholder="08123456789"
                value={values.pic_contact ?? ''}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, pic_contact: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm border-2 border-[#1C1917] rounded-xl focus:outline-none min-h-[44px]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
              Catatan Teknis / Perlengkapan (Opsional)
            </label>
            <textarea
              rows={2}
              placeholder="Contoh: Siapkan baki mahar, mic wireless 2 unit, dan buku nikah."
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
              disabled={isSubmitting || !values.activity_title.trim()}
              className="px-5 py-2.5 text-xs font-bold border-2 border-[#1C1917] rounded-xl bg-rose-400 text-[#1C1917] shadow-hard-sm btn-pressable min-h-[44px] disabled:opacity-60"
            >
              {isSubmitting
                ? 'Menyimpan...'
                : mode === 'add'
                  ? 'Simpan Agenda'
                  : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
