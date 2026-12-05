'use client';

import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import {
  Wedding,
  AdminDocument,
  AdminDocStage,
  AdminDocStatus,
  AdminApplicantSide,
  AdminRegionProfile,
  ChecklistItem,
  BudgetItem,
  BudgetCategory,
  PaymentMilestone,
  Guest,
  RundownItem,
  Wish,
  Rsvp,
  MemberRole,
  WeddingMemberInfo,
} from '@/types/database';
import {
  sortAdminDocuments,
  type PresetDocumentSpec,
} from '@/lib/admin-kua-presets';
import {
  normalizeWeddingMembers,
  sortChecklistItems,
  type RawWeddingMemberRow,
} from '@/lib/checklist-presets';
import {
  mockWedding,
  mockAdminDocuments,
  mockChecklists,
  mockBudgetItems,
  mockGuests,
  mockRundown,
  mockWishes,
} from '@/lib/mock-data';

export interface WeddingFullData {
  wedding: Wedding;
  adminDocuments: AdminDocument[];
  checklists: ChecklistItem[];
  budgetItems: BudgetItem[];
  guests: Guest[];
  rundown: RundownItem[];
  wishes: Wish[];
  members?: WeddingMemberInfo[];
}

export interface WeddingOverviewStats {
  docsCompleted: number;
  docsTotal: number;
  docsPercent: number;
  tasksCompleted: number;
  tasksTotal: number;
  tasksPercent: number;
  totalBudgetActual: number;
  targetBudget: number;
  totalPaid: number;
  totalUnpaid: number;
  budgetRemaining: number;
  totalGuests: number;
  attendingGuests: number;
  declinedGuests: number;
  pendingGuests: number;
  checkedInGuests: number;
  totalCheckedInPax: number;
  totalAllocatedPax: number;
}

export function formatWeddingDateIndo(
  dateStr?: string,
  style: 'long' | 'short' = 'long'
): string {
  if (!dateStr) return 'Tanggal belum diatur';
  const parsed = new Date(`${dateStr.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;

  if (style === 'short') {
    return parsed.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }

  return parsed.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function getWeddingCountdownParts(dateStr?: string): {
  days: number;
  hours: number;
  minutes: number;
  isPast: boolean;
  isToday: boolean;
} {
  if (!dateStr) {
    return { days: 0, hours: 0, minutes: 0, isPast: false, isToday: false };
  }
  const target = new Date(`${dateStr.slice(0, 10)}T08:00:00+07:00`).getTime();
  if (Number.isNaN(target)) {
    return { days: 0, hours: 0, minutes: 0, isPast: false, isToday: false };
  }

  const now = Date.now();
  const diff = target - now;
  const todayStr = new Date().toISOString().slice(0, 10);
  if (dateStr.slice(0, 10) === todayStr) {
    return { days: 0, hours: 0, minutes: 0, isPast: false, isToday: true };
  }
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, isPast: true, isToday: false };
  }

  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    isPast: false,
    isToday: false,
  };
}

export function getKuaRecommendedDeadline(weddingDateStr?: string): string {
  if (!weddingDateStr) return 'H-10 hari kerja sebelum akad';
  const base = new Date(`${weddingDateStr.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(base.getTime())) return 'H-10 hari kerja sebelum akad';

  // Hitung mundur 10 hari kerja (Senin-Jumat)
  let remainingWorkdays = 10;
  const cursor = new Date(base);
  while (remainingWorkdays > 0) {
    cursor.setDate(cursor.getDate() - 1);
    const day = cursor.getDay();
    if (day !== 0 && day !== 6) {
      remainingWorkdays -= 1;
    }
  }

  return cursor.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function calculateOverviewStats(data: WeddingFullData): WeddingOverviewStats {
  const activeDocs = data.adminDocuments.filter((d) => d.status !== 'not_applicable');
  const docsCompleted = activeDocs.filter((d) => d.status === 'completed').length;
  const docsTotal = activeDocs.length;
  const docsPercent = docsTotal > 0 ? Math.round((docsCompleted / docsTotal) * 100) : 0;

  const tasksCompleted = data.checklists.filter((t) => t.status === 'done').length;
  const tasksTotal = data.checklists.length;
  const tasksPercent = tasksTotal > 0 ? Math.round((tasksCompleted / tasksTotal) * 100) : 0;

  const targetBudget = Number(data.wedding.target_budget || 0);
  const totalActual = data.budgetItems.reduce((acc, curr) => acc + Number(curr.actual_cost || 0), 0);

  const allMilestones = data.budgetItems.flatMap((b) => b.milestones || []);
  const totalPaid = allMilestones
    .filter((m) => m.is_paid)
    .reduce((acc, m) => acc + Number(m.amount || 0), 0);
  const totalUnpaid = totalActual - totalPaid;
  const budgetRemaining = targetBudget - totalActual;

  const totalGuests = data.guests.length;
  const attendingGuests = data.guests.filter((g) => g.rsvp?.status === 'attending').length;
  const declinedGuests = data.guests.filter((g) => g.rsvp?.status === 'declined').length;
  const pendingGuests = data.guests.filter((g) => !g.rsvp || g.rsvp.status === 'pending').length;

  const checkedInList = data.guests.filter((g) => g.is_checked_in);
  const checkedInGuests = checkedInList.length;
  const totalCheckedInPax = checkedInList.reduce(
    (acc, curr) => acc + (curr.rsvp?.confirmed_pax || curr.allocated_pax || 1),
    0
  );
  const totalAllocatedPax = data.guests.reduce(
    (acc, curr) => acc + (curr.allocated_pax || 1),
    0
  );

  return {
    docsCompleted,
    docsTotal,
    docsPercent,
    tasksCompleted,
    tasksTotal,
    tasksPercent,
    totalBudgetActual: totalActual,
    targetBudget,
    totalPaid,
    totalUnpaid,
    budgetRemaining,
    totalGuests,
    attendingGuests,
    declinedGuests,
    pendingGuests,
    checkedInGuests,
    totalCheckedInPax,
    totalAllocatedPax,
  };
}

// ==============================================================================
// SUPABASE REAL-DATA CLIENT OPERATIONS (UNTUK USER TERAUTENTIKASI DI DASHBOARD)
// ==============================================================================

export async function fetchWeddingFullDataFromSupabase(
  weddingId: string
): Promise<WeddingFullData | null> {
  if (!isSupabaseConfigured()) return null;

  const supabase = createClient();
  const { data: wedding, error: weddingError } = await supabase
    .from('weddings')
    .select('*')
    .eq('id', weddingId)
    .maybeSingle();

  if (weddingError || !wedding) {
    return null;
  }

  const [
    { data: docs },
    { data: checklists },
    { data: budgets },
    { data: guests },
    { data: rundowns },
    { data: wishes },
    { data: memberRows },
    { data: ownerProfile },
  ] = await Promise.all([
    supabase
      .from('admin_documents')
      .select('*')
      .eq('wedding_id', weddingId)
      .order('created_at', { ascending: true }),
    supabase
      .from('checklist_items')
      .select('*')
      .eq('wedding_id', weddingId)
      .order('created_at', { ascending: true }),
    supabase
      .from('budget_items')
      .select('*, milestones:payment_milestones(*)')
      .eq('wedding_id', weddingId)
      .order('created_at', { ascending: true }),
    supabase
      .from('guests')
      .select('*, rsvp:rsvps(*)')
      .eq('wedding_id', weddingId)
      .order('created_at', { ascending: false }),
    supabase
      .from('rundown_items')
      .select('*')
      .eq('wedding_id', weddingId)
      .order('order_index', { ascending: true }),
    supabase
      .from('wishes')
      .select('*')
      .eq('wedding_id', weddingId)
      .order('created_at', { ascending: false }),
    supabase
      .from('wedding_members')
      .select('user_id, role, profile:profiles(id, full_name, avatar_url)')
      .eq('wedding_id', weddingId),
    supabase
      .from('profiles')
      .select('id, full_name, avatar_url')
      .eq('id', (wedding as Wedding).owner_id)
      .maybeSingle(),
  ]);

  const normalizedBudgets: BudgetItem[] = ((budgets ?? []) as Array<
    BudgetItem & { milestones?: PaymentMilestone[] }
  >).map((item) => ({
    ...item,
    estimated_cost: Number(item.estimated_cost ?? 0),
    actual_cost: Number(item.actual_cost ?? 0),
    milestones: (item.milestones ?? []).map((m) => ({
      ...m,
      amount: Number(m.amount ?? 0),
    })),
  }));

  const normalizedGuests: Guest[] = ((guests ?? []) as Array<
    Omit<Guest, 'rsvp'> & { rsvp?: Rsvp | Rsvp[] | null }
  >).map((g) => {
    const rsvpObj = Array.isArray(g.rsvp) ? g.rsvp[0] : g.rsvp;
    return {
      ...g,
      rsvp: rsvpObj ?? undefined,
    };
  });

  return {
    wedding: {
      ...(wedding as Wedding),
      target_budget: Number((wedding as Wedding).target_budget ?? 0),
    },
    adminDocuments: sortAdminDocuments((docs ?? []) as AdminDocument[]),
    checklists: sortChecklistItems((checklists ?? []) as ChecklistItem[]),
    budgetItems: normalizedBudgets,
    guests: normalizedGuests,
    rundown: (rundowns ?? []) as RundownItem[],
    wishes: (wishes ?? []) as Wish[],
    members: normalizeWeddingMembers(
      (memberRows ?? []) as RawWeddingMemberRow[],
      ownerProfile as { id: string; full_name?: string | null; avatar_url?: string | null } | null
    ),
  };
}

const ADMIN_PROFILE_LOCAL_PREFIX = 'restukisah_admin_profile_';
const ADMIN_STORAGE_BUCKET = 'admin-documents';
const ADMIN_STORAGE_PREFIX = `storage:${ADMIN_STORAGE_BUCKET}/`;
const BUDGET_RECEIPT_BUCKET = 'budget-receipts';
const BUDGET_RECEIPT_PREFIX = `storage:${BUDGET_RECEIPT_BUCKET}/`;
const ALLOWED_ADMIN_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const ALLOWED_ADMIN_EXTENSIONS = /\.(pdf|jpe?g|png|webp)$/i;

function extractBucketPath(fileUrl: string | undefined | null, prefix: string): string | null {
  if (!fileUrl || !fileUrl.startsWith(prefix)) return null;
  const path = fileUrl.slice(prefix.length);
  return path || null;
}

async function uploadPrivateBucketFile(
  bucket: string,
  prefix: string,
  folderPath: string,
  file: File,
  migrationHint: string
): Promise<{ success: boolean; storedRef?: string; storagePath?: string; error?: string }> {
  const maxBytes = 5 * 1024 * 1024;
  if (file.size > maxBytes) {
    return { success: false, error: 'Ukuran file maksimal 5 MB.' };
  }

  const hasValidMime = file.type ? ALLOWED_ADMIN_MIME_TYPES.has(file.type) : false;
  const hasValidExt = ALLOWED_ADMIN_EXTENSIONS.test(file.name);
  if (!hasValidMime && !(file.type === '' && hasValidExt)) {
    return {
      success: false,
      error: 'Format file tidak didukung. Gunakan PDF, JPG, PNG, atau WEBP.',
    };
  }

  const supabase = createClient();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${folderPath}/${Date.now()}-${safeName}`;

  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(storagePath, file, { upsert: true, contentType: file.type || undefined });

  if (uploadError) {
    const hint = uploadError.message.toLowerCase().includes('bucket')
      ? ` ${migrationHint}`
      : '';
    return { success: false, error: `${uploadError.message}${hint}` };
  }

  return {
    success: true,
    storedRef: `${prefix}${storagePath}`,
    storagePath,
  };
}

async function getPrivateBucketSignedUrl(
  bucket: string,
  prefix: string,
  fileUrl: string
): Promise<{ url?: string; error?: string }> {
  if (!fileUrl.startsWith(prefix)) {
    return { url: fileUrl };
  }

  const path = fileUrl.slice(prefix.length);
  const supabase = createClient();
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 300);

  if (error || !data?.signedUrl) {
    return { error: error?.message || 'Gagal membuka file arsip.' };
  }
  return { url: data.signedUrl };
}

function isMissingColumnError(message?: string): boolean {
  if (!message) return false;
  const lower = message.toLowerCase();
  return (
    lower.includes('column') &&
    (lower.includes('does not exist') || lower.includes('schema cache'))
  );
}

function isMissingFunctionError(message?: string, code?: string): boolean {
  if (code === '42883' || code === 'PGRST202') return true;
  if (!message) return false;
  const lower = message.toLowerCase();
  return (
    lower.includes('could not find the function') ||
    (lower.includes('function') && lower.includes('does not exist'))
  );
}

function extractAdminStoragePath(fileUrl?: string | null): string | null {
  if (!fileUrl || !fileUrl.startsWith(ADMIN_STORAGE_PREFIX)) return null;
  const path = fileUrl.slice(ADMIN_STORAGE_PREFIX.length);
  return path || null;
}

export function getLocalAdminRegionProfile(weddingId: string): AdminRegionProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${ADMIN_PROFILE_LOCAL_PREFIX}${weddingId}`);
    return raw ? (JSON.parse(raw) as AdminRegionProfile) : null;
  } catch {
    return null;
  }
}

export function setLocalAdminRegionProfile(
  weddingId: string,
  profile: AdminRegionProfile
): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`${ADMIN_PROFILE_LOCAL_PREFIX}${weddingId}`, JSON.stringify(profile));
  } catch {
    // Abaikan jika storage penuh
  }
}

export interface AdminDocCreateInput {
  stage: AdminDocStage;
  document_name: string;
  status?: AdminDocStatus;
  applicant_side?: AdminApplicantSide;
  is_required?: boolean;
  template_key?: string;
  due_date?: string;
  notes?: string;
}

export interface AdminDocUpdateInput {
  stage?: AdminDocStage;
  document_name?: string;
  status?: AdminDocStatus;
  applicant_side?: AdminApplicantSide;
  is_required?: boolean;
  due_date?: string | null;
  notes?: string | null;
  file_url?: string | null;
}

function formatAdminDocError(message?: string, attemptedStatus?: AdminDocStatus): string {
  if (!message) return 'Terjadi kesalahan pada berkas administrasi.';
  const lower = message.toLowerCase();
  if (
    (attemptedStatus === 'not_applicable' || lower.includes('not_applicable')) &&
    (lower.includes('enum') || lower.includes('invalid input value'))
  ) {
    return 'Status "Tidak Berlaku" membutuhkan migrasi SQL terbaru (20261129_flexible_admin_kua.sql) di Supabase. Sebagai alternatif, Anda tetap dapat menghapus berkas yang tidak diperlukan.';
  }
  return message;
}

export async function updateDocStatusRemote(
  docId: string,
  nextStatus: AdminDocStatus
): Promise<{ success: boolean; error?: string }> {
  const supabase = createClient();
  const { error } = await supabase
    .from('admin_documents')
    .update({ status: nextStatus })
    .eq('id', docId);
  if (error) {
    return { success: false, error: formatAdminDocError(error.message, nextStatus) };
  }
  return { success: true };
}

export async function addAdminDocumentRemote(
  weddingId: string,
  input: AdminDocCreateInput
): Promise<{ success: boolean; doc?: AdminDocument; error?: string }> {
  const supabase = createClient();
  const basePayload = {
    wedding_id: weddingId,
    stage: input.stage,
    document_name: input.document_name.trim(),
    status: input.status ?? 'not_started',
    due_date: input.due_date || null,
    notes: input.notes?.trim() || null,
  };

  const extendedPayload = {
    ...basePayload,
    applicant_side: input.applicant_side ?? 'both',
    is_required: input.is_required ?? true,
    template_key: input.template_key ?? null,
  };

  let { data, error } = await supabase
    .from('admin_documents')
    .insert(extendedPayload)
    .select('*')
    .single();

  if (error && isMissingColumnError(error.message)) {
    const fallback = await supabase
      .from('admin_documents')
      .insert(basePayload)
      .select('*')
      .single();
    data = fallback.data;
    error = fallback.error;
  }

  if (error || !data) {
    return {
      success: false,
      error: error
        ? formatAdminDocError(error.message, input.status)
        : 'Gagal menambah berkas administrasi.',
    };
  }

  return {
    success: true,
    doc: {
      applicant_side: input.applicant_side ?? 'both',
      is_required: input.is_required ?? true,
      template_key: input.template_key,
      ...(data as AdminDocument),
    },
  };
}

export async function updateAdminDocumentRemote(
  docId: string,
  patch: AdminDocUpdateInput
): Promise<{ success: boolean; doc?: AdminDocument; error?: string }> {
  const supabase = createClient();
  const cleanPatch: Record<string, unknown> = {};
  if (patch.stage !== undefined) cleanPatch.stage = patch.stage;
  if (patch.document_name !== undefined) cleanPatch.document_name = patch.document_name.trim();
  if (patch.status !== undefined) cleanPatch.status = patch.status;
  if (patch.due_date !== undefined) cleanPatch.due_date = patch.due_date || null;
  if (patch.notes !== undefined) cleanPatch.notes = patch.notes?.trim() || null;
  if (patch.file_url !== undefined) cleanPatch.file_url = patch.file_url || null;
  if (patch.applicant_side !== undefined) cleanPatch.applicant_side = patch.applicant_side;
  if (patch.is_required !== undefined) cleanPatch.is_required = patch.is_required;

  let { data, error } = await supabase
    .from('admin_documents')
    .update(cleanPatch)
    .eq('id', docId)
    .select('*')
    .single();

  if (error && isMissingColumnError(error.message)) {
    const baseOnly = { ...cleanPatch };
    delete baseOnly.applicant_side;
    delete baseOnly.is_required;
    const fallback = await supabase
      .from('admin_documents')
      .update(baseOnly)
      .eq('id', docId)
      .select('*')
      .single();
    data = fallback.data;
    error = fallback.error;
  }

  if (error || !data) {
    return {
      success: false,
      error: error
        ? formatAdminDocError(error.message, patch.status)
        : 'Gagal memperbarui berkas.',
    };
  }
  return { success: true, doc: data as AdminDocument };
}

export async function deleteAdminDocumentRemote(
  docId: string,
  fileUrl?: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = createClient();
  const { error } = await supabase.from('admin_documents').delete().eq('id', docId);
  if (error) {
    return { success: false, error: error.message };
  }

  const storagePath = extractAdminStoragePath(fileUrl);
  if (storagePath) {
    await supabase.storage.from(ADMIN_STORAGE_BUCKET).remove([storagePath]);
  }
  return { success: true };
}

export async function saveAdminRegionProfileRemote(
  weddingId: string,
  profile: AdminRegionProfile
): Promise<{ success: boolean; persistedRemote: boolean; error?: string }> {
  const supabase = createClient();

  const { error: rpcError } = await supabase.rpc('set_wedding_admin_region_profile', {
    p_wedding_id: weddingId,
    p_profile: profile,
  });

  if (!rpcError) {
    setLocalAdminRegionProfile(weddingId, profile);
    return { success: true, persistedRemote: true };
  }

  // Fallback jika fungsi RPC migrasi 20261129 belum dijalankan di Supabase
  if (isMissingFunctionError(rpcError.message, rpcError.code)) {
    const { data: updatedRow, error: updateError } = await supabase
      .from('weddings')
      .update({ admin_region_profile: profile })
      .eq('id', weddingId)
      .select('id')
      .maybeSingle();

    if (updateError) {
      if (isMissingColumnError(updateError.message)) {
        setLocalAdminRegionProfile(weddingId, profile);
        return { success: true, persistedRemote: false };
      }
      return { success: false, persistedRemote: false, error: updateError.message };
    }

    if (!updatedRow) {
      return {
        success: false,
        persistedRemote: false,
        error:
          'Profil daerah tidak tersimpan di database (khusus anggota non-owner membutuhkan migrasi SQL terbaru 20261129_flexible_admin_kua.sql).',
      };
    }

    setLocalAdminRegionProfile(weddingId, profile);
    return { success: true, persistedRemote: true };
  }

  return { success: false, persistedRemote: false, error: rpcError.message };
}

export async function syncAdminPresetDocumentsRemote(
  weddingId: string,
  toInsert: PresetDocumentSpec[],
  toDeleteIds: string[],
  toRestorePendingIds: string[]
): Promise<{
  success: boolean;
  insertedDocs: AdminDocument[];
  deletedIds: string[];
  restoredIds: string[];
  error?: string;
}> {
  const supabase = createClient();
  let insertedDocs: AdminDocument[] = [];
  const deletedIds: string[] = [];
  const restoredIds: string[] = [];

  if (toInsert.length > 0) {
    const extendedRows = toInsert.map((item) => ({
      wedding_id: weddingId,
      stage: item.stage,
      document_name: item.document_name,
      status: 'not_started' as const,
      applicant_side: item.applicant_side,
      is_required: item.is_required,
      template_key: item.template_key,
      due_date: item.due_date || null,
      notes: item.notes || null,
    }));

    let { data, error } = await supabase
      .from('admin_documents')
      .insert(extendedRows)
      .select('*');

    if (error && isMissingColumnError(error.message)) {
      const baseRows = toInsert.map((item) => ({
        wedding_id: weddingId,
        stage: item.stage,
        document_name: item.document_name,
        status: 'not_started' as const,
        due_date: item.due_date || null,
        notes: item.notes || null,
      }));
      const fallback = await supabase.from('admin_documents').insert(baseRows).select('*');
      data = fallback.data;
      error = fallback.error;
    }

    if (error) {
      return {
        success: false,
        insertedDocs: [],
        deletedIds: [],
        restoredIds: [],
        error: error.message,
      };
    }

    insertedDocs = ((data ?? []) as AdminDocument[]).map((doc, idx) => ({
      applicant_side: toInsert[idx]?.applicant_side ?? 'both',
      is_required: toInsert[idx]?.is_required ?? true,
      template_key: toInsert[idx]?.template_key,
      ...doc,
    }));
  }

  if (toDeleteIds.length > 0) {
    const { error } = await supabase
      .from('admin_documents')
      .delete()
      .in('id', toDeleteIds);
    if (!error) {
      deletedIds.push(...toDeleteIds);
    }
  }

  if (toRestorePendingIds.length > 0) {
    const { error } = await supabase
      .from('admin_documents')
      .update({ status: 'not_started' })
      .in('id', toRestorePendingIds);
    if (!error) {
      restoredIds.push(...toRestorePendingIds);
    }
  }

  return {
    success: true,
    insertedDocs,
    deletedIds,
    restoredIds,
  };
}

export async function uploadAdminDocumentFileRemote(
  weddingId: string,
  docId: string,
  file: File,
  previousFileUrl?: string
): Promise<{ success: boolean; fileUrl?: string; error?: string }> {
  const uploadRes = await uploadPrivateBucketFile(
    ADMIN_STORAGE_BUCKET,
    ADMIN_STORAGE_PREFIX,
    `${weddingId}/${docId}`,
    file,
    'Pastikan migrasi SQL 20261129_flexible_admin_kua.sql (bucket admin-documents) sudah dijalankan di Supabase.'
  );
  if (!uploadRes.success || !uploadRes.storedRef || !uploadRes.storagePath) {
    return { success: false, error: uploadRes.error };
  }

  const supabase = createClient();
  const { error: dbError } = await supabase
    .from('admin_documents')
    .update({ file_url: uploadRes.storedRef })
    .eq('id', docId);

  if (dbError) {
    await supabase.storage.from(ADMIN_STORAGE_BUCKET).remove([uploadRes.storagePath]);
    return { success: false, error: dbError.message };
  }

  const oldPath = extractAdminStoragePath(previousFileUrl);
  if (oldPath && oldPath !== uploadRes.storagePath) {
    await supabase.storage.from(ADMIN_STORAGE_BUCKET).remove([oldPath]);
  }

  return { success: true, fileUrl: uploadRes.storedRef };
}

export async function getAdminDocumentSignedUrlRemote(
  fileUrl: string
): Promise<{ url?: string; error?: string }> {
  return getPrivateBucketSignedUrl(ADMIN_STORAGE_BUCKET, ADMIN_STORAGE_PREFIX, fileUrl);
}

export async function removeAdminDocumentFileRemote(
  docId: string,
  fileUrl?: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = createClient();
  if (fileUrl && fileUrl.startsWith(ADMIN_STORAGE_PREFIX)) {
    const path = fileUrl.slice(ADMIN_STORAGE_PREFIX.length);
    await supabase.storage.from(ADMIN_STORAGE_BUCKET).remove([path]);
  }

  const { error } = await supabase
    .from('admin_documents')
    .update({ file_url: null })
    .eq('id', docId);

  return error ? { success: false, error: error.message } : { success: true };
}

export interface ChecklistUpdateInput {
  title?: string;
  category?: string;
  timeframe?: string;
  status?: ChecklistItem['status'];
  deadline?: string | null;
  assigned_to?: string | null;
  budget_item_id?: string | null;
  notes?: string | null;
}

export async function toggleChecklistRemote(
  itemId: string,
  nextStatus: ChecklistItem['status']
): Promise<{ success: boolean; error?: string }> {
  const supabase = createClient();
  const { error } = await supabase
    .from('checklist_items')
    .update({ status: nextStatus })
    .eq('id', itemId);
  return error ? { success: false, error: error.message } : { success: true };
}

export async function addChecklistRemote(
  weddingId: string,
  item: Omit<ChecklistItem, 'id' | 'wedding_id'>
): Promise<{ success: boolean; item?: ChecklistItem; error?: string }> {
  const supabase = createClient();
  const basePayload = {
    wedding_id: weddingId,
    title: item.title.trim(),
    category: item.category.trim(),
    timeframe: item.timeframe.trim(),
    status: item.status,
    deadline: item.deadline || null,
    assigned_to: item.assigned_to || null,
    notes: item.notes?.trim() || null,
  };

  let { data, error } = await supabase
    .from('checklist_items')
    .insert({
      ...basePayload,
      budget_item_id: item.budget_item_id || null,
    })
    .select('*')
    .single();

  if (error && isMissingColumnError(error.message)) {
    if (item.budget_item_id) {
      return {
        success: false,
        error:
          'Sinkronisasi anggaran ke checklist membutuhkan migrasi SQL terbaru (20261130_full_dashboard_enhancements.sql) di Supabase.',
      };
    }
    const fallback = await supabase
      .from('checklist_items')
      .insert(basePayload)
      .select('*')
      .single();
    data = fallback.data;
    error = fallback.error;
  }

  if (error || !data) {
    return { success: false, error: error?.message || 'Gagal menambah tugas.' };
  }
  return { success: true, item: data as ChecklistItem };
}

export async function addChecklistBatchRemote(
  weddingId: string,
  items: Array<Omit<ChecklistItem, 'id' | 'wedding_id'>>
): Promise<{ success: boolean; items: ChecklistItem[]; error?: string }> {
  if (items.length === 0) {
    return { success: true, items: [] };
  }

  const supabase = createClient();
  const rows = items.map((item) => ({
    wedding_id: weddingId,
    title: item.title.trim(),
    category: item.category.trim(),
    timeframe: item.timeframe.trim(),
    status: item.status,
    deadline: item.deadline || null,
    assigned_to: item.assigned_to || null,
    notes: item.notes?.trim() || null,
  }));

  const { data, error } = await supabase
    .from('checklist_items')
    .insert(rows)
    .select('*');

  if (error || !data) {
    return {
      success: false,
      items: [],
      error: error?.message || 'Gagal menambahkan paket tugas checklist.',
    };
  }
  return { success: true, items: data as ChecklistItem[] };
}

export async function updateChecklistRemote(
  itemId: string,
  patch: ChecklistUpdateInput
): Promise<{ success: boolean; item?: ChecklistItem; error?: string }> {
  const supabase = createClient();
  const cleanPatch: Record<string, unknown> = {};
  if (patch.title !== undefined) cleanPatch.title = patch.title.trim();
  if (patch.category !== undefined) cleanPatch.category = patch.category.trim();
  if (patch.timeframe !== undefined) cleanPatch.timeframe = patch.timeframe.trim();
  if (patch.status !== undefined) cleanPatch.status = patch.status;
  if (patch.deadline !== undefined) cleanPatch.deadline = patch.deadline || null;
  if (patch.assigned_to !== undefined) cleanPatch.assigned_to = patch.assigned_to || null;
  if (patch.budget_item_id !== undefined)
    cleanPatch.budget_item_id = patch.budget_item_id || null;
  if (patch.notes !== undefined) cleanPatch.notes = patch.notes?.trim() || null;

  let { data, error } = await supabase
    .from('checklist_items')
    .update(cleanPatch)
    .eq('id', itemId)
    .select('*')
    .single();

  if (error && isMissingColumnError(error.message)) {
    if (patch.budget_item_id) {
      return {
        success: false,
        error:
          'Sinkronisasi anggaran ke checklist membutuhkan migrasi SQL terbaru (20261130_full_dashboard_enhancements.sql) di Supabase.',
      };
    }
    const baseOnly = { ...cleanPatch };
    delete baseOnly.budget_item_id;
    const fallback = await supabase
      .from('checklist_items')
      .update(baseOnly)
      .eq('id', itemId)
      .select('*')
      .single();
    data = fallback.data;
    error = fallback.error;
  }

  if (error || !data) {
    return { success: false, error: error?.message || 'Gagal memperbarui tugas checklist.' };
  }
  return { success: true, item: data as ChecklistItem };
}

export async function deleteChecklistRemote(
  itemId: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = createClient();
  const { error } = await supabase
    .from('checklist_items')
    .delete()
    .eq('id', itemId);
  return error ? { success: false, error: error.message } : { success: true };
}

export async function bulkUpdateChecklistRemote(
  itemIds: string[],
  patch: Pick<ChecklistUpdateInput, 'status' | 'assigned_to'>
): Promise<{ success: boolean; error?: string }> {
  if (itemIds.length === 0) return { success: true };
  const supabase = createClient();
  const cleanPatch: Record<string, unknown> = {};
  if (patch.status !== undefined) cleanPatch.status = patch.status;
  if (patch.assigned_to !== undefined) cleanPatch.assigned_to = patch.assigned_to || null;

  const { error } = await supabase
    .from('checklist_items')
    .update(cleanPatch)
    .in('id', itemIds);
  return error ? { success: false, error: error.message } : { success: true };
}

export async function bulkDeleteChecklistRemote(
  itemIds: string[]
): Promise<{ success: boolean; error?: string }> {
  if (itemIds.length === 0) return { success: true };
  const supabase = createClient();
  const { error } = await supabase
    .from('checklist_items')
    .delete()
    .in('id', itemIds);
  return error ? { success: false, error: error.message } : { success: true };
}

export async function bulkSetChecklistDeadlinesRemote(
  updates: Array<{ id: string; deadline: string }>
): Promise<{ success: boolean; error?: string }> {
  if (updates.length === 0) return { success: true };
  const supabase = createClient();
  const results = await Promise.all(
    updates.map((u) =>
      supabase
        .from('checklist_items')
        .update({ deadline: u.deadline })
        .eq('id', u.id)
    )
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) {
    return { success: false, error: failed.error.message };
  }
  return { success: true };
}

// ==============================================================================
// TEAM MEMBERS MANAGEMENT (WEDDING_MEMBERS)
// ==============================================================================

export async function inviteWeddingMemberRemote(
  weddingId: string,
  email: string,
  role: MemberRole
): Promise<{ success: boolean; member?: WeddingMemberInfo; error?: string }> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc('invite_wedding_member_by_email', {
    p_wedding_id: weddingId,
    p_email: email.trim(),
    p_role: role,
  });

  if (error || !data) {
    const msg = error?.message ?? 'Gagal mengundang anggota tim.';
    if (isMissingFunctionError(msg, error?.code)) {
      return {
        success: false,
        error:
          'Fitur undang anggota membutuhkan migrasi SQL terbaru (20261130_full_dashboard_enhancements.sql) di Supabase.',
      };
    }
    return { success: false, error: msg };
  }

  const row = data as {
    user_id: string;
    role: MemberRole;
    full_name: string;
    avatar_url?: string | null;
  };
  return {
    success: true,
    member: {
      user_id: row.user_id,
      role: row.role,
      full_name: row.full_name,
      avatar_url: row.avatar_url ?? undefined,
    },
  };
}

export async function updateWeddingMemberRoleRemote(
  weddingId: string,
  userId: string,
  role: MemberRole
): Promise<{ success: boolean; error?: string }> {
  const supabase = createClient();
  const { error } = await supabase
    .from('wedding_members')
    .update({ role })
    .eq('wedding_id', weddingId)
    .eq('user_id', userId);
  return error ? { success: false, error: error.message } : { success: true };
}

export async function removeWeddingMemberRemote(
  weddingId: string,
  userId: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = createClient();
  const { error } = await supabase
    .from('wedding_members')
    .delete()
    .eq('wedding_id', weddingId)
    .eq('user_id', userId);
  return error ? { success: false, error: error.message } : { success: true };
}

// ==============================================================================
// BUDGET & PAYMENT MILESTONES CRUD + RECEIPT VAULT
// ==============================================================================

export interface BudgetItemInput {
  category: BudgetCategory;
  item_name: string;
  vendor_name?: string;
  estimated_cost: number;
  actual_cost: number;
  notes?: string;
}

export interface PaymentMilestoneInput {
  milestone_title: string;
  amount: number;
  due_date?: string;
  is_paid?: boolean;
  paid_date?: string;
}

export async function updateWeddingTargetBudgetRemote(
  weddingId: string,
  targetBudget: number
): Promise<{ success: boolean; targetBudget?: number; error?: string }> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc('set_wedding_target_budget', {
    p_wedding_id: weddingId,
    p_target_budget: targetBudget,
  });

  if (!error) {
    return { success: true, targetBudget: Number(data ?? targetBudget) };
  }

  if (isMissingFunctionError(error.message, error.code)) {
    const { data: updated, error: updateErr } = await supabase
      .from('weddings')
      .update({ target_budget: targetBudget })
      .eq('id', weddingId)
      .select('target_budget')
      .maybeSingle();

    if (updateErr || !updated) {
      return {
        success: false,
        error:
          updateErr?.message ||
          'Gagal memperbarui target plafon anggaran. Jalankan migrasi SQL terbaru di Supabase.',
      };
    }
    return { success: true, targetBudget: Number(updated.target_budget ?? targetBudget) };
  }

  return { success: false, error: error.message };
}

export async function addBudgetItemRemote(
  weddingId: string,
  input: BudgetItemInput
): Promise<{ success: boolean; item?: BudgetItem; error?: string }> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('budget_items')
    .insert({
      wedding_id: weddingId,
      category: input.category,
      item_name: input.item_name.trim(),
      vendor_name: input.vendor_name?.trim() || null,
      estimated_cost: Number(input.estimated_cost || 0),
      actual_cost: Number(input.actual_cost || 0),
      notes: input.notes?.trim() || null,
    })
    .select('*')
    .single();

  if (error || !data) {
    return { success: false, error: error?.message || 'Gagal menambah pos anggaran.' };
  }
  return {
    success: true,
    item: {
      ...(data as BudgetItem),
      estimated_cost: Number(data.estimated_cost ?? 0),
      actual_cost: Number(data.actual_cost ?? 0),
      milestones: [],
    },
  };
}

export async function updateBudgetItemRemote(
  itemId: string,
  patch: Partial<BudgetItemInput>
): Promise<{ success: boolean; item?: Omit<BudgetItem, 'milestones'>; error?: string }> {
  const supabase = createClient();
  const cleanPatch: Record<string, unknown> = {};
  if (patch.category !== undefined) cleanPatch.category = patch.category;
  if (patch.item_name !== undefined) cleanPatch.item_name = patch.item_name.trim();
  if (patch.vendor_name !== undefined) cleanPatch.vendor_name = patch.vendor_name?.trim() || null;
  if (patch.estimated_cost !== undefined)
    cleanPatch.estimated_cost = Number(patch.estimated_cost || 0);
  if (patch.actual_cost !== undefined)
    cleanPatch.actual_cost = Number(patch.actual_cost || 0);
  if (patch.notes !== undefined) cleanPatch.notes = patch.notes?.trim() || null;

  const { data, error } = await supabase
    .from('budget_items')
    .update(cleanPatch)
    .eq('id', itemId)
    .select('*')
    .single();

  if (error || !data) {
    return { success: false, error: error?.message || 'Gagal memperbarui pos anggaran.' };
  }
  return {
    success: true,
    item: {
      ...(data as BudgetItem),
      estimated_cost: Number(data.estimated_cost ?? 0),
      actual_cost: Number(data.actual_cost ?? 0),
    },
  };
}

export async function deleteBudgetItemRemote(
  itemId: string,
  receiptUrls: string[] = []
): Promise<{ success: boolean; error?: string }> {
  const supabase = createClient();
  const { error } = await supabase.from('budget_items').delete().eq('id', itemId);
  if (error) {
    return { success: false, error: error.message };
  }

  const paths = receiptUrls
    .map((url) => extractBucketPath(url, BUDGET_RECEIPT_PREFIX))
    .filter((p): p is string => Boolean(p));
  if (paths.length > 0) {
    await supabase.storage.from(BUDGET_RECEIPT_BUCKET).remove(paths);
  }
  return { success: true };
}

export async function addPaymentMilestoneRemote(
  budgetItemId: string,
  input: PaymentMilestoneInput
): Promise<{ success: boolean; milestone?: PaymentMilestone; error?: string }> {
  const supabase = createClient();
  const isPaid = Boolean(input.is_paid);
  const { data, error } = await supabase
    .from('payment_milestones')
    .insert({
      budget_item_id: budgetItemId,
      milestone_title: input.milestone_title.trim(),
      amount: Number(input.amount || 0),
      due_date: input.due_date || null,
      is_paid: isPaid,
      paid_date: isPaid ? input.paid_date || new Date().toISOString().split('T')[0] : null,
    })
    .select('*')
    .single();

  if (error || !data) {
    return { success: false, error: error?.message || 'Gagal menambah termin pembayaran.' };
  }
  return {
    success: true,
    milestone: {
      ...(data as PaymentMilestone),
      amount: Number(data.amount ?? 0),
    },
  };
}

export async function updatePaymentMilestoneRemote(
  milestoneId: string,
  patch: Partial<PaymentMilestoneInput>
): Promise<{ success: boolean; milestone?: PaymentMilestone; error?: string }> {
  const supabase = createClient();
  const cleanPatch: Record<string, unknown> = {};
  if (patch.milestone_title !== undefined)
    cleanPatch.milestone_title = patch.milestone_title.trim();
  if (patch.amount !== undefined) cleanPatch.amount = Number(patch.amount || 0);
  if (patch.due_date !== undefined) cleanPatch.due_date = patch.due_date || null;
  if (patch.is_paid !== undefined) {
    cleanPatch.is_paid = patch.is_paid;
    cleanPatch.paid_date = patch.is_paid
      ? patch.paid_date || new Date().toISOString().split('T')[0]
      : null;
  } else if (patch.paid_date !== undefined) {
    cleanPatch.paid_date = patch.paid_date || null;
  }

  const { data, error } = await supabase
    .from('payment_milestones')
    .update(cleanPatch)
    .eq('id', milestoneId)
    .select('*')
    .single();

  if (error || !data) {
    return { success: false, error: error?.message || 'Gagal memperbarui termin pembayaran.' };
  }
  return {
    success: true,
    milestone: {
      ...(data as PaymentMilestone),
      amount: Number(data.amount ?? 0),
    },
  };
}

export async function deletePaymentMilestoneRemote(
  milestoneId: string,
  receiptUrl?: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = createClient();
  const { error } = await supabase
    .from('payment_milestones')
    .delete()
    .eq('id', milestoneId);
  if (error) {
    return { success: false, error: error.message };
  }

  const path = extractBucketPath(receiptUrl, BUDGET_RECEIPT_PREFIX);
  if (path) {
    await supabase.storage.from(BUDGET_RECEIPT_BUCKET).remove([path]);
  }
  return { success: true };
}

export async function uploadMilestoneReceiptRemote(
  weddingId: string,
  milestoneId: string,
  file: File,
  previousReceiptUrl?: string
): Promise<{ success: boolean; receiptUrl?: string; error?: string }> {
  const uploadRes = await uploadPrivateBucketFile(
    BUDGET_RECEIPT_BUCKET,
    BUDGET_RECEIPT_PREFIX,
    `${weddingId}/${milestoneId}`,
    file,
    'Pastikan migrasi SQL 20261130_full_dashboard_enhancements.sql (bucket budget-receipts) sudah dijalankan di Supabase.'
  );
  if (!uploadRes.success || !uploadRes.storedRef || !uploadRes.storagePath) {
    return { success: false, error: uploadRes.error };
  }

  const supabase = createClient();
  const { error: dbError } = await supabase
    .from('payment_milestones')
    .update({ receipt_url: uploadRes.storedRef })
    .eq('id', milestoneId);

  if (dbError) {
    await supabase.storage.from(BUDGET_RECEIPT_BUCKET).remove([uploadRes.storagePath]);
    return { success: false, error: dbError.message };
  }

  const oldPath = extractBucketPath(previousReceiptUrl, BUDGET_RECEIPT_PREFIX);
  if (oldPath && oldPath !== uploadRes.storagePath) {
    await supabase.storage.from(BUDGET_RECEIPT_BUCKET).remove([oldPath]);
  }

  return { success: true, receiptUrl: uploadRes.storedRef };
}

export async function getMilestoneReceiptSignedUrlRemote(
  receiptUrl: string
): Promise<{ url?: string; error?: string }> {
  return getPrivateBucketSignedUrl(BUDGET_RECEIPT_BUCKET, BUDGET_RECEIPT_PREFIX, receiptUrl);
}

export async function removeMilestoneReceiptRemote(
  milestoneId: string,
  receiptUrl?: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = createClient();
  const path = extractBucketPath(receiptUrl, BUDGET_RECEIPT_PREFIX);
  if (path) {
    await supabase.storage.from(BUDGET_RECEIPT_BUCKET).remove([path]);
  }

  const { error } = await supabase
    .from('payment_milestones')
    .update({ receipt_url: null })
    .eq('id', milestoneId);

  return error ? { success: false, error: error.message } : { success: true };
}

// ==============================================================================
// RUNDOWN HARI-H CRUD
// ==============================================================================

export interface RundownItemInput {
  time_start: string;
  time_end: string;
  activity_title: string;
  location?: string;
  pic_name?: string;
  pic_contact?: string;
  notes?: string;
  order_index?: number;
}

export async function addRundownItemRemote(
  weddingId: string,
  input: RundownItemInput
): Promise<{ success: boolean; item?: RundownItem; error?: string }> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('rundown_items')
    .insert({
      wedding_id: weddingId,
      time_start: input.time_start,
      time_end: input.time_end,
      activity_title: input.activity_title.trim(),
      location: input.location?.trim() || null,
      pic_name: input.pic_name?.trim() || null,
      pic_contact: input.pic_contact?.trim() || null,
      notes: input.notes?.trim() || null,
      order_index: input.order_index ?? 0,
    })
    .select('*')
    .single();

  if (error || !data) {
    return { success: false, error: error?.message || 'Gagal menambah jadwal rundown.' };
  }
  return { success: true, item: data as RundownItem };
}

export async function updateRundownItemRemote(
  itemId: string,
  patch: Partial<RundownItemInput>
): Promise<{ success: boolean; item?: RundownItem; error?: string }> {
  const supabase = createClient();
  const cleanPatch: Record<string, unknown> = {};
  if (patch.time_start !== undefined) cleanPatch.time_start = patch.time_start;
  if (patch.time_end !== undefined) cleanPatch.time_end = patch.time_end;
  if (patch.activity_title !== undefined)
    cleanPatch.activity_title = patch.activity_title.trim();
  if (patch.location !== undefined) cleanPatch.location = patch.location?.trim() || null;
  if (patch.pic_name !== undefined) cleanPatch.pic_name = patch.pic_name?.trim() || null;
  if (patch.pic_contact !== undefined)
    cleanPatch.pic_contact = patch.pic_contact?.trim() || null;
  if (patch.notes !== undefined) cleanPatch.notes = patch.notes?.trim() || null;
  if (patch.order_index !== undefined) cleanPatch.order_index = patch.order_index;

  const { data, error } = await supabase
    .from('rundown_items')
    .update(cleanPatch)
    .eq('id', itemId)
    .select('*')
    .single();

  if (error || !data) {
    return { success: false, error: error?.message || 'Gagal memperbarui jadwal rundown.' };
  }
  return { success: true, item: data as RundownItem };
}

export async function deleteRundownItemRemote(
  itemId: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = createClient();
  const { error } = await supabase.from('rundown_items').delete().eq('id', itemId);
  return error ? { success: false, error: error.message } : { success: true };
}

export async function toggleMilestoneRemote(
  milestoneId: string,
  nextPaid: boolean,
  paidDate?: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = createClient();
  const { error } = await supabase
    .from('payment_milestones')
    .update({ is_paid: nextPaid, paid_date: nextPaid ? paidDate || null : null })
    .eq('id', milestoneId);
  return error ? { success: false, error: error.message } : { success: true };
}

export async function addGuestRemote(
  weddingId: string,
  guestInput: Omit<Guest, 'id' | 'wedding_id' | 'qr_token' | 'is_checked_in'>
): Promise<{ success: boolean; guest?: Guest; error?: string }> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('guests')
    .insert({
      wedding_id: weddingId,
      name: guestInput.name.trim(),
      phone: guestInput.phone?.trim() || null,
      category: guestInput.category,
      allocated_pax: guestInput.allocated_pax || 1,
      table_number: guestInput.table_number?.trim() || null,
    })
    .select('*')
    .single();

  if (error || !data) {
    return { success: false, error: error?.message || 'Gagal menambahkan tamu.' };
  }
  return { success: true, guest: data as Guest };
}

export async function checkInGuestRemote(
  weddingId: string,
  tokenOrId: string
): Promise<{ success: boolean; guest?: Guest; message: string; already?: boolean }> {
  const supabase = createClient();
  const tokenClean = tokenOrId.trim();

  const { data: guestRow, error: findError } = await supabase
    .from('guests')
    .select('*, rsvp:rsvps(*)')
    .eq('wedding_id', weddingId)
    .or(`qr_token.ilike.${tokenClean},id.eq.${tokenClean}`)
    .maybeSingle();

  if (findError || !guestRow) {
    return {
      success: false,
      message: 'QR Token Tidak Valid! Tamu tidak terdaftar dalam database pernikahan ini.',
    };
  }

  const rsvpRaw = (guestRow as { rsvp?: Rsvp | Rsvp[] | null }).rsvp;
  const guest: Guest = {
    ...(guestRow as Guest),
    rsvp: Array.isArray(rsvpRaw) ? rsvpRaw[0] : rsvpRaw ?? undefined,
  };

  if (guest.is_checked_in) {
    const timeFormatted = guest.checked_in_at
      ? new Date(guest.checked_in_at).toLocaleTimeString('id-ID')
      : 'sebelumnya';
    return {
      success: false,
      already: true,
      guest,
      message: `Tamu "${guest.name}" SUDAH CHECK-IN pada pukul ${timeFormatted}.`,
    };
  }

  const nowIso = new Date().toISOString();
  const { error: updateError } = await supabase
    .from('guests')
    .update({ is_checked_in: true, checked_in_at: nowIso })
    .eq('id', guest.id);

  if (updateError) {
    return { success: false, message: updateError.message };
  }

  const updatedGuest: Guest = { ...guest, is_checked_in: true, checked_in_at: nowIso };
  return {
    success: true,
    guest: updatedGuest,
    message: `Presensi Berhasil! Silakan persilakan ${updatedGuest.name} masuk & serahkan souvenir.`,
  };
}

// ==============================================================================
// DEMO / MOCK LOCALSTORAGE HELPERS (KHUSUS RUTE /demo/* SAJA)
// ==============================================================================

const STORAGE_KEY_PREFIX = 'restukisah_data_';
const CHANNEL_NAME = 'restukisah_sync';

export function getStoredWeddingData(weddingId: string = mockWedding.id): WeddingFullData {
  if (typeof window === 'undefined') {
    return {
      wedding: mockWedding,
      adminDocuments: mockAdminDocuments,
      checklists: mockChecklists,
      budgetItems: mockBudgetItems,
      guests: mockGuests,
      rundown: mockRundown,
      wishes: mockWishes,
    };
  }

  try {
    const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${weddingId}`);
    if (raw) {
      return JSON.parse(raw) as WeddingFullData;
    }
  } catch (err) {
    console.warn('[wedding-data-service] Gagal membaca localStorage:', err);
  }

  const initialData: WeddingFullData = {
    wedding: mockWedding,
    adminDocuments: mockAdminDocuments,
    checklists: mockChecklists,
    budgetItems: mockBudgetItems,
    guests: mockGuests,
    rundown: mockRundown,
    wishes: mockWishes,
  };

  try {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${weddingId}`, JSON.stringify(initialData));
  } catch {
    // Abaikan jika quota localStorage habis
  }

  return initialData;
}

export function persistWeddingData(
  weddingId: string,
  data: WeddingFullData,
  eventType: string = 'DATA_UPDATED'
): void {
  if (typeof window === 'undefined') return;

  try {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${weddingId}`, JSON.stringify(data));
  } catch (err) {
    console.warn('[wedding-data-service] Gagal menyimpan ke localStorage:', err);
  }

  if ('BroadcastChannel' in window) {
    try {
      const bc = new BroadcastChannel(CHANNEL_NAME);
      bc.postMessage({ type: eventType, weddingId, timestamp: Date.now() });
      bc.close();
    } catch {
      // Fallback
    }
  }

  window.dispatchEvent(
    new CustomEvent('restukisah_sync_event', {
      detail: { type: eventType, weddingId, data },
    })
  );
}

export async function checkInGuestAction(
  weddingId: string,
  tokenOrId: string
): Promise<{ success: boolean; guest?: Guest; message: string; already?: boolean }> {
  const data = getStoredWeddingData(weddingId);
  const tokenClean = tokenOrId.trim().toLowerCase();

  const foundIndex = data.guests.findIndex(
    (g) => g.qr_token.toLowerCase() === tokenClean || g.id.toLowerCase() === tokenClean
  );

  if (foundIndex === -1) {
    return {
      success: false,
      message: 'QR Token Tidak Valid! Tamu tidak terdaftar dalam database pernikahan ini.',
    };
  }

  const currentGuest = data.guests[foundIndex];
  if (currentGuest.is_checked_in) {
    const timeFormatted = currentGuest.checked_in_at
      ? new Date(currentGuest.checked_in_at).toLocaleTimeString('id-ID')
      : 'sebelumnya';
    return {
      success: false,
      already: true,
      guest: currentGuest,
      message: `Tamu "${currentGuest.name}" SUDAH CHECK-IN pada pukul ${timeFormatted}.`,
    };
  }

  const nowIso = new Date().toISOString();
  const updatedGuest: Guest = {
    ...currentGuest,
    is_checked_in: true,
    checked_in_at: nowIso,
  };

  data.guests[foundIndex] = updatedGuest;
  persistWeddingData(weddingId, data, 'GUEST_CHECKED_IN');

  return {
    success: true,
    guest: updatedGuest,
    message: `Presensi Berhasil! Silakan persilakan ${updatedGuest.name} masuk & serahkan souvenir.`,
  };
}

export async function submitRsvpAction(
  weddingId: string,
  guestName: string,
  status: 'attending' | 'declined',
  paxCount: number,
  message?: string
): Promise<{ success: boolean; message: string }> {
  const data = getStoredWeddingData(weddingId);

  const foundIndex = data.guests.findIndex(
    (g) => g.name.toLowerCase().trim() === guestName.toLowerCase().trim()
  );

  const nowIso = new Date().toISOString();
  const rsvpPayload: Rsvp = {
    id: `rsvp-${Date.now()}`,
    guest_id: foundIndex !== -1 ? data.guests[foundIndex].id : `guest-temp-${Date.now()}`,
    status: status === 'attending' ? 'attending' : 'declined',
    confirmed_pax: status === 'attending' ? paxCount : 0,
    message: message || '',
    submitted_at: nowIso,
  };

  if (foundIndex !== -1) {
    data.guests[foundIndex] = {
      ...data.guests[foundIndex],
      rsvp: rsvpPayload,
    };
  } else {
    const newGuest: Guest = {
      id: `gst-auto-${Date.now()}`,
      wedding_id: weddingId,
      name: guestName,
      category: 'umum',
      allocated_pax: paxCount || 1,
      qr_token: `TOKEN-${guestName.replace(/\s+/g, '').toUpperCase().slice(0, 8)}-${Date.now().toString().slice(-4)}`,
      is_checked_in: false,
      rsvp: rsvpPayload,
    };
    data.guests.unshift(newGuest);
  }

  if (message && message.trim()) {
    data.wishes.unshift({
      id: `wsh-${Date.now()}`,
      wedding_id: weddingId,
      sender_name: guestName,
      relationship: 'Tamu Undangan',
      message: message.trim(),
      created_at: nowIso,
    });
  }

  persistWeddingData(weddingId, data, 'RSVP_SUBMITTED');

  return { success: true, message: 'Konfirmasi kehadiran Anda telah tersimpan.' };
}

export async function submitWishAction(
  weddingId: string,
  senderName: string,
  message: string,
  relationship: string = 'Tamu Undangan'
): Promise<{ success: boolean; wish: Wish }> {
  const data = getStoredWeddingData(weddingId);
  const nowIso = new Date().toISOString();

  const newWish: Wish = {
    id: `wsh-${Date.now()}`,
    wedding_id: weddingId,
    sender_name: senderName.trim(),
    relationship,
    message: message.trim(),
    created_at: nowIso,
  };

  data.wishes.unshift(newWish);
  persistWeddingData(weddingId, data, 'WISH_ADDED');

  return { success: true, wish: newWish };
}
