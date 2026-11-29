'use client';

import { useRef, useState } from 'react';
import Header from '@/components/dashboard/Header';
import { useDashboard } from '@/components/dashboard/DashboardContext';
import {
  AdminDocStage,
  AdminDocStatus,
  AdminDocument,
  AdminRegionProfile,
} from '@/types/database';
import {
  DOMICILE_MODE_OPTIONS,
  MARRIAGE_TYPE_OPTIONS,
  REGION_MODE_OPTIONS,
  buildAdminChecklistShareText,
  getAdminDeadlineInfo,
  getRelevantAdminPortals,
  getStageDisplayMeta,
  parseAdminFileDisplay,
  sortAdminDocuments,
} from '@/lib/admin-kua-presets';
import {
  formatWeddingDateIndo,
  getKuaRecommendedDeadline,
} from '@/lib/wedding-data-service';
import {
  confirmWeddingAction,
  showWeddingModal,
  showWeddingToast,
} from '@/lib/wedding-swal';
import {
  AdminDocFormModal,
  AdminDocFormValues,
  RegionProfileModal,
} from '@/components/dashboard/AdminDocModals';
import { AdminPrintChecklist } from '@/components/dashboard/AdminPrintChecklist';
import {
  FileText,
  Upload,
  Info,
  Calendar,
  Building,
  HeartPulse,
  Stamp,
  Plus,
  SlidersHorizontal,
  Pencil,
  Trash2,
  ExternalLink,
  X,
  Users,
  Eye,
  EyeOff,
  CheckCircle2,
  Paperclip,
  AlertTriangle,
  Search,
  Copy,
  Printer,
  Globe,
  type LucideIcon,
} from 'lucide-react';

const stageStyleMap: Record<
  AdminDocStage,
  { icon: LucideIcon; color: string; activeBg: string }
> = {
  rt_rw: { icon: Building, color: 'bg-amber-100 text-amber-900', activeBg: 'bg-amber-300' },
  kelurahan: { icon: Stamp, color: 'bg-blue-100 text-blue-900', activeBg: 'bg-blue-300' },
  kesehatan: {
    icon: HeartPulse,
    color: 'bg-emerald-100 text-emerald-900',
    activeBg: 'bg-emerald-300',
  },
  kua_disdukcapil: {
    icon: FileText,
    color: 'bg-rose-100 text-rose-900',
    activeBg: 'bg-rose-300',
  },
};

const statusBadges: Record<AdminDocStatus, { label: string; color: string }> = {
  not_started: { label: 'Belum', color: 'bg-stone-200 text-stone-800' },
  in_progress: { label: 'Proses', color: 'bg-amber-200 text-amber-900' },
  ready_to_submit: { label: 'Siap Kirim', color: 'bg-blue-200 text-blue-900' },
  completed: { label: 'Selesai', color: 'bg-emerald-200 text-emerald-900' },
  not_applicable: { label: 'Tidak Berlaku', color: 'bg-stone-100 text-stone-500' },
};

const sideLabels: Record<'both' | 'groom' | 'bride', { label: string; color: string }> = {
  both: { label: 'Bersama', color: 'bg-stone-100 text-stone-700' },
  groom: { label: 'Pria', color: 'bg-sky-100 text-sky-900' },
  bride: { label: 'Wanita', color: 'bg-pink-100 text-pink-900' },
};

export default function AdministrasiPage() {
  const {
    wedding,
    adminDocuments: documents,
    adminRegionProfile,
    updateDocumentStatus,
    addAdminDocument,
    updateAdminDocument,
    deleteAdminDocument,
    applyAdminRegionProfile,
    dismissFirstTimeAdminProfile,
    uploadAdminDocumentFile,
    removeAdminDocumentFile,
    openAdminDocumentFile,
  } = useDashboard();

  const [selectedStage, setSelectedStage] = useState<'all' | AdminDocStage>('all');
  const [selectedSide, setSelectedSide] = useState<'all' | 'both' | 'groom' | 'bride'>('all');
  const [showInactive, setShowInactive] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [profileModalOverride, setProfileModalOverride] = useState<boolean | null>(null);
  const [docModalState, setDocModalState] = useState<
    { mode: 'add' } | { mode: 'edit'; doc: AdminDocument } | null
  >(null);

  const hasExistingAdminProgress = documents.some(
    (d) => d.status !== 'not_started' || Boolean(d.file_url)
  );
  const isFirstTimeSetup =
    adminRegionProfile.is_configured !== true && !hasExistingAdminProgress;
  const isProfileModalOpen = profileModalOverride ?? isFirstTimeSetup;
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadingDocId, setUploadingDocId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingUploadDocId = useRef<string | null>(null);

  const stageMeta = getStageDisplayMeta(adminRegionProfile);
  const relevantPortals = getRelevantAdminPortals(adminRegionProfile);
  const kuaDeadline = getKuaRecommendedDeadline(wedding.wedding_date);
  const formattedWeddingDate = formatWeddingDateIndo(wedding.wedding_date, 'long');

  const activeDocs = documents.filter((d) => d.status !== 'not_applicable');
  const inactiveCount = documents.length - activeDocs.length;
  const completedCount = activeDocs.filter((d) => d.status === 'completed').length;
  const progressPercent =
    activeDocs.length > 0 ? Math.round((completedCount / activeDocs.length) * 100) : 0;

  const stageCounts: Record<AdminDocStage, { total: number; completed: number }> = {
    rt_rw: { total: 0, completed: 0 },
    kelurahan: { total: 0, completed: 0 },
    kesehatan: { total: 0, completed: 0 },
    kua_disdukcapil: { total: 0, completed: 0 },
  };
  for (const doc of activeDocs) {
    stageCounts[doc.stage].total += 1;
    if (doc.status === 'completed') {
      stageCounts[doc.stage].completed += 1;
    }
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredDocs = sortAdminDocuments(
    documents.filter((doc) => {
      if (!showInactive && doc.status === 'not_applicable') return false;
      if (selectedStage !== 'all' && doc.stage !== selectedStage) return false;
      const docSide = doc.applicant_side ?? 'both';
      if (selectedSide !== 'all' && docSide !== selectedSide) return false;
      if (normalizedQuery) {
        const hay = `${doc.document_name} ${doc.notes ?? ''}`.toLowerCase();
        if (!hay.includes(normalizedQuery)) return false;
      }
      return true;
    })
  );

  const handleCopyChecklist = async () => {
    const text = buildAdminChecklistShareText(
      wedding.title,
      formattedWeddingDate,
      adminRegionProfile,
      documents
    );
    try {
      await navigator.clipboard.writeText(text);
      void showWeddingToast({
        title: 'Daftar Berkas Disalin!',
        text: 'Ringkasan siap ditempel ke WhatsApp pasangan atau keluarga.',
      });
    } catch {
      void showWeddingModal({
        title: 'Gagal Menyalin Otomatis',
        text: 'Browser memblokir akses clipboard. Anda tetap bisa mencetak/simpan PDF lewat tombol Cetak.',
        icon: 'warning',
        variant: 'rose',
      });
    }
  };

  const activeRegionLabel =
    REGION_MODE_OPTIONS.find((o) => o.value === adminRegionProfile.region_mode)?.shortLabel ??
    'Umum';
  const activeMarriageLabel =
    MARRIAGE_TYPE_OPTIONS.find((o) => o.value === adminRegionProfile.marriage_type)?.shortLabel ??
    'KUA';
  const activeDomicileLabel =
    DOMICILE_MODE_OPTIONS.find((o) => o.value === adminRegionProfile.domicile_mode)?.shortLabel ??
    'Satu Wilayah';

  const handleApplyProfile = async (nextProfile: AdminRegionProfile) => {
    setIsSubmitting(true);
    const result = await applyAdminRegionProfile(nextProfile);
    setIsSubmitting(false);
    if (result.success) {
      setProfileModalOverride(false);
      void showWeddingModal({
        title: 'Profil Daerah Diterapkan!',
        text:
          `Daftar berkas telah disesuaikan: +${result.added} berkas ditambahkan` +
          (result.restored > 0 ? `, ${result.restored} diaktifkan kembali` : '') +
          (result.removed > 0 ? `, ${result.removed} berkas preset lama dibersihkan` : '') +
          '.',
        icon: 'success',
        confirmText: 'Siap, Lanjutkan',
        variant: 'emerald',
      });
    }
  };

  const handleCloseProfileModal = () => {
    if (isFirstTimeSetup) {
      void dismissFirstTimeAdminProfile();
    }
    setProfileModalOverride(false);
  };

  const handleDocFormSubmit = async (values: AdminDocFormValues) => {
    if (!docModalState) return;
    setIsSubmitting(true);
    const isAdd = docModalState.mode === 'add';
    const ok = isAdd
      ? await addAdminDocument({
          document_name: values.document_name,
          stage: values.stage,
          applicant_side: values.applicant_side,
          status: values.status,
          due_date: values.due_date || undefined,
          notes: values.notes || undefined,
          is_required: values.is_required,
        })
      : await updateAdminDocument(docModalState.doc.id, {
          document_name: values.document_name,
          stage: values.stage,
          applicant_side: values.applicant_side,
          status: values.status,
          due_date: values.due_date || null,
          notes: values.notes || null,
          is_required: values.is_required,
        });
    setIsSubmitting(false);
    if (ok) {
      setDocModalState(null);
      void showWeddingToast({
        title: isAdd ? 'Berkas Ditambahkan' : 'Berkas Diperbarui',
        text: values.document_name,
      });
    }
  };

  const triggerFilePicker = (docId: string) => {
    pendingUploadDocId.current = docId;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const docId = pendingUploadDocId.current;
    if (!file || !docId) return;

    setUploadingDocId(docId);
    const ok = await uploadAdminDocumentFile(docId, file);
    setUploadingDocId(null);
    pendingUploadDocId.current = null;
    if (ok) {
      void showWeddingToast({
        title: 'Scan Berkas Tersimpan',
        text: file.name,
      });
    }
  };

  const handleStatusChange = async (doc: AdminDocument, nextStatus: AdminDocStatus) => {
    const ok = await updateDocumentStatus(doc.id, nextStatus);
    if (!ok) return;

    const badgeLabel = statusBadges[nextStatus]?.label ?? nextStatus;
    if (nextStatus === 'not_applicable') {
      void showWeddingToast({
        title: 'Ditandai Tidak Berlaku',
        text: showInactive
          ? `${doc.document_name} ditandai Tidak Berlaku.`
          : `${doc.document_name} disembunyikan dari daftar aktif.`,
        icon: 'info',
        timer: 3400,
      });
      return;
    }

    const completedTitle =
      adminRegionProfile.marriage_type === 'disdukcapil'
        ? 'Berkas Selesai!'
        : 'Alhamdulillah, Berkas Selesai!';

    void showWeddingToast({
      title: nextStatus === 'completed' ? completedTitle : 'Status Diperbarui',
      text: `${doc.document_name} → ${badgeLabel}`,
      icon: 'success',
    });
  };

  const handleDeleteDoc = async (doc: AdminDocument) => {
    const confirmed = await confirmWeddingAction({
      title: 'Hapus Berkas Administrasi?',
      text: `Berkas "${doc.document_name}" akan dihapus dari daftar persiapan pernikahan Anda.`,
      confirmText: 'Ya, Hapus Berkas',
      cancelText: 'Batal',
      icon: 'warning',
      variant: 'danger',
    });
    if (!confirmed) return;
    const ok = await deleteAdminDocument(doc.id);
    if (ok) {
      void showWeddingToast({
        title: 'Berkas Dihapus',
        text: doc.document_name,
        icon: 'info',
      });
    }
  };

  const handleRemoveFile = async (doc: AdminDocument) => {
    const confirmed = await confirmWeddingAction({
      title: 'Hapus File Scan?',
      text: `Arsip scan untuk "${doc.document_name}" akan dihapus dari penyimpanan.`,
      confirmText: 'Ya, Hapus File',
      cancelText: 'Batal',
      icon: 'warning',
      variant: 'danger',
    });
    if (!confirmed) return;
    const ok = await removeAdminDocumentFile(doc.id);
    if (ok) {
      void showWeddingToast({
        title: 'File Scan Dihapus',
        text: doc.document_name,
        icon: 'info',
      });
    }
  };

  return (
    <div>
      <Header
        title={
          adminRegionProfile.marriage_type === 'disdukcapil'
            ? 'Administrasi & Catatan Sipil'
            : 'Administrasi & Berkas KUA'
        }
        subtitle="Alur birokrasi fleksibel lintas daerah di Indonesia: sesuaikan domisili, jalur wilayah, catatan, dan arsip scan."
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => void handleFileSelected(e)}
      />

      <AdminPrintChecklist
        wedding={wedding}
        documents={documents}
        adminRegionProfile={adminRegionProfile}
        formattedWeddingDate={formattedWeddingDate}
        kuaDeadline={kuaDeadline}
        activeMarriageLabel={activeMarriageLabel}
        activeRegionLabel={activeRegionLabel}
        activeDomicileLabel={activeDomicileLabel}
      />

      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-5 sm:space-y-6 print:hidden">
        <div className="bg-white border-2 border-[#1C1917] rounded-2xl p-5 sm:p-6 shadow-hard space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-100 border border-[#1C1917] text-[11px] sm:text-xs font-bold text-blue-800">
                  <Info className="w-3.5 h-3.5 shrink-0" />
                  {adminRegionProfile.marriage_type === 'kua' ? (
                    <span>
                      Batas aman SIMKAH: <strong>{kuaDeadline}</strong> (H-10 hari kerja)
                    </span>
                  ) : (
                    <span>Siapkan pengantar & pemberkatan sebelum daftar Disdukcapil</span>
                  )}
                </div>

                {adminRegionProfile.marriage_type === 'kua' && (
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-emerald-100 border border-[#1C1917] text-[11px] font-bold text-emerald-900">
                    Biaya resmi: Rp0 di KUA jam kerja · Rp600rb di luar KUA (kode billing)
                  </span>
                )}
              </div>

              <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#1C1917]">
                Progres Berkas: {completedCount} dari {activeDocs.length} Tuntas
                {inactiveCount > 0 && (
                  <span className="text-sm font-sans font-semibold text-stone-500 ml-2">
                    ({inactiveCount} tidak berlaku)
                  </span>
                )}
              </h2>

              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                <span className="px-2.5 py-0.5 rounded-lg bg-[#FAF8F5] border border-[#1C1917] text-stone-800">
                  Jalur: {activeMarriageLabel}
                </span>
                <span className="px-2.5 py-0.5 rounded-lg bg-[#FAF8F5] border border-[#1C1917] text-stone-800">
                  Wilayah: {activeRegionLabel}
                </span>
                <span className="px-2.5 py-0.5 rounded-lg bg-[#FAF8F5] border border-[#1C1917] text-stone-800">
                  Domisili: {activeDomicileLabel}
                </span>
                {adminRegionProfile.extra_conditions.length > 0 && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-amber-100 border border-[#1C1917] text-amber-900">
                    +{adminRegionProfile.extra_conditions.length} Kondisi Khusus
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
              <div className="w-full sm:w-56 lg:w-64">
                <div className="flex justify-between text-xs font-bold mb-1.5">
                  <span>Kelengkapan Berkas Aktif</span>
                  <span className="text-blue-700">{progressPercent}%</span>
                </div>
                <div className="w-full bg-stone-100 border border-[#1C1917] h-3.5 sm:h-4 rounded-full overflow-hidden p-0.5">
                  <div
                    className="bg-blue-400 h-full rounded-full transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => setProfileModalOverride(true)}
                  className="flex-1 sm:flex-initial px-3.5 py-2 rounded-xl border-2 border-[#1C1917] bg-amber-200 text-[#1C1917] text-xs font-bold shadow-hard-sm btn-pressable flex items-center justify-center gap-1.5 min-h-[42px]"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Atur Profil Daerah</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDocModalState({ mode: 'add' })}
                  className="flex-1 sm:flex-initial px-3.5 py-2 rounded-xl border-2 border-[#1C1917] bg-rose-400 text-[#1C1917] text-xs font-bold shadow-hard-sm btn-pressable flex items-center justify-center gap-1.5 min-h-[42px]"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah Berkas</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyChecklist()}
                  title="Salin daftar berkas untuk WhatsApp / Catatan"
                  className="px-3 py-2 rounded-xl border-2 border-[#1C1917] bg-white hover:bg-stone-50 text-[#1C1917] text-xs font-bold shadow-hard-sm btn-pressable flex items-center justify-center gap-1.5 min-h-[42px]"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Salin</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  title="Cetak atau simpan sebagai PDF"
                  className="px-3 py-2 rounded-xl border-2 border-[#1C1917] bg-white hover:bg-stone-50 text-[#1C1917] text-xs font-bold shadow-hard-sm btn-pressable flex items-center justify-center gap-1.5 min-h-[42px]"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak / PDF</span>
                </button>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-stone-200 flex flex-wrap items-center gap-2 print:hidden">
            <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider inline-flex items-center gap-1 mr-1">
              <Globe className="w-3.5 h-3.5" />
              Portal Resmi:
            </span>
            {relevantPortals.map((portal) => (
              <a
                key={portal.id}
                href={portal.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-blue-50 border border-[#1C1917] text-[11px] font-bold text-[#1C1917] transition-colors"
              >
                <span>{portal.label}</span>
                <span className="hidden sm:inline font-normal text-stone-500">
                  · {portal.subtitle}
                </span>
                <ExternalLink className="w-3 h-3 text-blue-700 shrink-0" />
              </a>
            ))}
          </div>
        </div>

        <div className="space-y-2.5 print:hidden">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedStage('all')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border-2 transition-all btn-pressable shrink-0 min-h-[40px] ${
                selectedStage === 'all'
                  ? 'bg-rose-400 border-[#1C1917] shadow-hard-sm text-[#1C1917]'
                  : 'bg-white border-stone-300 text-stone-700 hover:border-[#1C1917]'
              }`}
            >
              Semua Tahap ({activeDocs.length})
            </button>
            {(['rt_rw', 'kelurahan', 'kesehatan', 'kua_disdukcapil'] as AdminDocStage[]).map(
              (stageKey) => {
                const style = stageStyleMap[stageKey];
                const meta = stageMeta[stageKey];
                const countInfo = stageCounts[stageKey];
                const isStageDone =
                  countInfo.total > 0 && countInfo.completed === countInfo.total;
                const isActive = selectedStage === stageKey;
                return (
                  <button
                    key={stageKey}
                    type="button"
                    onClick={() => setSelectedStage(stageKey)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border-2 transition-all btn-pressable shrink-0 min-h-[40px] inline-flex items-center gap-1.5 ${
                      isActive
                        ? `${style.activeBg} border-[#1C1917] shadow-hard-sm text-[#1C1917]`
                        : 'bg-white border-stone-300 text-stone-700 hover:border-[#1C1917]'
                    }`}
                  >
                    <span>{meta.shortTitle}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                        isStageDone
                          ? 'bg-emerald-200 text-emerald-950'
                          : isActive
                            ? 'bg-white/80 text-[#1C1917]'
                            : 'bg-stone-100 text-stone-600'
                      }`}
                    >
                      {countInfo.completed}/{countInfo.total}
                    </span>
                    {isStageDone && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-800 shrink-0" />
                    )}
                  </button>
                );
              }
            )}
          </div>

          {selectedStage !== 'all' &&
            (() => {
              const selectedStyle = stageStyleMap[selectedStage];
              const SelectedIcon = selectedStyle.icon;
              return (
                <div className="bg-white border-2 border-[#1C1917] rounded-2xl p-3.5 sm:p-4 shadow-hard-sm flex items-start gap-3">
                  <div
                    className={`w-9 h-9 rounded-xl border border-[#1C1917] flex items-center justify-center shrink-0 ${selectedStyle.color}`}
                  >
                    <SelectedIcon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-[#1C1917]">
                      Panduan {stageMeta[selectedStage].title}
                    </div>
                    <p className="text-[11px] sm:text-xs text-stone-600 mt-0.5">
                      {stageMeta[selectedStage].desc}
                    </p>
                  </div>
                </div>
              );
            })()}

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider mr-1 inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5" />
                Pihak:
              </span>
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'both', label: 'Bersama' },
                  { id: 'groom', label: 'Pihak Pria' },
                  { id: 'bride', label: 'Pihak Wanita' },
                ] as const
              ).map((sideOpt) => (
                <button
                  key={sideOpt.id}
                  type="button"
                  onClick={() => setSelectedSide(sideOpt.id)}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold border transition-all ${
                    selectedSide === sideOpt.id
                      ? 'bg-[#1C1917] text-white border-[#1C1917]'
                      : 'bg-white text-stone-700 border-stone-300 hover:border-[#1C1917]'
                  }`}
                >
                  {sideOpt.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-60">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama berkas atau catatan..."
                  aria-label="Cari berkas administrasi"
                  className="w-full pl-8 pr-8 py-1.5 text-xs border-2 border-stone-300 focus:border-[#1C1917] rounded-xl bg-white focus:outline-none min-h-[36px]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Bersihkan pencarian"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-stone-500 hover:text-[#1C1917]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {inactiveCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowInactive((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl border-2 transition-all btn-pressable min-h-[36px] ${
                    showInactive
                      ? 'bg-stone-800 text-white border-[#1C1917] shadow-hard-sm'
                      : 'bg-white text-stone-700 border-stone-300 hover:border-[#1C1917]'
                  }`}
                >
                  {showInactive ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {showInactive
                      ? `Sembunyikan Tidak Berlaku (${inactiveCount})`
                      : `Lihat Tidak Berlaku (${inactiveCount})`}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>

        {filteredDocs.length === 0 ? (
          <div className="bg-white border-2 border-[#1C1917] rounded-2xl p-8 text-center space-y-3 shadow-hard">
            <p className="text-xs font-medium text-stone-600">
              Belum ada berkas administrasi yang sesuai filter ini.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {inactiveCount > 0 && !showInactive && (
                <button
                  type="button"
                  onClick={() => setShowInactive(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border-2 border-[#1C1917] bg-stone-100 text-xs font-bold shadow-hard-sm"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Tampilkan {inactiveCount} Berkas Tidak Berlaku</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setDocModalState({ mode: 'add' })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border-2 border-[#1C1917] bg-rose-300 text-xs font-bold shadow-hard-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Berkas Manual</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {filteredDocs.map((doc) => {
              const stageStyle = stageStyleMap[doc.stage];
              const stageInfo = stageMeta[doc.stage];
              const statusInfo = statusBadges[doc.status] ?? statusBadges.not_started;
              const sideInfo = sideLabels[doc.applicant_side ?? 'both'];
              const StageIcon = stageStyle.icon;
              const isInactive = doc.status === 'not_applicable';
              const isUploading = uploadingDocId === doc.id;
              const deadlineInfo = getAdminDeadlineInfo(doc.due_date, doc.status);
              const fileDisplay = doc.file_url ? parseAdminFileDisplay(doc.file_url) : null;

              return (
                <div
                  key={doc.id}
                  className={`bg-white border-2 border-[#1C1917] rounded-2xl p-4 sm:p-5 shadow-hard flex flex-col justify-between transition-all ${
                    isInactive ? 'opacity-65 bg-stone-50' : 'hover:shadow-hard-lg'
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#1C1917] text-[10px] sm:text-[11px] font-bold ${stageStyle.color}`}
                        >
                          <StageIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>{stageInfo.shortTitle}</span>
                        </span>
                        <span
                          className={`inline-flex items-center px-2 py-1 rounded-lg border border-[#1C1917] text-[10px] font-bold ${sideInfo.color}`}
                        >
                          {sideInfo.label}
                        </span>
                      </div>

                      <select
                        value={doc.status}
                        aria-label={`Ubah status ${doc.document_name}`}
                        onChange={(e) =>
                          void handleStatusChange(doc, e.target.value as AdminDocStatus)
                        }
                        className={`px-2.5 py-1 rounded-full border border-[#1C1917] text-[10px] sm:text-[11px] font-bold min-h-[32px] cursor-pointer focus:outline-none ${statusInfo.color}`}
                      >
                        <option value="not_started">Belum</option>
                        <option value="in_progress">Proses</option>
                        <option value="ready_to_submit">Siap Kirim</option>
                        <option value="completed">Selesai</option>
                        <option value="not_applicable">Tidak Berlaku</option>
                      </select>
                    </div>

                    <h3 className="font-bold text-sm sm:text-base text-[#1C1917] mb-2">
                      {doc.document_name}
                      {doc.is_required === false && (
                        <span className="ml-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100 border border-stone-300 text-stone-600 align-middle">
                          Opsional
                        </span>
                      )}
                    </h3>

                    {doc.notes && (
                      <p className="text-[11px] sm:text-xs text-stone-600 bg-[#FAF8F5] p-2.5 sm:p-3 rounded-xl border border-stone-200 mb-3">
                        💡 {doc.notes}
                      </p>
                    )}

                    {deadlineInfo && (
                      <div className="flex flex-wrap items-center gap-2 text-xs font-bold mb-3">
                        <span
                          className={`inline-flex items-center gap-1.5 ${
                            deadlineInfo.urgencyTone === 'overdue'
                              ? 'text-rose-700'
                              : deadlineInfo.urgencyTone === 'soon'
                                ? 'text-amber-800'
                                : 'text-stone-700'
                          }`}
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          <span>Batas Waktu: {deadlineInfo.formattedDate}</span>
                        </span>
                        {deadlineInfo.urgencyLabel && (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                              deadlineInfo.urgencyTone === 'overdue'
                                ? 'bg-rose-100 text-rose-800 border-rose-400'
                                : 'bg-amber-100 text-amber-900 border-amber-400'
                            }`}
                          >
                            <AlertTriangle className="w-3 h-3" />
                            <span>{deadlineInfo.urgencyLabel}</span>
                          </span>
                        )}
                      </div>
                    )}

                    {fileDisplay && (
                      <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-300 text-[11px] font-bold text-emerald-950 mb-3">
                        <Paperclip className="w-3.5 h-3.5 shrink-0 text-emerald-700" />
                        <span className="px-1.5 py-0.5 rounded bg-white border border-emerald-400 text-[9px] uppercase shrink-0">
                          {fileDisplay.extLabel}
                        </span>
                        <span className="truncate">{fileDisplay.fileName}</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2 print:hidden">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDocModalState({ mode: 'edit', doc })}
                        className="px-2.5 py-1.5 rounded-xl border border-[#1C1917] bg-white hover:bg-stone-100 text-[11px] font-bold flex items-center gap-1 min-h-[36px]"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDeleteDoc(doc)}
                        className="px-2.5 py-1.5 rounded-xl border border-stone-300 bg-white text-stone-600 hover:border-rose-500 hover:text-rose-700 text-[11px] font-bold flex items-center gap-1 min-h-[36px]"
                        title="Hapus berkas"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Hapus</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {doc.file_url ? (
                        <>
                          <button
                            type="button"
                            onClick={() => void openAdminDocumentFile(doc.file_url!)}
                            className="px-3 py-1.5 rounded-xl border border-[#1C1917] bg-emerald-200 text-emerald-950 text-xs font-bold flex items-center gap-1.5 min-h-[36px] btn-pressable"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Lihat Scan</span>
                          </button>
                          <button
                            type="button"
                            disabled={isUploading}
                            onClick={() => triggerFilePicker(doc.id)}
                            className="px-2.5 py-1.5 rounded-xl border border-[#1C1917] bg-white hover:bg-stone-100 text-[11px] font-bold min-h-[36px]"
                          >
                            {isUploading ? 'Mengunggah...' : 'Ganti'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleRemoveFile(doc)}
                            className="p-2 rounded-xl border border-stone-300 bg-white text-stone-600 hover:border-rose-500 hover:text-rose-700 min-h-[36px]"
                            title="Hapus file scan"
                            aria-label="Hapus file scan"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={isUploading}
                          onClick={() => triggerFilePicker(doc.id)}
                          className="px-3 py-1.5 rounded-xl border border-[#1C1917] bg-blue-100 hover:bg-blue-200 text-xs font-bold text-[#1C1917] flex items-center justify-center gap-1.5 min-h-[36px] btn-pressable disabled:opacity-60"
                        >
                          <Upload className="w-3 h-3" />
                          <span>{isUploading ? 'Mengunggah...' : 'Upload Scan'}</span>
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

      {isProfileModalOpen && (
        <RegionProfileModal
          initialProfile={adminRegionProfile}
          existingDocs={documents}
          weddingDate={wedding.wedding_date}
          isFirstTime={isFirstTimeSetup}
          isSubmitting={isSubmitting}
          onClose={handleCloseProfileModal}
          onApply={handleApplyProfile}
        />
      )}

      {docModalState && (
        <AdminDocFormModal
          mode={docModalState.mode}
          initialDoc={docModalState.mode === 'edit' ? docModalState.doc : undefined}
          regionProfile={adminRegionProfile}
          isSubmitting={isSubmitting}
          onClose={() => setDocModalState(null)}
          onSubmit={handleDocFormSubmit}
        />
      )}
    </div>
  );
}
