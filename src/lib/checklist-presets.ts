import type {
  BudgetCategory,
  ChecklistItem,
  ChecklistStatus,
  MemberRole,
  WeddingMemberInfo,
} from '@/types/database';

export const STANDARD_CHECKLIST_TIMEFRAMES = [
  'H-12 Bulan',
  'H-10 Bulan',
  'H-8 Bulan',
  'H-6 Bulan',
  'H-4 Bulan',
  'H-3 Bulan',
  'H-2 Bulan',
  'H-1 Bulan',
  'H-2 Minggu',
  'H-1 Minggu',
  'Hari-H',
] as const;

export const CHECKLIST_CATEGORIES = [
  'Konsep & Tanggal',
  'Venue & Catering',
  'Dekorasi & Tata Ruang',
  'MUA & Busana',
  'Dokumentasi',
  'Legalitas',
  'Undangan & Tamu',
  'Hiburan & MC',
  'Seserahan & Mahar',
  'Technical Meeting',
  'Logistik & Lainnya',
] as const;

export const CHECKLIST_STATUS_META: Record<
  ChecklistStatus,
  {
    label: string;
    shortLabel: string;
    badgeClass: string;
    columnBg: string;
    dotClass: string;
  }
> = {
  todo: {
    label: 'Belum Mulai',
    shortLabel: 'Belum',
    badgeClass: 'bg-stone-200 text-stone-800',
    columnBg: 'bg-stone-50',
    dotClass: 'bg-stone-500',
  },
  in_progress: {
    label: 'Sedang Proses',
    shortLabel: 'Proses',
    badgeClass: 'bg-amber-200 text-amber-950',
    columnBg: 'bg-amber-50/60',
    dotClass: 'bg-amber-500',
  },
  done: {
    label: 'Selesai',
    shortLabel: 'Selesai',
    badgeClass: 'bg-emerald-200 text-emerald-950',
    columnBg: 'bg-emerald-50/60',
    dotClass: 'bg-emerald-500',
  },
};

export const ROLE_DISPLAY_LABELS: Record<MemberRole, string> = {
  owner: 'Owner',
  partner: 'Pasangan',
  organizer: 'Wedding Organizer',
  collaborator: 'Keluarga / PIC',
  receptionist: 'Penerima Tamu',
};

export interface RawWeddingMemberRow {
  user_id: string;
  role: MemberRole;
  profile?:
    | { id: string; full_name?: string | null; avatar_url?: string | null }
    | Array<{ id: string; full_name?: string | null; avatar_url?: string | null }>
    | null;
}

export function normalizeWeddingMembers(
  rows: RawWeddingMemberRow[] | null | undefined,
  ownerFallback?: {
    id: string;
    full_name?: string | null;
    avatar_url?: string | null;
  } | null
): WeddingMemberInfo[] {
  const memberMap = new Map<string, WeddingMemberInfo>();

  if (ownerFallback?.id) {
    memberMap.set(ownerFallback.id, {
      user_id: ownerFallback.id,
      role: 'owner',
      full_name: ownerFallback.full_name?.trim() || 'Owner',
      avatar_url: ownerFallback.avatar_url ?? undefined,
    });
  }

  for (const row of rows ?? []) {
    const profileObj = Array.isArray(row.profile) ? row.profile[0] : row.profile;
    const resolvedName =
      profileObj?.full_name?.trim() ||
      memberMap.get(row.user_id)?.full_name ||
      ROLE_DISPLAY_LABELS[row.role] ||
      'Anggota Tim';
    memberMap.set(row.user_id, {
      user_id: row.user_id,
      role: row.role,
      full_name: resolvedName,
      avatar_url: profileObj?.avatar_url ?? memberMap.get(row.user_id)?.avatar_url,
    });
  }

  return Array.from(memberMap.values());
}

const TIMEFRAME_ORDER_MAP = new Map<string, number>(
  STANDARD_CHECKLIST_TIMEFRAMES.map((tf, idx) => [tf.toLowerCase(), idx])
);

const TIMEFRAME_OFFSET_CONFIG: Record<string, { months?: number; days?: number }> = {
  'h-12 bulan': { months: 12 },
  'h-10 bulan': { months: 10 },
  'h-8 bulan': { months: 8 },
  'h-6 bulan': { months: 6 },
  'h-4 bulan': { months: 4 },
  'h-3 bulan': { months: 3 },
  'h-2 bulan': { months: 2 },
  'h-1 bulan': { months: 1 },
  'h-2 minggu': { days: 14 },
  'h-1 minggu': { days: 7 },
  'hari-h': { days: 0 },
};

export function getTimeframeSortOrder(timeframe: string): number {
  const known = TIMEFRAME_ORDER_MAP.get(timeframe.trim().toLowerCase());
  if (known !== undefined) return known;
  // Letakkan timeframe kustom sebelum Hari-H agar tidak mengganggu akhir timeline
  return STANDARD_CHECKLIST_TIMEFRAMES.length - 0.5;
}

/**
 * Mengembalikan daftar milestone yang tersedia di tugas, menjaga urutan kronologis
 * standar sekaligus tetap menampilkan nilai timeframe kustom dari database.
 */
export function getAvailableTimeframes(tasks: ChecklistItem[]): string[] {
  const seen = new Set<string>();
  const custom: string[] = [];

  for (const t of tasks) {
    const tf = t.timeframe?.trim();
    if (!tf) continue;
    seen.add(tf);
    if (!TIMEFRAME_ORDER_MAP.has(tf.toLowerCase()) && !custom.includes(tf)) {
      custom.push(tf);
    }
  }

  const orderedStandard = STANDARD_CHECKLIST_TIMEFRAMES.filter((tf) => seen.has(tf));
  const hariHIndex = orderedStandard.indexOf('Hari-H');
  if (hariHIndex !== -1 && custom.length > 0) {
    return [
      ...orderedStandard.slice(0, hariHIndex),
      ...custom,
      ...orderedStandard.slice(hariHIndex),
    ];
  }
  return [...orderedStandard, ...custom];
}

export function sortChecklistItems(items: ChecklistItem[]): ChecklistItem[] {
  return [...items].sort((a, b) => {
    const tfDiff = getTimeframeSortOrder(a.timeframe) - getTimeframeSortOrder(b.timeframe);
    if (tfDiff !== 0) return tfDiff;

    const aHasDeadline = Boolean(a.deadline);
    const bHasDeadline = Boolean(b.deadline);
    if (aHasDeadline && bHasDeadline) {
      const dateDiff = a.deadline!.localeCompare(b.deadline!);
      if (dateDiff !== 0) return dateDiff;
    } else if (aHasDeadline !== bHasDeadline) {
      return aHasDeadline ? -1 : 1;
    }

    return a.title.localeCompare(b.title, 'id');
  });
}

/**
 * Menghitung saran batas tanggal (YYYY-MM-DD) secara aman berdasarkan tanggal pernikahan
 * dan target waktu milestone (menghindari overflow tanggal seperti 31 - 1 bulan).
 */
export function suggestChecklistDeadline(
  weddingDateStr: string | undefined,
  timeframe: string
): string {
  if (!weddingDateStr) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(weddingDateStr.trim());
  if (!match) return '';

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const offset = TIMEFRAME_OFFSET_CONFIG[timeframe.trim().toLowerCase()];
  if (!offset) return '';

  if (offset.months !== undefined) {
    const targetMonthIndex = year * 12 + month - offset.months;
    const targetYear = Math.floor(targetMonthIndex / 12);
    const targetMonth = ((targetMonthIndex % 12) + 12) % 12;
    const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
    const clampedDay = Math.min(day, lastDayOfTargetMonth);
    const result = new Date(Date.UTC(targetYear, targetMonth, clampedDay));
    return result.toISOString().slice(0, 10);
  }

  const base = new Date(Date.UTC(year, month, day));
  base.setUTCDate(base.getUTCDate() - (offset.days ?? 0));
  return base.toISOString().slice(0, 10);
}

export function getJakartaTodayIso(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
}

export interface ChecklistDeadlineInfo {
  formattedShort: string;
  isOverdue: boolean;
  isDueSoon: boolean;
  daysRemaining: number | null;
}

export function getChecklistDeadlineInfo(
  deadline: string | undefined,
  status: ChecklistStatus
): ChecklistDeadlineInfo | null {
  if (!deadline) return null;
  const clean = deadline.slice(0, 10);
  const parsed = new Date(`${clean}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) {
    return {
      formattedShort: deadline,
      isOverdue: false,
      isDueSoon: false,
      daysRemaining: null,
    };
  }

  const formattedShort = parsed.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

  if (status === 'done') {
    return {
      formattedShort,
      isOverdue: false,
      isDueSoon: false,
      daysRemaining: null,
    };
  }

  const todayIso = getJakartaTodayIso();
  const todayUtc = new Date(`${todayIso}T00:00:00Z`).getTime();
  const diffDays = Math.round((parsed.getTime() - todayUtc) / (1000 * 60 * 60 * 24));

  return {
    formattedShort,
    isOverdue: diffDays < 0,
    isDueSoon: diffDays >= 0 && diffDays <= 7,
    daysRemaining: diffDays,
  };
}

/**
 * Mengurutkan tugas prioritas untuk widget Overview:
 * hanya tugas yang belum selesai, mendahulukan yang overdue / deadline terdekat,
 * lalu urutan kronologis timeframe.
 */
export function getPriorityPendingTasks(tasks: ChecklistItem[], limit = 3): ChecklistItem[] {
  const pending = tasks.filter((t) => t.status !== 'done');
  return [...pending]
    .sort((a, b) => {
      const aHas = Boolean(a.deadline);
      const bHas = Boolean(b.deadline);
      if (aHas && bHas) {
        const cmp = a.deadline!.localeCompare(b.deadline!);
        if (cmp !== 0) return cmp;
      } else if (aHas !== bHas) {
        return aHas ? -1 : 1;
      }
      const tfCmp = getTimeframeSortOrder(a.timeframe) - getTimeframeSortOrder(b.timeframe);
      if (tfCmp !== 0) return tfCmp;
      if (a.status !== b.status) {
        return a.status === 'in_progress' ? -1 : 1;
      }
      return a.title.localeCompare(b.title, 'id');
    })
    .slice(0, limit);
}

export function getChecklistModuleLink(
  category: string,
  title: string
): { href: string; label: string } | null {
  const hay = `${category} ${title}`.toLowerCase();
  if (
    hay.includes('legalitas') ||
    hay.includes('kua') ||
    hay.includes('simkah') ||
    hay.includes('catatan sipil') ||
    hay.includes('elsimil') ||
    hay.includes('n1')
  ) {
    return { href: '/dashboard/administrasi', label: 'Buka Administrasi KUA' };
  }
  if (
    hay.includes('rundown') ||
    hay.includes('technical meeting') ||
    hay.includes('gladi')
  ) {
    return { href: '/dashboard/rundown', label: 'Buka Rundown Hari-H' };
  }
  if (hay.includes('tamu') || hay.includes('whatsapp')) {
    return { href: '/dashboard/tamu', label: 'Buka Daftar Tamu' };
  }
  if (hay.includes('undangan digital')) {
    return { href: '/dashboard/undangan', label: 'Editor Undangan' };
  }
  return null;
}

export function resolveBudgetCategoryFromChecklist(
  category: string,
  title: string
): BudgetCategory {
  const hay = `${category} ${title}`.toLowerCase();
  if (hay.includes('catering') || hay.includes('kue') || hay.includes('food')) return 'catering';
  if (hay.includes('venue') || hay.includes('gedung')) return 'venue';
  if (hay.includes('dekor')) return 'decoration';
  if (hay.includes('mua') || hay.includes('busana') || hay.includes('seragam')) {
    return 'attire_mua';
  }
  if (hay.includes('dokumentasi') || hay.includes('foto') || hay.includes('prewed')) {
    return 'documentation';
  }
  if (hay.includes('hiburan') || hay.includes('mc') || hay.includes('sound')) {
    return 'entertainment';
  }
  if (hay.includes('souvenir') || hay.includes('undangan')) {
    return 'invitation_souvenir';
  }
  if (hay.includes('legal') || hay.includes('kua') || hay.includes('simkah')) {
    return 'legal_admin';
  }
  return 'other';
}

export function getMemberDisplayName(
  assignedTo: string | undefined,
  members: WeddingMemberInfo[]
): string | null {
  if (!assignedTo) return null;
  const member = members.find((m) => m.user_id === assignedTo);
  if (!member) return null;
  return member.full_name || ROLE_DISPLAY_LABELS[member.role] || 'PIC';
}

export interface ChecklistPresetTemplate {
  timeframe: string;
  category: string;
  title: string;
  notes: string;
}

export const RECOMMENDED_CHECKLIST_PRESETS: ChecklistPresetTemplate[] = [
  {
    timeframe: 'H-12 Bulan',
    category: 'Konsep & Tanggal',
    title: 'Tentukan Tanggal & Konsep Acara',
    notes: 'Diskusikan tanggal baik, adat/modern, dan estimasi jumlah tamu bersama keluarga.',
  },
  {
    timeframe: 'H-12 Bulan',
    category: 'Konsep & Tanggal',
    title: 'Susun Estimasi Plafon Anggaran & Pembagian Biaya',
    notes: 'Tetapkan target budget maksimal dan alokasi per pos vendor di modul Budget.',
  },
  {
    timeframe: 'H-10 Bulan',
    category: 'Venue & Catering',
    title: 'Survei & Booking Gedung / Venue Akad & Resepsi',
    notes: 'Cek kapasitas tamu, jam loading dekorasi, parkir, dan biaya charge vendor luar.',
  },
  {
    timeframe: 'H-10 Bulan',
    category: 'Venue & Catering',
    title: 'Pilih Wedding Organizer (WO) & Kunci Jadwal',
    notes: 'Pastikan jumlah kru lapangan dan cakupan pendampingan sejak H-3 bulan.',
  },
  {
    timeframe: 'H-8 Bulan',
    category: 'Venue & Catering',
    title: 'Food Tasting & Finalisasi Paket Catering',
    notes: 'Bandingkan rasa, rasio porsi buffet vs gubukan, serta menu VIP keluarga.',
  },
  {
    timeframe: 'H-8 Bulan',
    category: 'MUA & Busana',
    title: 'Booking Makeup Artist (MUA) & Attire Utama',
    notes: 'Tanyakan paket rias orang tua, pagar ayu/bagus, serta jadwal test makeup.',
  },
  {
    timeframe: 'H-8 Bulan',
    category: 'Dokumentasi',
    title: 'Booking Tim Foto & Video (Akad, Resepsi, Prewedding)',
    notes: 'Pastikan output file mentah, album cetak, dan durasi teaser/cinematic video.',
  },
  {
    timeframe: 'H-6 Bulan',
    category: 'Dekorasi & Tata Ruang',
    title: 'Finalisasi Konsep Pelaminan, Dekorasi & Pencahayaan',
    notes: 'Sesuaikan palet warna dengan busana pengantin dan seragam keluarga.',
  },
  {
    timeframe: 'H-6 Bulan',
    category: 'Hiburan & MC',
    title: 'Booking MC Akad/Resepsi & Band / Sound System',
    notes: 'Siapkan daftar lagu pengiring prosesi kirab dan lagu yang tidak diinginkan.',
  },
  {
    timeframe: 'H-4 Bulan',
    category: 'Dokumentasi',
    title: 'Pelaksanaan Foto & Video Prewedding',
    notes: 'Hasil foto dipakai untuk sampul undangan digital dan pajangan galeri venue.',
  },
  {
    timeframe: 'H-4 Bulan',
    category: 'MUA & Busana',
    title: 'Siapkan Kain / Seragam Keluarga Inti & Panitia',
    notes: 'Data ukuran baju orang tua, saudara kandung, dan bridesmaid/groomsmen.',
  },
  {
    timeframe: 'H-3 Bulan',
    category: 'Legalitas',
    title: 'Mulai Pengurusan Berkas KUA / Catatan Sipil',
    notes: 'Siapkan surat pengantar RT/RW, N1-N4, Elsimil, dan daftar SIMKAH H-10 hari kerja.',
  },
  {
    timeframe: 'H-3 Bulan',
    category: 'Seserahan & Mahar',
    title: 'Belanja & Rangkai Seserahan, Cincin Nikah & Mahar',
    notes: 'Siapkan kotak akrilik/rotan seserahan dan sertifikat logam mulia/cincin.',
  },
  {
    timeframe: 'H-3 Bulan',
    category: 'Undangan & Tamu',
    title: 'Pesan Souvenir Pernikahan & Kartu Ucapan Terima Kasih',
    notes: 'Tambahkan buffer 5-10% dari estimasi jumlah undangan.',
  },
  {
    timeframe: 'H-2 Bulan',
    category: 'Undangan & Tamu',
    title: 'Finalisasi Daftar Tamu & Setup Undangan Digital',
    notes: 'Lengkapi nomor WhatsApp tamu, alokasi pax, dan nomor meja VIP di modul Tamu.',
  },
  {
    timeframe: 'H-2 Bulan',
    category: 'MUA & Busana',
    title: 'Fitting Terakhir Busana Pengantin & Orang Tua',
    notes: 'Pastikan kenyamanan jahitan, selop/sepatu, dan aksesori kepala.',
  },
  {
    timeframe: 'H-1 Bulan',
    category: 'Undangan & Tamu',
    title: 'Kirim Undangan Digital Personal via WhatsApp Blast',
    notes: 'Mulai sebar link undangan personal dan pantau konfirmasi RSVP tamu.',
  },
  {
    timeframe: 'H-1 Bulan',
    category: 'Legalitas',
    title: 'Ikuti Bimbingan Perkawinan (Bimwin) & Verifikasi Berkas KUA',
    notes: 'Pastikan seluruh dokumen asli dan kode billing PNBP sudah terverifikasi.',
  },
  {
    timeframe: 'H-2 Minggu',
    category: 'Technical Meeting',
    title: 'Technical Meeting (TM) Seluruh Vendor & WO',
    notes: 'Finalisasi layout ruangan, daya listrik, jadwal loading, dan rundown acara.',
  },
  {
    timeframe: 'H-2 Minggu',
    category: 'Venue & Catering',
    title: 'Pelunasan Termin Akhir Seluruh Vendor Utama',
    notes: 'Cek kembali termin yang belum lunas di modul Budget dan simpan kuitansinya.',
  },
  {
    timeframe: 'H-1 Minggu',
    category: 'Logistik & Lainnya',
    title: 'Finalisasi Jumlah Pax Catering & Denah Meja VIP',
    notes: 'Konfirmasikan angka final RSVP tamu ke pihak catering dan penerima tamu.',
  },
  {
    timeframe: 'H-1 Minggu',
    category: 'Logistik & Lainnya',
    title: 'Siapkan Amplop Honor Saksi/Penghulu, Ring Box & Kotak Angpao',
    notes: 'Titipkan barang penting dalam satu daftar serah-terima ke PIC keluarga/WO.',
  },
  {
    timeframe: 'Hari-H',
    category: 'Technical Meeting',
    title: 'Briefing Pagi Tim Penerima Tamu & Uji Scanner QR Check-In',
    notes: 'Pastikan perangkat meja tamu membuka portal check-in sebelum tamu pertama hadir.',
  },
];

export function planChecklistDeadlineFill(
  tasks: ChecklistItem[],
  weddingDate?: string
): Array<{ id: string; deadline: string }> {
  if (!weddingDate) return [];
  const updates: Array<{ id: string; deadline: string }> = [];
  for (const task of tasks) {
    if (task.deadline) continue;
    const suggested = suggestChecklistDeadline(weddingDate, task.timeframe);
    if (suggested) {
      updates.push({ id: task.id, deadline: suggested });
    }
  }
  return updates;
}

export function planChecklistPresetInsert(
  existingTasks: ChecklistItem[],
  weddingDate?: string
): Array<Omit<ChecklistItem, 'id' | 'wedding_id'>> {
  const existingTitles = new Set(
    existingTasks.map((t) => t.title.trim().toLowerCase())
  );

  return RECOMMENDED_CHECKLIST_PRESETS.filter(
    (preset) => !existingTitles.has(preset.title.trim().toLowerCase())
  ).map((preset) => {
    const suggestedDeadline = suggestChecklistDeadline(weddingDate, preset.timeframe);
    return {
      title: preset.title,
      category: preset.category,
      timeframe: preset.timeframe,
      status: 'todo' as const,
      deadline: suggestedDeadline || undefined,
      notes: preset.notes,
    };
  });
}

export function buildChecklistShareText(
  weddingTitle: string,
  formattedWeddingDate: string,
  tasks: ChecklistItem[],
  members: WeddingMemberInfo[]
): string {
  const sorted = sortChecklistItems(tasks);
  const doneCount = sorted.filter((t) => t.status === 'done').length;
  const percent = sorted.length > 0 ? Math.round((doneCount / sorted.length) * 100) : 0;

  const lines: string[] = [
    `*CHECKLIST PERSIAPAN PERNIKAHAN*`,
    `${weddingTitle}`,
    `Hari-H: ${formattedWeddingDate}`,
    `Progres: ${doneCount}/${sorted.length} tugas selesai (${percent}%)`,
    '',
  ];

  const grouped = new Map<string, ChecklistItem[]>();
  for (const task of sorted) {
    const key = task.timeframe || 'Lainnya';
    const arr = grouped.get(key) ?? [];
    arr.push(task);
    grouped.set(key, arr);
  }

  for (const [timeframe, items] of grouped.entries()) {
    lines.push(`*${timeframe}*`);
    for (const item of items) {
      const icon = item.status === 'done' ? '[✓]' : item.status === 'in_progress' ? '[~]' : '[ ]';
      const pic = getMemberDisplayName(item.assigned_to, members);
      const deadlineText = item.deadline
        ? ` (Batas: ${getChecklistDeadlineInfo(item.deadline, item.status)?.formattedShort ?? item.deadline})`
        : '';
      const picText = pic ? ` • PIC: ${pic}` : '';
      lines.push(`${icon} ${item.title}${deadlineText}${picText}`);
    }
    lines.push('');
  }

  return lines.join('\n').trim();
}
