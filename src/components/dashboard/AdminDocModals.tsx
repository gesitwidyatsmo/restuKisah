'use client';

import { useState, useMemo } from 'react';
import type {
  AdminApplicantSide,
  AdminDocStage,
  AdminDocStatus,
  AdminDocument,
  AdminExtraCondition,
  AdminRegionProfile,
} from '@/types/database';
import {
  DOMICILE_MODE_OPTIONS,
  EXTRA_CONDITION_OPTIONS,
  MARRIAGE_TYPE_OPTIONS,
  REGION_MODE_OPTIONS,
  getStageDisplayMeta,
  planAdminDocumentSync,
} from '@/lib/admin-kua-presets';
import { Check, MapPin, Sparkles, X } from 'lucide-react';

interface RegionProfileModalProps {
  initialProfile: AdminRegionProfile;
  existingDocs: AdminDocument[];
  weddingDate?: string;
  isFirstTime?: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onApply: (profile: AdminRegionProfile) => Promise<void>;
}

export function RegionProfileModal({
  initialProfile,
  existingDocs,
  weddingDate,
  isFirstTime = false,
  isSubmitting,
  onClose,
  onApply,
}: RegionProfileModalProps) {
  const [draft, setDraft] = useState<AdminRegionProfile>(initialProfile);

  const syncPreview = useMemo(
    () => planAdminDocumentSync(existingDocs, draft, weddingDate),
    [existingDocs, draft, weddingDate]
  );

  const toggleCondition = (cond: AdminExtraCondition) => {
    setDraft((prev) => {
      const exists = prev.extra_conditions.includes(cond);
      return {
        ...prev,
        extra_conditions: exists
          ? prev.extra_conditions.filter((c) => c !== cond)
          : [...prev.extra_conditions, cond],
      };
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border-3 border-[#1C1917] rounded-3xl p-5 sm:p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-hard-xl space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 border border-[#1C1917] text-[11px] font-bold text-amber-900 mb-1.5">
              <MapPin className="w-3.5 h-3.5" />
              <span>
                {isFirstTime
                  ? 'Langkah Pertama — Sesuaikan Daerah Anda'
                  : 'Penyesuaian Daerah & Kondisi'}
              </span>
            </div>
            <h3 className="font-serif text-lg sm:text-xl font-bold text-[#1C1917]">
              {isFirstTime
                ? 'Atur Profil Daerah & Jalur Nikah Anda'
                : 'Sesuaikan Alur Birokrasi Pernikahan'}
            </h3>
            <p className="text-xs text-stone-600 mt-0.5">
              {isFirstTime
                ? 'Sebelum mulai mengurus berkas, pilih jalur lembaga, wilayah domisili, dan kondisi Anda agar daftar dokumen otomatis pas.'
                : 'Daftar berkas otomatis menyesuaikan domisili, jalur wilayah, dan kondisi pasangan tanpa menghapus progres yang sudah berjalan.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl border border-[#1C1917] bg-stone-100 hover:bg-stone-200"
            aria-label="Tutup modal profil daerah"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase mb-2">
              1. Lembaga Pencatatan Pernikahan
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {MARRIAGE_TYPE_OPTIONS.map((opt) => {
                const active = draft.marriage_type === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, marriage_type: opt.value }))}
                    className={`text-left p-3 rounded-2xl border-2 transition-all ${
                      active
                        ? 'bg-rose-100 border-[#1C1917] shadow-hard-sm'
                        : 'bg-white border-stone-300 hover:border-[#1C1917]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#1C1917]">{opt.label}</span>
                      {active && <Check className="w-4 h-4 text-rose-700 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-stone-600 mt-1">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase mb-2">
              2. Jalur Layanan Wilayah (RT/RW & Kelurahan)
            </label>
            <div className="grid grid-cols-1 gap-2">
              {REGION_MODE_OPTIONS.map((opt) => {
                const active = draft.region_mode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, region_mode: opt.value }))}
                    className={`text-left p-3 rounded-2xl border-2 transition-all ${
                      active
                        ? 'bg-blue-100 border-[#1C1917] shadow-hard-sm'
                        : 'bg-white border-stone-300 hover:border-[#1C1917]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#1C1917]">{opt.label}</span>
                      {active && <Check className="w-4 h-4 text-blue-800 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-stone-600 mt-1">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase mb-2">
              3. Domisili Kedua Mempelai
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {DOMICILE_MODE_OPTIONS.map((opt) => {
                const active = draft.domicile_mode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, domicile_mode: opt.value }))}
                    className={`text-left p-3 rounded-2xl border-2 transition-all ${
                      active
                        ? 'bg-amber-100 border-[#1C1917] shadow-hard-sm'
                        : 'bg-white border-stone-300 hover:border-[#1C1917]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#1C1917]">{opt.label}</span>
                      {active && <Check className="w-4 h-4 text-amber-900 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-stone-600 mt-1">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase mb-2">
              4. Kondisi Khusus Tambahan (Opsional)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {EXTRA_CONDITION_OPTIONS.map((opt) => {
                const checked = draft.extra_conditions.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleCondition(opt.value)}
                    className={`text-left p-3 rounded-2xl border-2 transition-all ${
                      checked
                        ? 'bg-emerald-100 border-[#1C1917] shadow-hard-sm'
                        : 'bg-white border-stone-300 hover:border-[#1C1917]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#1C1917]">{opt.label}</span>
                      <span
                        className={`w-4 h-4 rounded border border-[#1C1917] flex items-center justify-center text-[10px] font-bold ${
                          checked ? 'bg-emerald-500 text-white' : 'bg-white'
                        }`}
                      >
                        {checked ? '✓' : ''}
                      </span>
                    </div>
                    <p className="text-[11px] text-stone-600 mt-1">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="bg-[#FAF8F5] border-2 border-[#1C1917] rounded-2xl p-3.5 text-xs text-stone-700 flex items-start gap-2.5">
          <Sparkles className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-bold text-[#1C1917]">Pratinjau Penyesuaian Berkas:</p>
            <p>
              +{syncPreview.toInsert.length} berkas baru akan ditambahkan
              {syncPreview.toRestorePendingIds.length > 0
                ? `, ${syncPreview.toRestorePendingIds.length} berkas diaktifkan kembali`
                : ''}
              {syncPreview.toDeleteIds.length > 0
                ? `, ${syncPreview.toDeleteIds.length} berkas preset lama yang belum dimulai dibersihkan`
                : ''}
              .
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2.5 text-xs font-bold border-2 border-[#1C1917] rounded-xl bg-white hover:bg-stone-50 min-h-[44px]"
          >
            {isFirstTime ? 'Pakai Standar Umum Dulu' : 'Batal'}
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => void onApply(draft)}
            className="px-5 py-2.5 text-xs font-bold border-2 border-[#1C1917] rounded-xl bg-rose-400 text-[#1C1917] shadow-hard-sm btn-pressable min-h-[44px] disabled:opacity-60"
          >
            {isSubmitting ? 'Menyimpan...' : 'Terapkan Profil Daerah'}
          </button>
        </div>
      </div>
    </div>
  );
}

export interface AdminDocFormValues {
  document_name: string;
  stage: AdminDocStage;
  applicant_side: AdminApplicantSide;
  status: AdminDocStatus;
  due_date: string;
  notes: string;
  is_required: boolean;
}

interface AdminDocFormModalProps {
  mode: 'add' | 'edit';
  initialDoc?: AdminDocument;
  regionProfile: AdminRegionProfile;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (values: AdminDocFormValues) => Promise<void>;
}

export function AdminDocFormModal({
  mode,
  initialDoc,
  regionProfile,
  isSubmitting,
  onClose,
  onSubmit,
}: AdminDocFormModalProps) {
  const stageMeta = getStageDisplayMeta(regionProfile);
  const [values, setValues] = useState<AdminDocFormValues>({
    document_name: initialDoc?.document_name ?? '',
    stage: initialDoc?.stage ?? 'kelurahan',
    applicant_side: initialDoc?.applicant_side ?? 'both',
    status: initialDoc?.status ?? 'not_started',
    due_date: initialDoc?.due_date ? initialDoc.due_date.slice(0, 10) : '',
    notes: initialDoc?.notes ?? '',
    is_required: initialDoc?.is_required ?? true,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!values.document_name.trim()) return;
    await onSubmit(values);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border-3 border-[#1C1917] rounded-3xl p-5 sm:p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-hard-xl">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h3 className="font-serif text-lg sm:text-xl font-bold text-[#1C1917]">
              {mode === 'add' ? 'Tambah Berkas Administrasi' : 'Edit Berkas Administrasi'}
            </h3>
            <p className="text-xs text-stone-600 mt-0.5">
              Sesuaikan nama berkas, pihak mempelai, batas waktu, atau catatan lokal daerah Anda.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl border border-[#1C1917] bg-stone-100 hover:bg-stone-200"
            aria-label="Tutup modal form berkas"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
              Nama Berkas / Dokumen
            </label>
            <input
              type="text"
              required
              placeholder="Contoh: Surat Pengantar Keuchik / Izin Komandan"
              value={values.document_name}
              onChange={(e) => setValues((prev) => ({ ...prev, document_name: e.target.value }))}
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm border-2 border-[#1C1917] rounded-xl focus:outline-none min-h-[44px]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
                Tahap Birokrasi
              </label>
              <select
                value={values.stage}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, stage: e.target.value as AdminDocStage }))
                }
                className="w-full px-3 py-2.5 text-xs font-bold border-2 border-[#1C1917] rounded-xl bg-white min-h-[44px]"
              >
                <option value="rt_rw">{stageMeta.rt_rw.shortTitle}</option>
                <option value="kelurahan">{stageMeta.kelurahan.shortTitle}</option>
                <option value="kesehatan">{stageMeta.kesehatan.shortTitle}</option>
                <option value="kua_disdukcapil">{stageMeta.kua_disdukcapil.shortTitle}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
                Pihak Mempelai
              </label>
              <select
                value={values.applicant_side}
                onChange={(e) =>
                  setValues((prev) => ({
                    ...prev,
                    applicant_side: e.target.value as AdminApplicantSide,
                  }))
                }
                className="w-full px-3 py-2.5 text-xs font-bold border-2 border-[#1C1917] rounded-xl bg-white min-h-[44px]"
              >
                <option value="both">Bersama / Umum</option>
                <option value="groom">Mempelai Pria</option>
                <option value="bride">Mempelai Wanita</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
                Status Saat Ini
              </label>
              <select
                value={values.status}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, status: e.target.value as AdminDocStatus }))
                }
                className="w-full px-3 py-2.5 text-xs font-bold border-2 border-[#1C1917] rounded-xl bg-white min-h-[44px]"
              >
                <option value="not_started">Belum Dimulai</option>
                <option value="in_progress">Sedang Proses</option>
                <option value="ready_to_submit">Siap Kirim</option>
                <option value="completed">Selesai</option>
                <option value="not_applicable">Tidak Berlaku (N/A)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
                Batas Waktu (Opsional)
              </label>
              <input
                type="date"
                value={values.due_date}
                onChange={(e) => setValues((prev) => ({ ...prev, due_date: e.target.value }))}
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm border-2 border-[#1C1917] rounded-xl focus:outline-none min-h-[44px]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 uppercase mb-1">
              Catatan & Panduan Lokal
            </label>
            <textarea
              rows={3}
              placeholder="Contoh: Kontak Pak RT 04, jam layanan PTSP, kode billing PNBP, atau syarat fotokopi KTP saksi..."
              value={values.notes}
              onChange={(e) => setValues((prev) => ({ ...prev, notes: e.target.value }))}
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm border-2 border-[#1C1917] rounded-xl focus:outline-none"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-bold text-stone-700 cursor-pointer">
            <input
              type="checkbox"
              checked={values.is_required}
              onChange={(e) => setValues((prev) => ({ ...prev, is_required: e.target.checked }))}
              className="w-4 h-4 accent-rose-500"
            />
            <span>Berkas wajib (bukan opsional)</span>
          </label>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 text-xs font-bold border-2 border-[#1C1917] rounded-xl bg-white hover:bg-stone-50 min-h-[44px]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 text-xs font-bold border-2 border-[#1C1917] rounded-xl bg-rose-400 text-[#1C1917] shadow-hard-sm btn-pressable min-h-[44px] disabled:opacity-60"
            >
              {isSubmitting ? 'Menyimpan...' : mode === 'add' ? 'Tambah Berkas' : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
