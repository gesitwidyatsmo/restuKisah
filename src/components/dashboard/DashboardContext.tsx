'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import type {
  Wedding,
  AdminDocument,
  AdminDocStatus,
  AdminRegionProfile,
  ChecklistItem,
  ChecklistStatus,
  BudgetItem,
  PaymentMilestone,
  Guest,
  RundownItem,
  Wish,
  Profile,
  MemberRole,
  WeddingMemberInfo,
} from '@/types/database';
import type { WeddingMembershipItem } from '@/lib/auth/dal';
import {
  WeddingFullData,
  WeddingOverviewStats,
  AdminDocCreateInput,
  AdminDocUpdateInput,
  ChecklistUpdateInput,
  BudgetItemInput,
  PaymentMilestoneInput,
  RundownItemInput,
  calculateOverviewStats,
  fetchWeddingFullDataFromSupabase,
  toggleChecklistRemote,
  addChecklistRemote,
  addChecklistBatchRemote,
  updateChecklistRemote,
  deleteChecklistRemote,
  bulkUpdateChecklistRemote,
  bulkDeleteChecklistRemote,
  bulkSetChecklistDeadlinesRemote,
  inviteWeddingMemberRemote,
  updateWeddingMemberRoleRemote,
  removeWeddingMemberRemote,
  updateWeddingTargetBudgetRemote,
  addBudgetItemRemote,
  updateBudgetItemRemote,
  deleteBudgetItemRemote,
  addPaymentMilestoneRemote,
  updatePaymentMilestoneRemote,
  deletePaymentMilestoneRemote,
  uploadMilestoneReceiptRemote,
  getMilestoneReceiptSignedUrlRemote,
  removeMilestoneReceiptRemote,
  addRundownItemRemote,
  updateRundownItemRemote,
  deleteRundownItemRemote,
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
import { sortChecklistItems } from '@/lib/checklist-presets';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { switchActiveWeddingAction } from '@/app/actions/auth';

interface DashboardContextType {
  isMobileNavOpen: boolean;
  setIsMobileNavOpen: (open: boolean) => void;
  toggleMobileNav: () => void;
  closeMobileNav: () => void;

  isTeamModalOpen: boolean;
  openTeamModal: () => void;
  closeTeamModal: () => void;

  userProfile: Profile;
  userEmail: string;
  userWeddings: WeddingMembershipItem[];
  weddingMembers: WeddingMemberInfo[];
  activeRole: MemberRole;
  canEditPlanning: boolean;
  canAccessFinance: boolean;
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
  toggleChecklist: (itemId: string, explicitStatus?: ChecklistStatus) => Promise<boolean>;
  addChecklist: (
    item: Omit<ChecklistItem, 'id' | 'wedding_id'>,
    budgetInput?: BudgetItemInput | null
  ) => Promise<boolean>;
  addChecklistBatch: (
    items: Array<Omit<ChecklistItem, 'id' | 'wedding_id'>>
  ) => Promise<{ success: boolean; added: number }>;
  updateChecklist: (
    itemId: string,
    patch: ChecklistUpdateInput,
    budgetSync?:
      | { mode: 'none' }
      | { mode: 'upsert'; input: BudgetItemInput }
      | { mode: 'unlink_and_delete' }
  ) => Promise<boolean>;
  deleteChecklist: (itemId: string) => Promise<boolean>;
  bulkUpdateChecklists: (
    itemIds: string[],
    patch: Pick<ChecklistUpdateInput, 'status' | 'assigned_to'>
  ) => Promise<boolean>;
  bulkDeleteChecklists: (itemIds: string[]) => Promise<boolean>;
  bulkSetChecklistDeadlines: (
    updates: Array<{ id: string; deadline: string }>
  ) => Promise<boolean>;
  inviteWeddingMember: (
    email: string,
    role: MemberRole
  ) => Promise<{ success: boolean; error?: string }>;
  updateWeddingMemberRole: (userId: string, role: MemberRole) => Promise<boolean>;
  removeWeddingMember: (userId: string) => Promise<boolean>;
  updateTargetBudget: (targetBudget: number) => Promise<boolean>;
  addBudgetItem: (input: BudgetItemInput) => Promise<boolean>;
  updateBudgetItem: (itemId: string, patch: Partial<BudgetItemInput>) => Promise<boolean>;
  deleteBudgetItem: (itemId: string) => Promise<boolean>;
  addPaymentMilestone: (
    budgetItemId: string,
    input: PaymentMilestoneInput
  ) => Promise<boolean>;
  updatePaymentMilestone: (
    itemId: string,
    milestoneId: string,
    patch: Partial<PaymentMilestoneInput>
  ) => Promise<boolean>;
  deletePaymentMilestone: (itemId: string, milestoneId: string) => Promise<boolean>;
  uploadMilestoneReceipt: (
    itemId: string,
    milestoneId: string,
    file: File
  ) => Promise<boolean>;
  removeMilestoneReceipt: (itemId: string, milestoneId: string) => Promise<boolean>;
  openMilestoneReceipt: (receiptUrl: string) => Promise<void>;
  toggleMilestone: (itemId: string, milestoneId: string) => Promise<boolean>;
  addRundownItem: (input: RundownItemInput) => Promise<boolean>;
  updateRundownItem: (itemId: string, patch: Partial<RundownItemInput>) => Promise<boolean>;
  deleteRundownItem: (itemId: string) => Promise<boolean>;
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
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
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
  const openTeamModal = () => setIsTeamModalOpen(true);
  const closeTeamModal = () => setIsTeamModalOpen(false);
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
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'wedding_members',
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
          table: 'budget_items',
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
          table: 'payment_milestones',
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
          table: 'rundown_items',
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

  const canEditPlanning = activeRole !== 'receptionist';
  const canAccessFinance = activeRole !== 'receptionist';

  const toggleChecklist = useCallback(
    async (itemId: string, explicitStatus?: ChecklistStatus): Promise<boolean> => {
      if (!canEditPlanning) {
        setActionError('Peran Penerima Tamu hanya memiliki akses lihat pada checklist.');
        return false;
      }

      const target = data.checklists.find((c) => c.id === itemId);
      if (!target) return false;

      const previousStatus = target.status;
      const nextStatus: ChecklistStatus =
        explicitStatus ?? (target.status === 'done' ? 'todo' : 'done');

      if (nextStatus === previousStatus) return true;

      setData((prev) => ({
        ...prev,
        checklists: prev.checklists.map((t) =>
          t.id === itemId ? { ...t, status: nextStatus } : t
        ),
      }));

      const res = await toggleChecklistRemote(itemId, nextStatus);
      if (!res.success) {
        setData((prev) => ({
          ...prev,
          checklists: prev.checklists.map((t) =>
            t.id === itemId ? { ...t, status: previousStatus } : t
          ),
        }));
        setActionError(res.error || 'Gagal memperbarui status checklist.');
        return false;
      }
      return true;
    },
    [canEditPlanning, data.checklists]
  );

  const addChecklist = useCallback(
    async (
      item: Omit<ChecklistItem, 'id' | 'wedding_id'>,
      budgetInput?: BudgetItemInput | null
    ): Promise<boolean> => {
      if (!canEditPlanning) {
        setActionError('Peran Penerima Tamu tidak dapat menambah tugas checklist.');
        return false;
      }

      let createdBudget: BudgetItem | undefined;
      if (budgetInput && canAccessFinance) {
        const budgetRes = await addBudgetItemRemote(weddingId, budgetInput);
        if (!budgetRes.success || !budgetRes.item) {
          setActionError(budgetRes.error || 'Gagal mencatat anggaran untuk tugas ini.');
          return false;
        }
        createdBudget = budgetRes.item;
      }

      const res = await addChecklistRemote(weddingId, {
        ...item,
        budget_item_id: createdBudget?.id ?? item.budget_item_id,
      });
      if (!res.success || !res.item) {
        if (createdBudget) {
          await deleteBudgetItemRemote(createdBudget.id);
        }
        setActionError(res.error || 'Gagal menambahkan tugas checklist.');
        return false;
      }

      setData((prev) => ({
        ...prev,
        checklists: sortChecklistItems([...prev.checklists, res.item!]),
        budgetItems: createdBudget
          ? [...prev.budgetItems, createdBudget]
          : prev.budgetItems,
      }));
      return true;
    },
    [canAccessFinance, canEditPlanning, weddingId]
  );

  const addChecklistBatch = useCallback(
    async (
      items: Array<Omit<ChecklistItem, 'id' | 'wedding_id'>>
    ): Promise<{ success: boolean; added: number }> => {
      if (!canEditPlanning) {
        setActionError('Peran Penerima Tamu tidak dapat menambah paket checklist.');
        return { success: false, added: 0 };
      }
      if (items.length === 0) {
        return { success: true, added: 0 };
      }

      const res = await addChecklistBatchRemote(weddingId, items);
      if (!res.success) {
        setActionError(res.error || 'Gagal menambahkan paket checklist rekomendasi.');
        return { success: false, added: 0 };
      }
      setData((prev) => ({
        ...prev,
        checklists: sortChecklistItems([...prev.checklists, ...res.items]),
      }));
      return { success: true, added: res.items.length };
    },
    [canEditPlanning, weddingId]
  );

  const updateChecklist = useCallback(
    async (
      itemId: string,
      patch: ChecklistUpdateInput,
      budgetSync:
        | { mode: 'none' }
        | { mode: 'upsert'; input: BudgetItemInput }
        | { mode: 'unlink_and_delete' } = { mode: 'none' }
    ): Promise<boolean> => {
      if (!canEditPlanning) {
        setActionError('Peran Penerima Tamu tidak dapat mengubah tugas checklist.');
        return false;
      }

      const previousItem = data.checklists.find((c) => c.id === itemId);
      if (!previousItem) return false;

      const resolvedPatch: ChecklistUpdateInput = { ...patch };
      let createdBudget: BudgetItem | undefined;
      let updatedBudgetRow: Omit<BudgetItem, 'milestones'> | undefined;
      let deletedBudgetId: string | undefined;

      if (canAccessFinance && budgetSync.mode === 'upsert') {
        const existingLinked = previousItem.budget_item_id
          ? data.budgetItems.find((b) => b.id === previousItem.budget_item_id)
          : undefined;

        if (existingLinked) {
          const bRes = await updateBudgetItemRemote(existingLinked.id, budgetSync.input);
          if (!bRes.success || !bRes.item) {
            setActionError(bRes.error || 'Gagal memperbarui pos anggaran terkait.');
            return false;
          }
          updatedBudgetRow = bRes.item;
        } else {
          const bRes = await addBudgetItemRemote(weddingId, budgetSync.input);
          if (!bRes.success || !bRes.item) {
            setActionError(bRes.error || 'Gagal membuat pos anggaran untuk tugas ini.');
            return false;
          }
          createdBudget = bRes.item;
          resolvedPatch.budget_item_id = bRes.item.id;
        }
      } else if (
        canAccessFinance &&
        budgetSync.mode === 'unlink_and_delete' &&
        previousItem.budget_item_id
      ) {
        resolvedPatch.budget_item_id = null;
        deletedBudgetId = previousItem.budget_item_id;
      }

      const res = await updateChecklistRemote(itemId, resolvedPatch);
      if (!res.success || !res.item) {
        if (createdBudget) {
          await deleteBudgetItemRemote(createdBudget.id);
        }
        setActionError(res.error || 'Gagal menyimpan perubahan tugas.');
        return false;
      }

      if (deletedBudgetId) {
        const targetBudget = data.budgetItems.find((b) => b.id === deletedBudgetId);
        const receiptUrls = (targetBudget?.milestones ?? [])
          .map((m) => m.receipt_url)
          .filter((u): u is string => Boolean(u));
        await deleteBudgetItemRemote(deletedBudgetId, receiptUrls);
      }

      setData((prev) => {
        let nextBudgets = prev.budgetItems;
        if (createdBudget) {
          nextBudgets = [...nextBudgets, createdBudget];
        } else if (updatedBudgetRow) {
          nextBudgets = nextBudgets.map((b) =>
            b.id === updatedBudgetRow!.id
              ? { ...updatedBudgetRow!, milestones: b.milestones }
              : b
          );
        } else if (deletedBudgetId) {
          nextBudgets = nextBudgets.filter((b) => b.id !== deletedBudgetId);
        }

        return {
          ...prev,
          checklists: sortChecklistItems(
            prev.checklists.map((t) => (t.id === itemId ? res.item! : t))
          ),
          budgetItems: nextBudgets,
        };
      });
      return true;
    },
    [canAccessFinance, canEditPlanning, data.budgetItems, data.checklists, weddingId]
  );

  const deleteChecklist = useCallback(
    async (itemId: string): Promise<boolean> => {
      if (!canEditPlanning) {
        setActionError('Peran Penerima Tamu tidak dapat menghapus tugas checklist.');
        return false;
      }

      const previousItem = data.checklists.find((c) => c.id === itemId);
      if (!previousItem) return false;

      setData((prev) => ({
        ...prev,
        checklists: prev.checklists.filter((t) => t.id !== itemId),
      }));

      const res = await deleteChecklistRemote(itemId);
      if (!res.success) {
        setData((prev) => ({
          ...prev,
          checklists: sortChecklistItems(
            prev.checklists.some((t) => t.id === itemId)
              ? prev.checklists
              : [...prev.checklists, previousItem]
          ),
        }));
        setActionError(res.error || 'Gagal menghapus tugas checklist.');
        return false;
      }
      return true;
    },
    [canEditPlanning, data.checklists]
  );

  const bulkUpdateChecklists = useCallback(
    async (
      itemIds: string[],
      patch: Pick<ChecklistUpdateInput, 'status' | 'assigned_to'>
    ): Promise<boolean> => {
      if (!canEditPlanning) {
        setActionError('Peran Penerima Tamu tidak dapat mengubah checklist.');
        return false;
      }
      if (itemIds.length === 0) return true;

      const idSet = new Set(itemIds);
      const previousMap = new Map<string, ChecklistItem>();
      for (const t of data.checklists) {
        if (idSet.has(t.id)) previousMap.set(t.id, t);
      }

      setData((prev) => ({
        ...prev,
        checklists: sortChecklistItems(
          prev.checklists.map((t) =>
            idSet.has(t.id)
              ? {
                  ...t,
                  status: patch.status ?? t.status,
                  assigned_to:
                    patch.assigned_to === null
                      ? undefined
                      : patch.assigned_to ?? t.assigned_to,
                }
              : t
          )
        ),
      }));

      const res = await bulkUpdateChecklistRemote(itemIds, patch);
      if (!res.success) {
        setData((prev) => ({
          ...prev,
          checklists: sortChecklistItems(
            prev.checklists.map((t) => previousMap.get(t.id) ?? t)
          ),
        }));
        setActionError(res.error || 'Gagal memperbarui beberapa tugas sekaligus.');
        return false;
      }
      return true;
    },
    [canEditPlanning, data.checklists]
  );

  const bulkDeleteChecklists = useCallback(
    async (itemIds: string[]): Promise<boolean> => {
      if (!canEditPlanning) {
        setActionError('Peran Penerima Tamu tidak dapat menghapus checklist.');
        return false;
      }
      if (itemIds.length === 0) return true;

      const idSet = new Set(itemIds);
      const removedItems = data.checklists.filter((t) => idSet.has(t.id));

      setData((prev) => ({
        ...prev,
        checklists: prev.checklists.filter((t) => !idSet.has(t.id)),
      }));

      const res = await bulkDeleteChecklistRemote(itemIds);
      if (!res.success) {
        setData((prev) => ({
          ...prev,
          checklists: sortChecklistItems([...prev.checklists, ...removedItems]),
        }));
        setActionError(res.error || 'Gagal menghapus tugas terpilih.');
        return false;
      }
      return true;
    },
    [canEditPlanning, data.checklists]
  );

  const bulkSetChecklistDeadlines = useCallback(
    async (updates: Array<{ id: string; deadline: string }>): Promise<boolean> => {
      if (!canEditPlanning) {
        setActionError('Peran Penerima Tamu tidak dapat memperbarui batas tanggal.');
        return false;
      }
      if (updates.length === 0) return true;

      const deadlineMap = new Map(updates.map((u) => [u.id, u.deadline]));
      const previousMap = new Map<string, string | undefined>();
      for (const t of data.checklists) {
        if (deadlineMap.has(t.id)) previousMap.set(t.id, t.deadline);
      }

      setData((prev) => ({
        ...prev,
        checklists: sortChecklistItems(
          prev.checklists.map((t) =>
            deadlineMap.has(t.id) ? { ...t, deadline: deadlineMap.get(t.id) } : t
          )
        ),
      }));

      const res = await bulkSetChecklistDeadlinesRemote(updates);
      if (!res.success) {
        setData((prev) => ({
          ...prev,
          checklists: sortChecklistItems(
            prev.checklists.map((t) =>
              previousMap.has(t.id) ? { ...t, deadline: previousMap.get(t.id) } : t
            )
          ),
        }));
        setActionError(res.error || 'Gagal mengisi batas tanggal otomatis.');
        return false;
      }
      return true;
    },
    [canEditPlanning, data.checklists]
  );

  const inviteWeddingMember = useCallback(
    async (
      email: string,
      role: MemberRole
    ): Promise<{ success: boolean; error?: string }> => {
      const res = await inviteWeddingMemberRemote(weddingId, email, role);
      if (!res.success || !res.member) {
        return { success: false, error: res.error || 'Gagal mengundang anggota.' };
      }

      setData((prev) => {
        const existing = prev.members ?? [];
        const exists = existing.some((m) => m.user_id === res.member!.user_id);
        const nextMembers = exists
          ? existing.map((m) => (m.user_id === res.member!.user_id ? res.member! : m))
          : [...existing, res.member!];
        return { ...prev, members: nextMembers };
      });
      return { success: true };
    },
    [weddingId]
  );

  const updateWeddingMemberRole = useCallback(
    async (userId: string, role: MemberRole): Promise<boolean> => {
      if (activeRole !== 'owner') {
        setActionError('Hanya Owner yang dapat mengubah peran anggota tim.');
        return false;
      }
      const previousMembers = data.members;
      setData((prev) => ({
        ...prev,
        members: (prev.members ?? []).map((m) =>
          m.user_id === userId ? { ...m, role } : m
        ),
      }));

      const res = await updateWeddingMemberRoleRemote(weddingId, userId, role);
      if (!res.success) {
        setData((prev) => ({ ...prev, members: previousMembers }));
        setActionError(res.error || 'Gagal mengubah peran anggota.');
        return false;
      }
      return true;
    },
    [activeRole, data.members, weddingId]
  );

  const removeWeddingMember = useCallback(
    async (userId: string): Promise<boolean> => {
      if (activeRole !== 'owner') {
        setActionError('Hanya Owner yang dapat menghapus anggota tim.');
        return false;
      }
      const previousMembers = data.members;
      setData((prev) => ({
        ...prev,
        members: (prev.members ?? []).filter((m) => m.user_id !== userId),
      }));

      const res = await removeWeddingMemberRemote(weddingId, userId);
      if (!res.success) {
        setData((prev) => ({ ...prev, members: previousMembers }));
        setActionError(res.error || 'Gagal menghapus anggota tim.');
        return false;
      }
      return true;
    },
    [activeRole, data.members, weddingId]
  );

  const updateTargetBudget = useCallback(
    async (targetBudget: number): Promise<boolean> => {
      if (!canAccessFinance) {
        setActionError('Anda tidak memiliki izin mengubah anggaran.');
        return false;
      }
      const previousBudget = data.wedding.target_budget;
      setData((prev) => ({
        ...prev,
        wedding: { ...prev.wedding, target_budget: targetBudget },
      }));

      const res = await updateWeddingTargetBudgetRemote(weddingId, targetBudget);
      if (!res.success) {
        setData((prev) => ({
          ...prev,
          wedding: { ...prev.wedding, target_budget: previousBudget },
        }));
        setActionError(res.error || 'Gagal menyimpan plafon anggaran.');
        return false;
      }
      return true;
    },
    [canAccessFinance, data.wedding.target_budget, weddingId]
  );

  const addBudgetItem = useCallback(
    async (input: BudgetItemInput): Promise<boolean> => {
      if (!canAccessFinance) {
        setActionError('Anda tidak memiliki izin menambah pos anggaran.');
        return false;
      }
      const res = await addBudgetItemRemote(weddingId, input);
      if (!res.success || !res.item) {
        setActionError(res.error || 'Gagal menambah pos anggaran.');
        return false;
      }
      setData((prev) => ({
        ...prev,
        budgetItems: [...prev.budgetItems, res.item!],
      }));
      return true;
    },
    [canAccessFinance, weddingId]
  );

  const updateBudgetItem = useCallback(
    async (itemId: string, patch: Partial<BudgetItemInput>): Promise<boolean> => {
      if (!canAccessFinance) {
        setActionError('Anda tidak memiliki izin mengubah pos anggaran.');
        return false;
      }
      const previous = data.budgetItems;
      setData((prev) => ({
        ...prev,
        budgetItems: prev.budgetItems.map((b) =>
          b.id === itemId ? { ...b, ...patch } : b
        ),
      }));

      const res = await updateBudgetItemRemote(itemId, patch);
      if (!res.success || !res.item) {
        setData((prev) => ({ ...prev, budgetItems: previous }));
        setActionError(res.error || 'Gagal menyimpan perubahan pos anggaran.');
        return false;
      }
      setData((prev) => ({
        ...prev,
        budgetItems: prev.budgetItems.map((b) =>
          b.id === itemId ? { ...res.item!, milestones: b.milestones } : b
        ),
      }));
      return true;
    },
    [canAccessFinance, data.budgetItems]
  );

  const deleteBudgetItem = useCallback(
    async (itemId: string): Promise<boolean> => {
      if (!canAccessFinance) {
        setActionError('Anda tidak memiliki izin menghapus pos anggaran.');
        return false;
      }
      const target = data.budgetItems.find((b) => b.id === itemId);
      const receiptUrls = (target?.milestones ?? [])
        .map((m) => m.receipt_url)
        .filter((u): u is string => Boolean(u));
      const previous = data.budgetItems;
      const previousChecklists = data.checklists;

      setData((prev) => ({
        ...prev,
        budgetItems: prev.budgetItems.filter((b) => b.id !== itemId),
        checklists: prev.checklists.map((c) =>
          c.budget_item_id === itemId ? { ...c, budget_item_id: undefined } : c
        ),
      }));

      const res = await deleteBudgetItemRemote(itemId, receiptUrls);
      if (!res.success) {
        setData((prev) => ({
          ...prev,
          budgetItems: previous,
          checklists: previousChecklists,
        }));
        setActionError(res.error || 'Gagal menghapus pos anggaran.');
        return false;
      }
      return true;
    },
    [canAccessFinance, data.budgetItems, data.checklists]
  );

  const addPaymentMilestone = useCallback(
    async (budgetItemId: string, input: PaymentMilestoneInput): Promise<boolean> => {
      if (!canAccessFinance) {
        setActionError('Anda tidak memiliki izin menambah termin pembayaran.');
        return false;
      }
      const res = await addPaymentMilestoneRemote(budgetItemId, input);
      if (!res.success || !res.milestone) {
        setActionError(res.error || 'Gagal menambah termin pembayaran.');
        return false;
      }
      setData((prev) => ({
        ...prev,
        budgetItems: prev.budgetItems.map((b) =>
          b.id === budgetItemId
            ? { ...b, milestones: [...(b.milestones ?? []), res.milestone!] }
            : b
        ),
      }));
      return true;
    },
    [canAccessFinance]
  );

  const updatePaymentMilestone = useCallback(
    async (
      itemId: string,
      milestoneId: string,
      patch: Partial<PaymentMilestoneInput>
    ): Promise<boolean> => {
      if (!canAccessFinance) {
        setActionError('Anda tidak memiliki izin mengubah termin pembayaran.');
        return false;
      }
      const previous = data.budgetItems;
      setData((prev) => ({
        ...prev,
        budgetItems: prev.budgetItems.map((b) =>
          b.id === itemId && b.milestones
            ? {
                ...b,
                milestones: b.milestones.map((m) =>
                  m.id === milestoneId ? { ...m, ...patch } : m
                ),
              }
            : b
        ),
      }));

      const res = await updatePaymentMilestoneRemote(milestoneId, patch);
      if (!res.success || !res.milestone) {
        setData((prev) => ({ ...prev, budgetItems: previous }));
        setActionError(res.error || 'Gagal memperbarui termin pembayaran.');
        return false;
      }
      setData((prev) => ({
        ...prev,
        budgetItems: prev.budgetItems.map((b) =>
          b.id === itemId && b.milestones
            ? {
                ...b,
                milestones: b.milestones.map((m) =>
                  m.id === milestoneId ? res.milestone! : m
                ),
              }
            : b
        ),
      }));
      return true;
    },
    [canAccessFinance, data.budgetItems]
  );

  const deletePaymentMilestone = useCallback(
    async (itemId: string, milestoneId: string): Promise<boolean> => {
      if (!canAccessFinance) {
        setActionError('Anda tidak memiliki izin menghapus termin pembayaran.');
        return false;
      }
      const targetMs = data.budgetItems
        .find((b) => b.id === itemId)
        ?.milestones?.find((m) => m.id === milestoneId);
      const previous = data.budgetItems;

      setData((prev) => ({
        ...prev,
        budgetItems: prev.budgetItems.map((b) =>
          b.id === itemId && b.milestones
            ? { ...b, milestones: b.milestones.filter((m) => m.id !== milestoneId) }
            : b
        ),
      }));

      const res = await deletePaymentMilestoneRemote(milestoneId, targetMs?.receipt_url);
      if (!res.success) {
        setData((prev) => ({ ...prev, budgetItems: previous }));
        setActionError(res.error || 'Gagal menghapus termin pembayaran.');
        return false;
      }
      return true;
    },
    [canAccessFinance, data.budgetItems]
  );

  const uploadMilestoneReceipt = useCallback(
    async (itemId: string, milestoneId: string, file: File): Promise<boolean> => {
      if (!canAccessFinance) {
        setActionError('Anda tidak memiliki izin mengunggah bukti transfer.');
        return false;
      }
      const targetMs = data.budgetItems
        .find((b) => b.id === itemId)
        ?.milestones?.find((m) => m.id === milestoneId);
      const res = await uploadMilestoneReceiptRemote(
        weddingId,
        milestoneId,
        file,
        targetMs?.receipt_url
      );
      if (!res.success || !res.receiptUrl) {
        setActionError(res.error || 'Gagal mengunggah bukti pembayaran.');
        return false;
      }
      setData((prev) => ({
        ...prev,
        budgetItems: prev.budgetItems.map((b) =>
          b.id === itemId && b.milestones
            ? {
                ...b,
                milestones: b.milestones.map((m) =>
                  m.id === milestoneId ? { ...m, receipt_url: res.receiptUrl } : m
                ),
              }
            : b
        ),
      }));
      return true;
    },
    [canAccessFinance, data.budgetItems, weddingId]
  );

  const removeMilestoneReceipt = useCallback(
    async (itemId: string, milestoneId: string): Promise<boolean> => {
      if (!canAccessFinance) return false;
      const targetMs = data.budgetItems
        .find((b) => b.id === itemId)
        ?.milestones?.find((m) => m.id === milestoneId);
      const res = await removeMilestoneReceiptRemote(milestoneId, targetMs?.receipt_url);
      if (!res.success) {
        setActionError(res.error || 'Gagal menghapus bukti pembayaran.');
        return false;
      }
      setData((prev) => ({
        ...prev,
        budgetItems: prev.budgetItems.map((b) =>
          b.id === itemId && b.milestones
            ? {
                ...b,
                milestones: b.milestones.map((m) =>
                  m.id === milestoneId ? { ...m, receipt_url: undefined } : m
                ),
              }
            : b
        ),
      }));
      return true;
    },
    [canAccessFinance, data.budgetItems]
  );

  const openMilestoneReceipt = useCallback(async (receiptUrl: string) => {
    const res = await getMilestoneReceiptSignedUrlRemote(receiptUrl);
    if (!res.url) {
      setActionError(res.error || 'Gagal membuka bukti pembayaran.');
      return;
    }
    window.open(res.url, '_blank', 'noopener,noreferrer');
  }, []);

  const toggleMilestone = useCallback(
    async (itemId: string, milestoneId: string): Promise<boolean> => {
      if (!canAccessFinance) {
        setActionError('Anda tidak memiliki izin mengubah status termin pembayaran.');
        return false;
      }
      const targetItem = data.budgetItems.find((b) => b.id === itemId);
      const targetMs = targetItem?.milestones?.find((m) => m.id === milestoneId);
      if (!targetMs) return false;

      const prevPaid = targetMs.is_paid;
      const prevPaidDate = targetMs.paid_date;
      const nextPaid = !targetMs.is_paid;
      const paidDate = nextPaid ? new Date().toISOString().split('T')[0] : undefined;

      const updateMsState = (paid: boolean, pDate: string | undefined) => {
        setData((prev) => ({
          ...prev,
          budgetItems: prev.budgetItems.map((b) =>
            b.id === itemId && b.milestones
              ? {
                  ...b,
                  milestones: b.milestones.map((m) =>
                    m.id === milestoneId ? { ...m, is_paid: paid, paid_date: pDate } : m
                  ),
                }
              : b
          ),
        }));
      };

      updateMsState(nextPaid, paidDate);

      const res = await toggleMilestoneRemote(milestoneId, nextPaid, paidDate);
      if (!res.success) {
        updateMsState(prevPaid, prevPaidDate);
        setActionError(res.error || 'Gagal memperbarui status termin pembayaran.');
        return false;
      }
      return true;
    },
    [canAccessFinance, data.budgetItems]
  );

  const sortRundownList = (items: RundownItem[]) =>
    [...items].sort((a, b) => {
      const timeCmp = (a.time_start || '').localeCompare(b.time_start || '');
      if (timeCmp !== 0) return timeCmp;
      return (a.order_index ?? 0) - (b.order_index ?? 0);
    });

  const addRundownItem = useCallback(
    async (input: RundownItemInput): Promise<boolean> => {
      if (!canEditPlanning) {
        setActionError('Peran Penerima Tamu tidak dapat menambah jadwal rundown.');
        return false;
      }
      const res = await addRundownItemRemote(weddingId, input);
      if (!res.success || !res.item) {
        setActionError(res.error || 'Gagal menambah jadwal rundown.');
        return false;
      }
      setData((prev) => ({
        ...prev,
        rundown: sortRundownList([...prev.rundown, res.item!]),
      }));
      return true;
    },
    [canEditPlanning, weddingId]
  );

  const updateRundownItem = useCallback(
    async (itemId: string, patch: Partial<RundownItemInput>): Promise<boolean> => {
      if (!canEditPlanning) {
        setActionError('Peran Penerima Tamu tidak dapat mengubah jadwal rundown.');
        return false;
      }
      const previousItem = data.rundown.find((r) => r.id === itemId);
      if (!previousItem) return false;

      setData((prev) => ({
        ...prev,
        rundown: sortRundownList(
          prev.rundown.map((r) => (r.id === itemId ? { ...r, ...patch } : r))
        ),
      }));

      const res = await updateRundownItemRemote(itemId, patch);
      if (!res.success || !res.item) {
        setData((prev) => ({
          ...prev,
          rundown: sortRundownList(
            prev.rundown.map((r) => (r.id === itemId ? previousItem : r))
          ),
        }));
        setActionError(res.error || 'Gagal menyimpan perubahan jadwal rundown.');
        return false;
      }

      setData((prev) => ({
        ...prev,
        rundown: sortRundownList(
          prev.rundown.map((r) => (r.id === itemId ? res.item! : r))
        ),
      }));
      return true;
    },
    [canEditPlanning, data.rundown]
  );

  const deleteRundownItem = useCallback(
    async (itemId: string): Promise<boolean> => {
      if (!canEditPlanning) {
        setActionError('Peran Penerima Tamu tidak dapat menghapus jadwal rundown.');
        return false;
      }
      const previousItem = data.rundown.find((r) => r.id === itemId);
      if (!previousItem) return false;

      setData((prev) => ({
        ...prev,
        rundown: prev.rundown.filter((r) => r.id !== itemId),
      }));

      const res = await deleteRundownItemRemote(itemId);
      if (!res.success) {
        setData((prev) => ({
          ...prev,
          rundown: sortRundownList([...prev.rundown, previousItem]),
        }));
        setActionError(res.error || 'Gagal menghapus jadwal rundown.');
        return false;
      }
      return true;
    },
    [canEditPlanning, data.rundown]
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
  const weddingMembers: WeddingMemberInfo[] =
    data.members && data.members.length > 0
      ? data.members
      : [
          {
            user_id: userProfile.id,
            role: activeRole,
            full_name: userProfile.full_name,
            avatar_url: userProfile.avatar_url,
          },
        ];

  return (
    <DashboardContext.Provider
      value={{
        isMobileNavOpen,
        setIsMobileNavOpen,
        toggleMobileNav,
        closeMobileNav,

        isTeamModalOpen,
        openTeamModal,
        closeTeamModal,

        userProfile,
        userEmail,
        userWeddings,
        weddingMembers,
        activeRole,
        canEditPlanning,
        canAccessFinance,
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
        addChecklistBatch,
        updateChecklist,
        deleteChecklist,
        bulkUpdateChecklists,
        bulkDeleteChecklists,
        bulkSetChecklistDeadlines,
        inviteWeddingMember,
        updateWeddingMemberRole,
        removeWeddingMember,
        updateTargetBudget,
        addBudgetItem,
        updateBudgetItem,
        deleteBudgetItem,
        addPaymentMilestone,
        updatePaymentMilestone,
        deletePaymentMilestone,
        uploadMilestoneReceipt,
        removeMilestoneReceipt,
        openMilestoneReceipt,
        toggleMilestone,
        addRundownItem,
        updateRundownItem,
        deleteRundownItem,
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
