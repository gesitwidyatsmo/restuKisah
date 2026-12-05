'use client';

import { useMemo, useState } from 'react';
import Header from '@/components/dashboard/Header';
import { useDashboard } from '@/components/dashboard/DashboardContext';
import type { RundownItem } from '@/types/database';
import type { RundownItemInput } from '@/lib/wedding-data-service';
import { formatWeddingDateIndo } from '@/lib/wedding-data-service';
import { normalizeIndonesianPhone } from '@/lib/auth/validation';
import { confirmWeddingAction, showWeddingModal, showWeddingToast } from '@/lib/wedding-swal';
import { RundownFormModal } from '@/components/dashboard/RundownModal';
import {
  Calendar,
  Clock,
  Copy,
  MapPin,
  MessageCircle,
  Pencil,
  Plus,
  Printer,
  Trash2,
  User,
} from 'lucide-react';

export default function RundownPage() {
  const {
    rundown: rundownList,
    wedding,
    canEditPlanning,
    addRundownItem,
    updateRundownItem,
    deleteRundownItem,
  } = useDashboard();

  const [modalState, setModalState] = useState<
    { mode: 'add' } | { mode: 'edit'; item: RundownItem } | null
  >(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const formattedDate = formatWeddingDateIndo(wedding.wedding_date, 'long');

  const sortedRundown = useMemo(
    () =>
      [...rundownList].sort((a, b) => {
        const timeCmp = (a.time_start || '').localeCompare(b.time_start || '');
        if (timeCmp !== 0) return timeCmp;
        return (a.order_index ?? 0) - (b.order_index ?? 0);
      }),
    [rundownList]
  );

  const handleFormSubmit = async (values: RundownItemInput) => {
    if (!modalState) return;
    setIsSubmitting(true);
    const isAdd = modalState.mode === 'add';
    const ok = isAdd
      ? await addRundownItem(values)
      : await updateRundownItem(modalState.item.id, values);
    setIsSubmitting(false);
    if (!ok) return;

    setModalState(null);
    void showWeddingToast({
      title: isAdd ? 'Agenda Rundown Ditambahkan' : 'Agenda Rundown Diperbarui',
      text: `${values.time_start}–${values.time_end} WIB • ${values.activity_title.trim()}`,
    });
  };

  const handleDelete = async (item: RundownItem) => {
    const confirmed = await confirmWeddingAction({
      title: 'Hapus Agenda Rundown?',
      text: `"${item.activity_title}" (${item.time_start.slice(0, 5)} - ${item.time_end.slice(0, 5)}) akan dihapus.`,
      confirmText: 'Ya, Hapus',
      variant: 'danger',
    });
    if (!confirmed) return;

    const ok = await deleteRundownItem(item.id);
    if (ok) {
      void showWeddingToast({
        title: 'Agenda Dihapus',
        text: item.activity_title,
        icon: 'info',
      });
    }
  };

  const handleCopyWhatsApp = async () => {
    const lines = [
      `*RUNDOWN HARI-H PERNIKAHAN*`,
      `${wedding.bride_name} & ${wedding.groom_name}`,
      `${formattedDate} • ${wedding.location_city}`,
      '',
      ...sortedRundown.map((item, idx) => {
        const timeRange = `${item.time_start.slice(0, 5)} - ${item.time_end.slice(0, 5)} WIB`;
        const loc = item.location ? ` @ ${item.location}` : '';
        const pic = item.pic_name ? ` (PIC: ${item.pic_name})` : '';
        return `${idx + 1}. *${timeRange}* — ${item.activity_title}${loc}${pic}`;
      }),
    ];

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      void showWeddingToast({
        title: 'Rundown Disalin ke Clipboard!',
        text: 'Siap dibagikan ke grup panitia & Wedding Organizer.',
      });
    } catch {
      void showWeddingModal({
        title: 'Gagal Menyalin Otomatis',
        text: 'Browser memblokir akses clipboard. Gunakan tombol Cetak / Simpan PDF.',
        icon: 'warning',
        variant: 'rose',
      });
    }
  };

  return (
    <div>
      <Header
        title="Rundown Hari-H & Run-Sheet"
        subtitle="Susunan jadwal menit demi menit hari pernikahan, pembagian tugas PIC, dan kontak darurat."
      />

      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-5 sm:space-y-6">
        <div className="bg-white border-2 border-[#1C1917] rounded-2xl p-5 sm:p-6 shadow-hard flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6 print:shadow-none print:border">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-stone-100 border border-[#1C1917] text-xs font-bold text-stone-800 mb-2">
              <Calendar className="w-3.5 h-3.5" />
              <span>Hari-H: {formattedDate}</span>
            </div>
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#1C1917]">
              Jadwal Pelaksanaan Acara (Run-Sheet)
            </h2>
            <p className="text-xs text-stone-600 mt-1">
              Susun urutan acara, tugaskan PIC lapangan, lalu cetak PDF atau salin ke WhatsApp panitia.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 print:hidden">
            {canEditPlanning && (
              <button
                type="button"
                onClick={() => setModalState({ mode: 'add' })}
                className="px-4 py-2.5 bg-rose-400 text-[#1C1917] font-bold text-xs border-2 border-[#1C1917] rounded-xl shadow-hard-sm btn-pressable flex items-center justify-center gap-1.5 min-h-[44px]"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Agenda</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleCopyWhatsApp()}
              disabled={sortedRundown.length === 0}
              className="px-4 py-2.5 bg-white text-[#1C1917] font-bold text-xs border-2 border-[#1C1917] rounded-xl shadow-hard-sm btn-pressable flex items-center justify-center gap-1.5 min-h-[44px] disabled:opacity-50"
            >
              <Copy className="w-4 h-4" />
              <span>Salin WA</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              disabled={sortedRundown.length === 0}
              className="px-4 py-2.5 bg-stone-200 text-[#1C1917] font-bold text-xs border-2 border-[#1C1917] rounded-xl shadow-hard-sm btn-pressable flex items-center justify-center gap-2 min-h-[44px] disabled:opacity-50"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak / PDF</span>
            </button>
          </div>
        </div>

        {sortedRundown.length === 0 ? (
          <div className="bg-white border-2 border-[#1C1917] rounded-2xl p-8 text-center text-xs font-medium text-stone-600 shadow-hard space-y-3">
            <p>Belum ada jadwal rundown hari-H yang tersusun untuk pernikahan ini.</p>
            {canEditPlanning && (
              <button
                type="button"
                onClick={() => setModalState({ mode: 'add' })}
                className="px-4 py-2 bg-rose-400 text-[#1C1917] font-bold text-xs border-2 border-[#1C1917] rounded-xl shadow-hard-sm btn-pressable inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Buat Agenda Pertama</span>
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3 sm:space-y-4">
            {sortedRundown.map((item, index) => {
              const cleanPhone = item.pic_contact
                ? normalizeIndonesianPhone(item.pic_contact)
                : '';

              return (
                <div
                  key={item.id}
                  className="bg-white border-2 border-[#1C1917] rounded-2xl p-4 sm:p-5 shadow-hard flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 print:shadow-none print:break-inside-avoid"
                >
                  <div className="flex items-start sm:items-center gap-3 sm:gap-4">
                    <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-amber-200 border-2 border-[#1C1917] shadow-hard-sm flex items-center justify-center font-mono font-bold text-xs sm:text-sm text-[#1C1917] shrink-0">
                      {index + 1}
                    </div>

                    <div>
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-100 border border-[#1C1917] text-[10px] sm:text-[11px] font-bold font-mono text-rose-900 mb-1">
                        <Clock className="w-3 h-3" />
                        <span>
                          {item.time_start.slice(0, 5)} - {item.time_end.slice(0, 5)} WIB
                        </span>
                      </div>
                      <h3 className="font-bold text-sm sm:text-base text-[#1C1917]">
                        {item.activity_title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs text-stone-600 mt-1">
                        {item.location && (
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-rose-500" />
                            <span>{item.location}</span>
                          </span>
                        )}
                        {item.pic_name && (
                          <span className="flex items-center gap-1 font-semibold text-stone-800">
                            <User className="w-3.5 h-3.5 text-blue-500" />
                            <span>PIC: {item.pic_name}</span>
                          </span>
                        )}
                        {cleanPhone && (
                          <a
                            href={`https://wa.me/${cleanPhone}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline print:text-stone-700"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>{item.pic_contact}</span>
                          </a>
                        )}
                      </div>
                      {item.notes && (
                        <p className="text-xs text-stone-600 mt-1.5 leading-relaxed">
                          {item.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-stone-200 self-end sm:self-auto">
                    <span className="text-[10px] sm:text-xs font-bold px-3 py-1 rounded-full bg-emerald-100 border border-[#1C1917] text-emerald-800">
                      Terjadwal
                    </span>

                    {canEditPlanning && (
                      <div className="flex items-center gap-1.5 print:hidden">
                        <button
                          type="button"
                          onClick={() => setModalState({ mode: 'edit', item })}
                          title="Edit agenda"
                          aria-label={`Edit ${item.activity_title}`}
                          className="p-2 rounded-xl border border-[#1C1917] bg-white hover:bg-amber-100 text-[#1C1917] shadow-hard-sm"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(item)}
                          title="Hapus agenda"
                          aria-label={`Hapus ${item.activity_title}`}
                          className="p-2 rounded-xl border border-[#1C1917] bg-white hover:bg-rose-100 text-rose-700 shadow-hard-sm"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {modalState && (
          <RundownFormModal
            mode={modalState.mode}
            initialItem={modalState.mode === 'edit' ? modalState.item : undefined}
            defaultOrderIndex={sortedRundown.length + 1}
            isSubmitting={isSubmitting}
            onClose={() => setModalState(null)}
            onSubmit={handleFormSubmit}
          />
        )}
      </div>
    </div>
  );
}
