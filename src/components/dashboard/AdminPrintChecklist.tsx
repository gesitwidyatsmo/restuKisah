'use client';

import type {
  AdminDocStage,
  AdminDocStatus,
  AdminDocument,
  AdminRegionProfile,
  Wedding,
} from '@/types/database';
import {
  EXTRA_CONDITION_OPTIONS,
  getAdminDeadlineInfo,
  getStageDisplayMeta,
  parseAdminFileDisplay,
  sortAdminDocuments,
} from '@/lib/admin-kua-presets';

const PRINT_STATUS_LABEL: Record<AdminDocStatus, string> = {
  not_started: 'Belum',
  in_progress: 'Proses',
  ready_to_submit: 'Siap Kirim',
  completed: 'Selesai',
  not_applicable: 'Tidak Berlaku',
};

const PRINT_SIDE_LABEL: Record<'both' | 'groom' | 'bride', string> = {
  both: 'Bersama',
  groom: 'Pria',
  bride: 'Wanita',
};

interface AdminPrintChecklistProps {
  wedding: Wedding;
  documents: AdminDocument[];
  adminRegionProfile: AdminRegionProfile;
  formattedWeddingDate: string;
  kuaDeadline: string;
  activeMarriageLabel: string;
  activeRegionLabel: string;
  activeDomicileLabel: string;
}

export function AdminPrintChecklist({
  wedding,
  documents,
  adminRegionProfile,
  formattedWeddingDate,
  kuaDeadline,
  activeMarriageLabel,
  activeRegionLabel,
  activeDomicileLabel,
}: AdminPrintChecklistProps) {
  const stageMeta = getStageDisplayMeta(adminRegionProfile);
  const activeDocs = sortAdminDocuments(
    documents.filter((d) => d.status !== 'not_applicable')
  );
  const inactiveCount = documents.length - activeDocs.length;
  const completedCount = activeDocs.filter((d) => d.status === 'completed').length;
  const progressPercent =
    activeDocs.length > 0 ? Math.round((completedCount / activeDocs.length) * 100) : 0;

  const extraLabels = adminRegionProfile.extra_conditions
    .map((c) => EXTRA_CONDITION_OPTIONS.find((opt) => opt.value === c)?.label)
    .filter(Boolean);

  const stages: AdminDocStage[] = ['rt_rw', 'kelurahan', 'kesehatan', 'kua_disdukcapil'];

  return (
    <div className="hidden print:block bg-white text-[#1C1917] space-y-4">
      {/* Kop Dokumen */}
      <div className="border-b-2 border-[#1C1917] pb-3 flex items-start justify-between gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-stone-500">
            RestuKisah • Checklist Birokrasi Pernikahan
          </p>
          <h1 className="font-serif text-xl font-bold text-[#1C1917] mt-0.5">
            {adminRegionProfile.marriage_type === 'disdukcapil'
              ? 'Daftar Berkas Administrasi & Catatan Sipil'
              : 'Daftar Berkas Administrasi KUA & SIMKAH'}
          </h1>
          <p className="text-xs font-semibold text-stone-700 mt-0.5">
            {wedding.bride_name} &amp; {wedding.groom_name}
          </p>
        </div>

        <div className="border border-[#1C1917] rounded-lg px-3 py-2 text-right shrink-0 bg-stone-50">
          <div className="text-[10px] font-bold uppercase text-stone-500">Progres Berkas</div>
          <div className="text-sm font-bold text-[#1C1917]">
            {completedCount} / {activeDocs.length} Selesai ({progressPercent}%)
          </div>
        </div>
      </div>

      {/* Ringkasan Acara & Profil Daerah */}
      <div className="grid grid-cols-2 gap-2 text-[11px] border border-[#1C1917] rounded-lg p-3 bg-stone-50/70">
        <div>
          <span className="font-bold text-stone-600">Tanggal &amp; Kota: </span>
          <span className="font-semibold text-[#1C1917]">
            {formattedWeddingDate} • {wedding.location_city}
          </span>
        </div>
        <div>
          <span className="font-bold text-stone-600">Jalur &amp; Wilayah: </span>
          <span className="font-semibold text-[#1C1917]">
            {activeMarriageLabel} · {activeRegionLabel} · {activeDomicileLabel}
          </span>
        </div>
        <div>
          <span className="font-bold text-stone-600">Target Batas Daftar: </span>
          <span className="font-semibold text-[#1C1917]">
            {kuaDeadline} (H-10 hari kerja sebelum acara)
          </span>
        </div>
        <div>
          <span className="font-bold text-stone-600">
            {adminRegionProfile.marriage_type === 'kua' ? 'Biaya Resmi PNBP: ' : 'Kondisi Tambahan: '}
          </span>
          <span className="font-semibold text-[#1C1917]">
            {adminRegionProfile.marriage_type === 'kua'
              ? 'Rp0 di KUA jam kerja · Rp600.000 di luar KUA (kode billing)'
              : extraLabels.length > 0
                ? extraLabels.join(', ')
                : 'Standar'}
          </span>
        </div>
        {adminRegionProfile.marriage_type === 'kua' && extraLabels.length > 0 && (
          <div className="col-span-2 pt-1 border-t border-stone-200">
            <span className="font-bold text-stone-600">Kondisi Tambahan: </span>
            <span className="font-semibold text-[#1C1917]">{extraLabels.join(', ')}</span>
          </div>
        )}
      </div>

      {/* Tabel Checklist per Tahap */}
      <div className="space-y-4">
        {stages.map((stageKey) => {
          const stageDocs = activeDocs.filter((d) => d.stage === stageKey);
          if (stageDocs.length === 0) return null;
          const stageDone = stageDocs.filter((d) => d.status === 'completed').length;

          return (
            <section key={stageKey} className="space-y-1.5">
              <div className="flex items-center justify-between bg-stone-100 border border-[#1C1917] px-3 py-1.5 rounded-md break-after-avoid">
                <div>
                  <h2 className="text-xs font-bold text-[#1C1917]">
                    {stageMeta[stageKey].title}
                  </h2>
                  <p className="text-[10px] text-stone-600">{stageMeta[stageKey].desc}</p>
                </div>
                <span className="text-[11px] font-bold text-[#1C1917] shrink-0 ml-3">
                  {stageDone}/{stageDocs.length} Selesai
                </span>
              </div>

              <table className="w-full border-collapse text-[11px]">
                <thead>
                  <tr className="border-b border-[#1C1917] text-left text-[10px] uppercase text-stone-600">
                    <th className="py-1.5 px-2 w-8 text-center">Cek</th>
                    <th className="py-1.5 px-2">Nama Berkas &amp; Catatan</th>
                    <th className="py-1.5 px-2 w-16">Pihak</th>
                    <th className="py-1.5 px-2 w-28">Batas Waktu</th>
                    <th className="py-1.5 px-2 w-32">Status &amp; Arsip</th>
                  </tr>
                </thead>
                <tbody>
                  {stageDocs.map((doc) => {
                    const isDone = doc.status === 'completed';
                    const deadlineInfo = getAdminDeadlineInfo(doc.due_date, doc.status);
                    const fileDisplay = doc.file_url
                      ? parseAdminFileDisplay(doc.file_url)
                      : null;

                    return (
                      <tr
                        key={doc.id}
                        className="border-b border-stone-300 align-top break-inside-avoid"
                      >
                        <td className="py-2 px-2 text-center">
                          <span className="inline-flex items-center justify-center w-4 h-4 border border-[#1C1917] rounded-xs text-[10px] font-bold leading-none">
                            {isDone ? '✓' : ''}
                          </span>
                        </td>
                        <td className="py-2 px-2">
                          <div className="font-bold text-[#1C1917]">
                            {doc.document_name}
                            {doc.is_required === false && (
                              <span className="ml-1.5 font-normal text-[10px] text-stone-500">
                                (Opsional)
                              </span>
                            )}
                          </div>
                          {doc.notes && (
                            <div className="text-[10px] text-stone-600 mt-0.5 leading-snug">
                              {doc.notes}
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-2 font-semibold text-stone-700">
                          {PRINT_SIDE_LABEL[doc.applicant_side ?? 'both']}
                        </td>
                        <td className="py-2 px-2 text-stone-700">
                          {deadlineInfo ? (
                            <div>
                              <div className="font-semibold">{deadlineInfo.formattedDate}</div>
                              {deadlineInfo.urgencyLabel && (
                                <div className="text-[9px] font-bold text-rose-700">
                                  {deadlineInfo.urgencyLabel}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-stone-400">—</span>
                          )}
                        </td>
                        <td className="py-2 px-2">
                          <div className="font-bold text-[#1C1917]">
                            {PRINT_STATUS_LABEL[doc.status] ?? doc.status}
                          </div>
                          <div className="text-[9px] text-stone-600 mt-0.5 break-all">
                            {fileDisplay ? `Scan: ${fileDisplay.fileName}` : 'Scan: Belum ada'}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          );
        })}
      </div>

      {/* Catatan Bawah Cetak */}
      <div className="border-t border-[#1C1917] pt-2.5 text-[10px] text-stone-600 flex items-start justify-between gap-4 break-inside-avoid">
        <div>
          <strong className="text-[#1C1917]">Catatan Lapangan:</strong> Selalu siapkan KTP asli,
          KK asli, Akta Kelahiran (asli &amp; fotokopi), serta materai Rp10.000 saat mengurus
          berkas ke RT/RW, Kelurahan, Puskesmas, maupun{' '}
          {adminRegionProfile.marriage_type === 'disdukcapil' ? 'Disdukcapil' : 'KUA'}.
          {inactiveCount > 0 && (
            <span> ({inactiveCount} berkas berstatus Tidak Berlaku tidak dicetak.)</span>
          )}
        </div>
        <div className="shrink-0 text-right font-semibold text-stone-500">
          RestuKisah Checklist
        </div>
      </div>
    </div>
  );
}
