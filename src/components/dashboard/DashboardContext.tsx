'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import type {
  Wedding,
  AdminDocument,
  AdminDocStatus,
  AdminRegionProfile,
  ChecklistItem,
  BudgetItem,
  Guest,
  RundownItem,
  Wish,
  Profile,
  MemberRole,
} from '@/types/database';
import type { WeddingMembershipItem } from '@/lib/auth/dal';
import {
  WeddingFullData,
  WeddingOverviewStats,
  AdminDocCreateInput,
  AdminDocUpdateInput,
  calculateOverviewStats,
  fetchWeddingFullDataFromSupabase,
  toggleChecklistRemote,
  addChecklistRemote,
  updateDocStatusRemote,
  addAdminDocumentRemote,
  updateAdminDocumentRemote,
  deleteAdminDocumentRemote,
  saveAdminRegionProfileRemote,
  syncAdminPresetDocumentsRemote,
  uploadAdminDocumentFileRemote,
  getAdminDocumentSignedUrlRemote,
  removeAdminDocumentFileRemote,
  getLocalAdminRegionProfile,
  toggleMilestoneRemote,
  addGuestRemote,
  checkInGuestRemote,
} from '@/lib/wedding-data-service';
import {
  normalizeRegionProfile,
  planAdminDocumentSync,
  sortAdminDocuments,
} from '@/lib/admin-kua-presets';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { switchActiveWeddingAction } from '@/app/actions/auth';

interface DashboardContextType {
  isMobileNavOpen: boolean;
  setIsMobileNavOpen: (open: boolean) => void;
  toggleMobileNav: () => void;
  closeMobileNav: () => void;

  userProfile: Profile;
  userEmail: string;
  userWeddings: WeddingMembershipItem[];
  activeRole: MemberRole;
  switchWedding: (weddingId: string) => Promise<void>;

  wedding: Wedding;
  adminDocuments: AdminDocument[];
  adminRegionProfile: AdminRegionProfile;
  checklists: ChecklistItem[];
  budgetItems: BudgetItem[];
  guests: Guest[];
  rundown: RundownItem[];
  wishes: Wish[];
  stats: WeddingOverviewStats;

  actionError: string | null;
  clearActionError: () => void;

  updateDocumentStatus: (docId: string, explicitStatus?: AdminDocStatus) => Promise<boolean>;
  addAdminDocument: (input: AdminDocCreateInput) => Promise<boolean>;
  updateAdminDocument: (docId: string, patch: AdminDocUpdateInput) => Promise<boolean>;
  deleteAdminDocument: (docId: string) => Promise<boolean>;
  applyAdminRegionProfile: (profile: AdminRegionProfile) => Promise<{
    success: boolean;
    added: number;
    removed: number;
    restored: number;
  }>;
  dismissFirstTimeAdminProfile: () => Promise<void>;
  uploadAdminDocumentFile: (docId: string, file: File) => Promise<boolean>;
  removeAdminDocumentFile: (docId: string) => Promise<boolean>;
  openAdminDocumentFile: (fileUrl: string) => Promise<void>;
  toggleChecklist: (itemId: string) => Promise<void>;
  addChecklist: (item: Omit<ChecklistItem, 'id' | 'wedding_id'>) => Promise<void>;
  toggleMilestone: (itemId: string, milestoneId: string) => Promise<void>;
  addGuest: (
    guest: Omit<Guest, 'id' | 'wedding_id' | 'qr_token' | 'is_checked_in'>
  ) => Promise<void>;
  checkInGuest: (
    tokenOrId: string
  ) => Promise<{ success: boolean; message: string; already?: boolean }>;
  refreshData: () => Promise<void>;
}

const DashboardContext = createContext<DashboardContextType | undefined>(undefined);

interface DashboardProviderProps {
  children: React.ReactNode;
  initialData: WeddingFullData;
  userProfile: Profile;
  userEmail: string;
  userWeddings: WeddingMembershipItem[];
  activeRole: MemberRole;
}

export function DashboardProvider({
  children,
  initialData,
  userProfile,
  userEmail,
  userWeddings,
  activeRole,
}: DashboardProviderProps) {
  const router = useRouter();
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [data, setData] = useState<WeddingFullData>(initialData);
  const [actionError, setActionError] = useState<string | null>(null);
  const [localRegionOverride, setLocalRegionOverride] = useState<AdminRegionProfile | null>(null);

  const weddingId = data.wedding.id;

  const storedProfileJson = useSyncExternalStore(
    useCallback((onStoreChange: () => void) => {
      if (typeof window === 'undefined') return () => {};
      window.addEventListener('storage', onStoreChange);
      return () => window.removeEventListener('storage', onStoreChange);
    }, []),
    () => {
      const saved = getLocalAdminRegionProfile(weddingId);
      return saved ? JSON.stringify(saved) : null;
    },
    () => null
  );

  const parsedStoredProfile = storedProfileJson
    ? (JSON.parse(storedProfileJson) as AdminRegionProfile)
    : null;

  const adminRegionProfile = normalizeRegionProfile(
    localRegionOverride ?? data.wedding.admin_region_profile ?? parsedStoredProfile
  );

  const toggleMobileNav = () => setIsMobileNavOpen((prev) => !prev);
  const closeMobileNav = () => setIsMobileNavOpen(false);
  const clearActionError = () => setActionError(null);

  const reloadData = useCallback(async () => {
    const fresh = await fetchWeddingFullDataFromSupabase(weddingId);
    if (fresh) {
      if (fresh.wedding.admin_region_profile) {
        setLocalRegionOverride(null);
      }
      setData(fresh);
    }
  }, [weddingId]);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;

    const supabase = createClient();
    const channel = supabase
      .channel(`dashboard-sync-${weddingId}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'weddings', filter: `id=eq.${weddingId}` },
        () => {
          void reloadData();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'guests', filter: `wedding_id=eq.${weddingId}` },
        () => {
          void reloadData();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'wishes', filter: `wedding_id=eq.${weddingId}` },
        () => {
          void reloadData();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'checklist_items',
          filter: `wedding_id=eq.${weddingId}`,
        },
        () => {
          void reloadData();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'admin_documents',
          filter: `wedding_id=eq.${weddingId}`,
        },
        () => {
          void reloadData();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [weddingId, reloadData]);

  const switchWedding = useCallback(
    async (targetWeddingId: string) => {
      const res = await switchActiveWeddingAction(targetWeddingId);
      if (!res.success) {
        setActionError(res.error || 'Gagal mengganti proyek pernikahan aktif.');
        return;
      }
      router.refresh();
    },
    [router]
  );

  const updateDocumentStatus = useCallback(
    async (docId: string, explicitStatus?: AdminDocStatus): Promise<boolean> => {
      const nextStatusMap: Record<AdminDocStatus, AdminDocStatus> = {
        not_started: 'in_progress',
        in_progress: 'ready_to_submit',
        ready_to_submit: 'completed',
        completed: 'not_started',
        not_applicable: 'not_started',
      };

      const targetDoc = data.adminDocuments.find((d) => d.id === docId);
      if (!targetDoc) return false;
      const nextStatus = explicitStatus ?? nextStatusMap[targetDoc.status] ?? 'in_progress';
      const previousDocs = data.adminDocuments;

      setData((prev) => ({
        ...prev,
        adminDocuments: prev.adminDocuments.map((d) =>
          d.id === docId ? { ...d, status: nextStatus } : d
        ),
      }));

      const res = await updateDocStatusRemote(docId, nextStatus);
      if (!res.success) {
        setData((prev) => ({ ...prev, adminDocuments: previousDocs }));
        setActionError(res.error || 'Gagal memperbarui status berkas KUA.');
        return false;
      }
      return true;
    },
    [data.adminDocuments]
  );

  const addAdminDocument = useCallback(
    async (input: AdminDocCreateInput): Promise<boolean> => {
      const res = await addAdminDocumentRemote(weddingId, input);
      if (!res.success || !res.doc) {
        setActionError(res.error || 'Gagal menambahkan berkas administrasi.');
        return false;
      }
      setData((prev) => ({
        ...prev,
        adminDocuments: sortAdminDocuments([...prev.adminDocuments, res.doc!]),
      }));
      return true;
    },
    [weddingId]
  );

  const updateAdminDocument = useCallback(
    async (docId: string, patch: AdminDocUpdateInput): Promise<boolean> => {
      const previousDocs = data.adminDocuments;
      setData((prev) => ({
        ...prev,
        adminDocuments: sortAdminDocuments(
          prev.adminDocuments.map((d) =>
            d.id === docId
              ? {
                  ...d,
                  ...patch,
                  due_date: patch.due_date === null ? undefined : patch.due_date ?? d.due_date,
                  notes: patch.notes === null ? undefined : patch.notes ?? d.notes,
                  file_url: patch.file_url === null ? undefined : patch.file_url ?? d.file_url,
                }
              : d
          )
        ),
      }));

      const res = await updateAdminDocumentRemote(docId, patch);
      if (!res.success || !res.doc) {
        setData((prev) => ({ ...prev, adminDocuments: previousDocs }));
        setActionError(res.error || 'Gagal menyimpan perubahan berkas.');
        return false;
      }

      setData((prev) => ({
        ...prev,
        adminDocuments: sortAdminDocuments(
          prev.adminDocuments.map((d) => (d.id === docId ? res.doc! : d))
        ),
      }));
      return true;
    },
    [data.adminDocuments]
  );

  const deleteAdminDocument = useCallback(
    async (docId: string): Promise<boolean> => {
      const targetDoc = data.adminDocuments.find((d) => d.id === docId);
      const previousDocs = data.adminDocuments;
      setData((prev) => ({
        ...prev,
        adminDocuments: prev.adminDocuments.filter((d) => d.id !== docId),
      }));

      const res = await deleteAdminDocumentRemote(docId, targetDoc?.file_url);
      if (!res.success) {
        setData((prev) => ({ ...prev, adminDocuments: previousDocs }));
        setActionError(res.error || 'Gagal menghapus berkas.');
        return false;
      }
      return true;
    },
    [data.adminDocuments]
  );

  const applyAdminRegionProfile = useCallback(
    async (
      profile: AdminRegionProfile
    ): Promise<{ success: boolean; added: number; removed: number; restored: number }> => {
      const configuredProfile: AdminRegionProfile = { ...profile, is_configured: true };
      const saveRes = await saveAdminRegionProfileRemote(weddingId, configuredProfile);
      if (!saveRes.success) {
        setActionError(saveRes.error || 'Gagal menyimpan profil daerah.');
        return { success: false, added: 0, removed: 0, restored: 0 };
      }

      setLocalRegionOverride(configuredProfile);
      setData((prev) => ({
        ...prev,
        wedding: { ...prev.wedding, admin_region_profile: configuredProfile },
      }));

      const plan = planAdminDocumentSync(
        data.adminDocuments,
        configuredProfile,
        data.wedding.wedding_date
      );
      const syncRes = await syncAdminPresetDocumentsRemote(
        weddingId,
        plan.toInsert,
        plan.toDeleteIds,
        plan.toRestorePendingIds
      );

      if (!syncRes.success) {
        setActionError(syncRes.error || 'Gagal menyinkronkan berkas profil daerah.');
        return { success: false, added: 0, removed: 0, restored: 0 };
      }

      const deletedSet = new Set(syncRes.deletedIds);
      const restoredSet = new Set(syncRes.restoredIds);

      setData((prev) => ({
        ...prev,
        adminDocuments: sortAdminDocuments([
          ...prev.adminDocuments
            .filter((d) => !deletedSet.has(d.id))
            .map((d) => (restoredSet.has(d.id) ? { ...d, status: 'not_started' as const } : d)),
          ...syncRes.insertedDocs,
        ]),
      }));

      return {
        success: true,
        added: syncRes.insertedDocs.length,
        removed: syncRes.deletedIds.length,
        restored: syncRes.restoredIds.length,
      };
    },
    [weddingId, data.adminDocuments, data.wedding.wedding_date]
  );

  const dismissFirstTimeAdminProfile = useCallback(async () => {
    const configuredProfile: AdminRegionProfile = {
      ...adminRegionProfile,
      is_configured: true,
    };
    const previousWedding = data.wedding;
    setLocalRegionOverride(configuredProfile);
    setData((prev) => ({
      ...prev,
      wedding: { ...prev.wedding, admin_region_profile: configuredProfile },
    }));
    const saveRes = await saveAdminRegionProfileRemote(weddingId, configuredProfile);
    if (!saveRes.success) {
      setLocalRegionOverride(null);
      setData((prev) => ({ ...prev, wedding: previousWedding }));
      setActionError(saveRes.error || 'Gagal menyimpan konfigurasi awal profil daerah.');
    }
  }, [weddingId, adminRegionProfile, data.wedding]);

  const uploadAdminDocumentFile = useCallback(
    async (docId: string, file: File): Promise<boolean> => {
      const targetDoc = data.adminDocuments.find((d) => d.id === docId);
      const res = await uploadAdminDocumentFileRemote(
        weddingId,
        docId,
        file,
        targetDoc?.file_url
      );
      if (!res.success || !res.fileUrl) {
        setActionError(res.error || 'Gagal mengunggah scan berkas.');
        return false;
      }
      setData((prev) => ({
        ...prev,
        adminDocuments: prev.adminDocuments.map((d) =>
          d.id === docId ? { ...d, file_url: res.fileUrl } : d
        ),
      }));
      return true;
    },
    [weddingId, data.adminDocuments]
  );

  const removeAdminDocumentFile = useCallback(
    async (docId: string): Promise<boolean> => {
      const targetDoc = data.adminDocuments.find((d) => d.id === docId);
      const res = await removeAdminDocumentFileRemote(docId, targetDoc?.file_url);
      if (!res.success) {
        setActionError(res.error || 'Gagal menghapus file arsip.');
        return false;
      }
      setData((prev) => ({
        ...prev,
        adminDocuments: prev.adminDocuments.map((d) =>
          d.id === docId ? { ...d, file_url: undefined } : d
        ),
      }));
      return true;
    },
    [data.adminDocuments]
  );

  const openAdminDocumentFile = useCallback(async (fileUrl: string) => {
    const res = await getAdminDocumentSignedUrlRemote(fileUrl);
    if (!res.url) {
      setActionError(res.error || 'Gagal membuka file berkas.');
      return;
    }
    window.open(res.url, '_blank', 'noopener,noreferrer');
  }, []);

  const toggleChecklist = useCallback(
    async (itemId: string) => {
      const target = data.checklists.find((c) => c.id === itemId);
      if (!target) return;
      const nextStatus: ChecklistItem['status'] =
        target.status === 'done' ? 'todo' : 'done';
      const previous = data.checklists;

      setData((prev) => ({
        ...prev,
        checklists: prev.checklists.map((t) =>
          t.id === itemId ? { ...t, status: nextStatus } : t
        ),
      }));

      const res = await toggleChecklistRemote(itemId, nextStatus);
      if (!res.success) {
        setData((prev) => ({ ...prev, checklists: previous }));
        setActionError(res.error || 'Gagal memperbarui checklist.');
      }
    },
    [data.checklists]
  );

  const addChecklist = useCallback(
    async (item: Omit<ChecklistItem, 'id' | 'wedding_id'>) => {
      const res = await addChecklistRemote(weddingId, item);
      if (!res.success || !res.item) {
        setActionError(res.error || 'Gagal menambahkan tugas checklist.');
        return;
      }
      setData((prev) => ({
        ...prev,
        checklists: [res.item!, ...prev.checklists],
      }));
    },
    [weddingId]
  );

  const toggleMilestone = useCallback(
    async (itemId: string, milestoneId: string) => {
      const targetItem = data.budgetItems.find((b) => b.id === itemId);
      const targetMs = targetItem?.milestones?.find((m) => m.id === milestoneId);
      if (!targetMs) return;

      const nextPaid = !targetMs.is_paid;
      const paidDate = nextPaid ? new Date().toISOString().split('T')[0] : undefined;
      const previousBudget = data.budgetItems;

      setData((prev) => ({
        ...prev,
        budgetItems: prev.budgetItems.map((b) =>
          b.id === itemId && b.milestones
            ? {
                ...b,
                milestones: b.milestones.map((m) =>
                  m.id === milestoneId ? { ...m, is_paid: nextPaid, paid_date: paidDate } : m
                ),
              }
            : b
        ),
      }));

      const res = await toggleMilestoneRemote(milestoneId, nextPaid, paidDate);
      if (!res.success) {
        setData((prev) => ({ ...prev, budgetItems: previousBudget }));
        setActionError(res.error || 'Gagal memperbarui status termin pembayaran.');
      }
    },
    [data.budgetItems]
  );

  const addGuest = useCallback(
    async (guestInput: Omit<Guest, 'id' | 'wedding_id' | 'qr_token' | 'is_checked_in'>) => {
      const res = await addGuestRemote(weddingId, guestInput);
      if (!res.success || !res.guest) {
        setActionError(res.error || 'Gagal menambahkan tamu.');
        return;
      }
      setData((prev) => ({
        ...prev,
        guests: [res.guest!, ...prev.guests],
      }));
    },
    [weddingId]
  );

  const checkInGuest = useCallback(
    async (tokenOrId: string) => {
      const res = await checkInGuestRemote(weddingId, tokenOrId);
      if (res.success) {
        await reloadData();
      }
      return res;
    },
    [weddingId, reloadData]
  );

  const stats = calculateOverviewStats(data);

  return (
    <DashboardContext.Provider
      value={{
        isMobileNavOpen,
        setIsMobileNavOpen,
        toggleMobileNav,
        closeMobileNav,

        userProfile,
        userEmail,
        userWeddings,
        activeRole,
        switchWedding,

        wedding: data.wedding,
        adminDocuments: data.adminDocuments,
        adminRegionProfile,
        checklists: data.checklists,
        budgetItems: data.budgetItems,
        guests: data.guests,
        rundown: data.rundown,
        wishes: data.wishes,
        stats,

        actionError,
        clearActionError,

        updateDocumentStatus,
        addAdminDocument,
        updateAdminDocument,
        deleteAdminDocument,
        applyAdminRegionProfile,
        dismissFirstTimeAdminProfile,
        uploadAdminDocumentFile,
        removeAdminDocumentFile,
        openAdminDocumentFile,
        toggleChecklist,
        addChecklist,
        toggleMilestone,
        addGuest,
        checkInGuest,
        refreshData: reloadData,
      }}
    >
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard(): DashboardContextType {
  const context = useContext(DashboardContext);
  if (!context) {
    throw new Error('useDashboard harus dipanggil di dalam DashboardProvider.');
  }
  return context;
}
