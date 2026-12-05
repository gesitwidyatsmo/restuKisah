'use client';

import type { ChecklistItem, Wedding, WeddingMemberInfo } from '@/types/database';
import {
  CHECKLIST_STATUS_META,
  getAvailableTimeframes,
  getChecklistDeadlineInfo,
  getMemberDisplayName,
  sortChecklistItems,
} from '@/lib/checklist-presets';

interface ChecklistPrintViewProps {
  wedding: Wedding;
  tasks: ChecklistItem[];
  weddingMembers: WeddingMemberInfo[];
  formattedWeddingDate: string;
}

export function ChecklistPrintView({
  wedding,
  tasks,
  weddingMembers,
  formattedWeddingDate,
}: ChecklistPrintViewProps) {
  const sorted = sortChecklistItems(tasks);
  const completedCount = sorted.filter((t) => t.status === 'done').length;
  const inProgressCount = sorted.filter((t) => t.status === 'in_progress').length;
  const progressPercent =
    sorted.length > 0 ? Math.round((completedCount / sorted.length) * 100) : 0;

  const timeframes = getAvailableTimeframes(sorted);

  return (
    <div className="hidden print:block bg-white text-[#1C1917] space-y-4">
      {/* Kop Cetak */}
      <div className="border-b-2 border-[#1C1917] pb-3 flex items-start justify-between gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-stone-500">
            RestuKisah • Wedding Checklist & Timeline Planner
          </p>
          <h1 className="font-serif text-xl font-bold text-[#1C1917] mt-0.5">
            Daftar Persiapan Pernikahan
          </h1>
          <p className="text-xs font-semibold text-stone-700 mt-0.5">
            {wedding.bride_name} &amp; {wedding.groom_name} • {formattedWeddingDate} (
            {wedding.location_city})
          </p>
        </div>

        <div className="border border-[#1C1917] rounded-lg px-3 py-2 text-right shrink-0 bg-stone-50">
          <div className="text-[10px] font-bold uppercase text-stone-500">Progres Persiapan</div>
          <div className="text-sm font-bold text-[#1C1917]">
            {completedCount} / {sorted.length} Selesai ({progressPercent}%)
          </div>
          {inProgressCount > 0 && (
            <div className="text-[10px] text-stone-600">{inProgressCount} sedang diproses</div>
          )}
        </div>
      </div>

      {/* Daftar per Milestone */}
      <div className="space-y-4">
        {timeframes.map((tf) => {
          const groupItems = sorted.filter((t) => t.timeframe === tf);
          if (groupItems.length === 0) return null;
          const groupDone = groupItems.filter((t) => t.status === 'done').length;

          return (
            <section key={tf} className="break-inside-avoid border border-[#1C1917] rounded-lg overflow-hidden">
              <div className="bg-stone-100 border-b border-[#1C1917] px-3 py-1.5 flex items-center justify-between">
                <span className="text-xs font-bold text-[#1C1917]">{tf}</span>
                <span className="text-[10px] font-bold text-stone-600">
                  {groupDone}/{groupItems.length} selesai
                </span>
              </div>

              <div className="divide-y divide-stone-200">
                {groupItems.map((item) => {
                  const statusMeta = CHECKLIST_STATUS_META[item.status] ?? CHECKLIST_STATUS_META.todo;
                  const deadlineInfo = getChecklistDeadlineInfo(item.deadline, item.status);
                  const picName = getMemberDisplayName(item.assigned_to, weddingMembers);
                  const checkGlyph =
                    item.status === 'done' ? '✓' : item.status === 'in_progress' ? '~' : '';

                  return (
                    <div
                      key={item.id}
                      className="px-3 py-2 flex items-start justify-between gap-3 text-[11px]"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className="w-4 h-4 mt-0.5 border border-[#1C1917] rounded-xs inline-flex items-center justify-center text-[10px] font-bold shrink-0">
                          {checkGlyph}
                        </span>
                        <div className="min-w-0">
                          <div
                            className={`font-bold ${
                              item.status === 'done' ? 'line-through text-stone-500' : 'text-[#1C1917]'
                            }`}
                          >
                            {item.title}
                          </div>
                          {item.notes && (
                            <div className="text-[10px] text-stone-600 mt-0.5">{item.notes}</div>
                          )}
                          <div className="flex flex-wrap items-center gap-2 mt-1 text-[10px] text-stone-600">
                            <span>Kategori: {item.category}</span>
                            {picName && <span>• PIC: {picName}</span>}
                            {deadlineInfo && (
                              <span>
                                • Batas: {deadlineInfo.formattedShort}
                                {deadlineInfo.isOverdue ? ' (Terlewat)' : ''}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <span className="text-[10px] font-bold px-2 py-0.5 rounded border border-stone-400 shrink-0">
                        {statusMeta.shortLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
