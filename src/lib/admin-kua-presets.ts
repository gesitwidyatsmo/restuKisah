import type {
  AdminApplicantSide,
  AdminDocStage,
  AdminDocStatus,
  AdminDocument,
  AdminDomicileMode,
  AdminExtraCondition,
  AdminMarriageType,
  AdminRegionMode,
  AdminRegionProfile,
} from '@/types/database';

export const DEFAULT_ADMIN_REGION_PROFILE: AdminRegionProfile = {
  region_mode: 'umum',
  marriage_type: 'kua',
  domicile_mode: 'same_district',
  extra_conditions: [],
  is_configured: false,
};

export interface PresetDocumentSpec {
  template_key: string;
  stage: AdminDocStage;
  document_name: string;
  applicant_side: AdminApplicantSide;
  is_required: boolean;
  due_date?: string;
  notes: string;
}

export const REGION_MODE_OPTIONS: Array<{
  value: AdminRegionMode;
  label: string;
  shortLabel: string;
  desc: string;
}> = [
  {
    value: 'umum',
    label: 'Standar Nasional (RT/RW → Kelurahan/Desa)',
    shortLabel: 'Umum / Nasional',
    desc: 'Alur berjenjang RT/RW ke Kantor Desa/Kelurahan untuk penerbitan pengantar nikah.',
  },
  {
    value: 'dki_ptsp',
    label: 'DKI Jakarta (PTSP / JakEvo)',
    shortLabel: 'DKI Jakarta (PTSP)',
    desc: 'Menggunakan unggahan PTSP/JakEvo, surat pernyataan 2 saksi bukan keluarga bermeterai, & Sertifikat Layak Kawin.',
  },
  {
    value: 'desa_adat',
    label: 'Wilayah Adat / Desa Khusus (mis. Aceh, Bali, dll.)',
    shortLabel: 'Adat / Daerah Khusus',
    desc: 'Menambahkan verifikasi perangkat adat/gampong/desa adat serta penyesuaian struktur tanpa RW.',
  },
];

export const MARRIAGE_TYPE_OPTIONS: Array<{
  value: AdminMarriageType;
  label: string;
  shortLabel: string;
  desc: string;
}> = [
  {
    value: 'kua',
    label: 'KUA & SIMKAH (Islam — PMA No. 30/2024)',
    shortLabel: 'KUA (SIMKAH)',
    desc: 'Pencatatan di KUA kecamatan dengan formulir N1-N4, bimbingan perkawinan, dan daftar SIMKAH H-10 hari kerja.',
  },
  {
    value: 'disdukcapil',
    label: 'Disdukcapil / Catatan Sipil (Non-Muslim)',
    shortLabel: 'Disdukcapil',
    desc: 'Pemberkatan pemuka agama dilanjutkan pencatatan Akta Perkawinan di Disdukcapil (tanpa SIMKAH/N1-N4 KUA).',
  },
];

export const DOMICILE_MODE_OPTIONS: Array<{
  value: AdminDomicileMode;
  label: string;
  shortLabel: string;
  desc: string;
}> = [
  {
    value: 'same_district',
    label: 'Satu Kecamatan / Wilayah Sama',
    shortLabel: 'Satu Wilayah',
    desc: 'Kedua mempelai mengurus di wilayah pencatatan yang sama tanpa surat numpang nikah.',
  },
  {
    value: 'different_district',
    label: 'Beda Kecamatan / Numpang Nikah',
    shortLabel: 'Beda Kecamatan / Numpang',
    desc: 'Memisahkan berkas domisili Pria & Wanita serta menambahkan Surat Rekomendasi / Numpang Nikah.',
  },
];

export const EXTRA_CONDITION_OPTIONS: Array<{
  value: AdminExtraCondition;
  label: string;
  desc: string;
}> = [
  {
    value: 'duda_janda',
    label: 'Status Duda / Janda',
    desc: 'Tambahkan Akta Cerai (cerai hidup) atau Akta Kematian pasangan terdahulu (cerai mati).',
  },
  {
    value: 'tni_polri',
    label: 'Anggota TNI / POLRI',
    desc: 'Tambahkan Surat Izin Kawin dari atasan/komandan kesatuan.',
  },
  {
    value: 'under_21',
    label: 'Usia Catin < 21 Tahun',
    desc: 'Tambahkan Formulir Model N5 (Surat Izin Tertulis Orang Tua/Wali).',
  },
  {
    value: 'under_19',
    label: 'Usia Catin < 19 Tahun',
    desc: 'Tambahkan Penetapan Dispensasi Kawin dari Pengadilan Agama / Pengadilan Negeri.',
  },
];

export function normalizeRegionProfile(raw: unknown): AdminRegionProfile {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_ADMIN_REGION_PROFILE };
  }
  const obj = raw as Record<string, unknown>;
  const region_mode: AdminRegionMode =
    obj.region_mode === 'dki_ptsp' || obj.region_mode === 'desa_adat' ? obj.region_mode : 'umum';
  const marriage_type: AdminMarriageType =
    obj.marriage_type === 'disdukcapil' ? 'disdukcapil' : 'kua';
  const domicile_mode: AdminDomicileMode =
    obj.domicile_mode === 'different_district' ? 'different_district' : 'same_district';
  const allowedExtras = new Set<AdminExtraCondition>([
    'duda_janda',
    'tni_polri',
    'under_21',
    'under_19',
  ]);
  const extra_conditions = Array.isArray(obj.extra_conditions)
    ? obj.extra_conditions.filter(
        (item): item is AdminExtraCondition =>
          typeof item === 'string' && allowedExtras.has(item as AdminExtraCondition)
      )
    : [];

  const is_configured = obj.is_configured === true;

  return { region_mode, marriage_type, domicile_mode, extra_conditions, is_configured };
}

export function getKuaDeadlineIso(weddingDateStr?: string): string | undefined {
  if (!weddingDateStr) return undefined;
  const base = new Date(`${weddingDateStr.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(base.getTime())) return undefined;

  let remainingWorkdays = 10;
  const cursor = new Date(base);
  while (remainingWorkdays > 0) {
    cursor.setDate(cursor.getDate() - 1);
    const day = cursor.getDay();
    if (day !== 0 && day !== 6) {
      remainingWorkdays -= 1;
    }
  }

  const y = cursor.getFullYear();
  const m = String(cursor.getMonth() + 1).padStart(2, '0');
  const d = String(cursor.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getStageDisplayMeta(profile: AdminRegionProfile): Record<
  AdminDocStage,
  { shortTitle: string; title: string; desc: string }
> {
  const isDki = profile.region_mode === 'dki_ptsp';
  const isAdat = profile.region_mode === 'desa_adat';
  const isCapil = profile.marriage_type === 'disdukcapil';

  return {
    rt_rw: {
      shortTitle: isAdat ? '1. RT / Perangkat Desa' : '1. RT / RW',
      title: isAdat ? '1. RT / Perangkat Desa & Adat' : '1. RT & RW',
      desc: isDki
        ? 'Surat pengantar RT/RW untuk di-scan dan diunggah ke sistem PTSP / JakEvo.'
        : isAdat
          ? 'Pengantar RT/RW atau perangkat gampong/desa adat setempat sesuai struktur wilayah.'
          : 'Surat pengantar domisili dari ketua RT dan RW calon mempelai (atau langsung desa jika tanpa RW).',
    },
    kelurahan: {
      shortTitle: isDki ? '2. Kelurahan / PTSP' : isCapil ? '2. Kelurahan (Pengantar)' : '2. Kelurahan (N1-N4)',
      title: isDki
        ? '2. Kelurahan / PTSP (JakEvo)'
        : isCapil
          ? '2. Kelurahan / Desa (Pengantar Sipil)'
          : '2. Kelurahan / Desa (N1-N4)',
      desc: isDki
        ? 'Pengajuan PM.1 / N1 via PTSP Kelurahan atau JakEvo dengan pernyataan 2 saksi bukan keluarga bermeterai.'
        : isCapil
          ? 'Penerbitan surat keterangan belum pernah menikah & pengantar pencatatan sipil.'
          : 'Penerbitan formulir model N1, N2, dan persetujuan calon mempelai N4.',
    },
    kesehatan: {
      shortTitle: isDki ? '3. Puskesmas (Layak Kawin)' : '3. Kesehatan (Elsimil/Faskes)',
      title: isDki ? '3. Puskesmas Kecamatan (Layak Kawin)' : '3. Faskes / Puskesmas (Elsimil & TT)',
      desc: isDki
        ? 'Pemeriksaan kesehatan pra-nikah di Puskesmas Kecamatan untuk Sertifikat Layak Kawin.'
        : 'Surat keterangan sehat faskes (wajib PMA 30/2024), sertifikat Elsimil BKKBN, & imunisasi TT bila diwajibkan.',
    },
    kua_disdukcapil: {
      shortTitle: isCapil ? '4. Pemberkatan & Capil' : '4. KUA SIMKAH',
      title: isCapil ? '4. Pemberkatan Agama & Disdukcapil' : '4. KUA & SIMKAH',
      desc: isCapil
        ? 'Surat pemberkatan pemuka agama dan pencatatan Akta Perkawinan di Disdukcapil.'
        : 'Pendaftaran SIMKAH (H-10 hari kerja), Bimwin, kode billing PNBP, dan berkas akad.',
    },
  };
}

export function generatePresetDocuments(
  profile: AdminRegionProfile,
  weddingDate?: string
): PresetDocumentSpec[] {
  const docs: PresetDocumentSpec[] = [];
  const kuaDue = getKuaDeadlineIso(weddingDate);
  const splitBySide = profile.domicile_mode === 'different_district';

  // 1. RT / RW & Perangkat Awal
  if (splitBySide) {
    docs.push(
      {
        template_key: 'rt_rw_groom',
        stage: 'rt_rw',
        applicant_side: 'groom',
        is_required: true,
        document_name: 'Surat Pengantar RT & RW Mempelai Pria',
        notes:
          profile.region_mode === 'dki_ptsp'
            ? 'Minta surat pengantar RT & RW domisili pria, lalu scan untuk diunggah ke JakEvo / PTSP.'
            : 'Minta pengantar RT & RW di domisili mempelai pria (jika daerah tanpa RW/RT digital, sesuaikan atau tandai Tidak Berlaku).',
      },
      {
        template_key: 'rt_rw_bride',
        stage: 'rt_rw',
        applicant_side: 'bride',
        is_required: true,
        document_name: 'Surat Pengantar RT & RW Mempelai Wanita',
        notes:
          profile.region_mode === 'dki_ptsp'
            ? 'Minta surat pengantar RT & RW domisili wanita, lalu scan untuk diunggah ke JakEvo / PTSP.'
            : 'Minta pengantar RT & RW di domisili mempelai wanita.',
      }
    );
  } else {
    docs.push({
      template_key: 'rt_rw_pengantar',
      stage: 'rt_rw',
      applicant_side: 'both',
      is_required: true,
      document_name: 'Surat Pengantar Nikah RT & RW',
      notes:
        profile.region_mode === 'dki_ptsp'
          ? 'Surat pengantar asli bertanda tangan & cap RT/RW untuk di-scan ke platform JakEvo / PTSP.'
          : 'Minta pengantar dari ketua RT dan RW domisili (sesuaikan jika desa sudah digital atau tidak memakai RW).',
    });
  }

  if (profile.region_mode === 'desa_adat') {
    docs.push({
      template_key: 'adat_rekomendasi_desa',
      stage: 'rt_rw',
      applicant_side: 'both',
      is_required: false,
      document_name: 'Surat Keterangan / Rekomendasi Adat & Perangkat Desa',
      notes:
        'Khusus wilayah adat/khusus (mis. Keuchik/Imam Gampong di Aceh atau Bendesa/Desa Adat di Bali). Tandai Tidak Berlaku jika tidak diminta.',
    });
  }

  // 2. Kelurahan / Desa / PTSP
  if (profile.region_mode === 'dki_ptsp') {
    if (splitBySide) {
      docs.push(
        {
          template_key: 'dki_pernyataan_2_saksi_groom',
          stage: 'kelurahan',
          applicant_side: 'groom',
          is_required: true,
          document_name: 'Surat Pernyataan Belum Menikah (2 Saksi Non-Keluarga) — Pria',
          notes:
            'Syarat khas PTSP/JakEvo DKI: ditandatangani pemohon bermeterai Rp10.000 & 2 saksi bukan keluarga + lampirkan KTP saksi.',
        },
        {
          template_key: 'dki_pernyataan_2_saksi_bride',
          stage: 'kelurahan',
          applicant_side: 'bride',
          is_required: true,
          document_name: 'Surat Pernyataan Belum Menikah (2 Saksi Non-Keluarga) — Wanita',
          notes:
            'Syarat khas PTSP/JakEvo DKI: ditandatangani pemohon bermeterai Rp10.000 & 2 saksi bukan keluarga + lampirkan KTP saksi.',
        }
      );
    } else {
      docs.push({
        template_key: 'dki_pernyataan_2_saksi',
        stage: 'kelurahan',
        applicant_side: 'both',
        is_required: true,
        document_name: 'Surat Pernyataan Belum Menikah Bermeterai (2 Saksi Non-Keluarga)',
        notes:
          'Wajib untuk unggah JakEvo/PTSP DKI Jakarta: tanda tangan bermeterai Rp10.000 oleh 2 saksi yang tidak memiliki hubungan keluarga + KTP saksi.',
      });
    }
  }

  if (profile.marriage_type === 'kua') {
    if (splitBySide) {
      docs.push(
        {
          template_key: 'kelurahan_n1_groom',
          stage: 'kelurahan',
          applicant_side: 'groom',
          is_required: true,
          document_name:
            profile.region_mode === 'dki_ptsp'
              ? 'Formulir Pengantar Nikah (PM.1 / N1) — Pria'
              : 'Formulir Model N1 (Pengantar Nikah) — Pria',
          notes:
            profile.region_mode === 'dki_ptsp'
              ? 'Ajukan online melalui JakEvo / loket PTSP kelurahan domisili mempelai pria.'
              : 'Diterbitkan kantor kelurahan/desa domisili mempelai pria beserta lampiran KTP, KK, dan Akta Lahir.',
        },
        {
          template_key: 'kelurahan_n1_bride',
          stage: 'kelurahan',
          applicant_side: 'bride',
          is_required: true,
          document_name:
            profile.region_mode === 'dki_ptsp'
              ? 'Formulir Pengantar Nikah (PM.1 / N1) — Wanita'
              : 'Formulir Model N1 (Pengantar Nikah) — Wanita',
          notes:
            profile.region_mode === 'dki_ptsp'
              ? 'Ajukan online melalui JakEvo / loket PTSP kelurahan domisili mempelai wanita.'
              : 'Diterbitkan kantor kelurahan/desa domisili mempelai wanita beserta lampiran KTP, KK, dan Akta Lahir.',
        }
      );
    } else {
      docs.push({
        template_key: 'kelurahan_n1',
        stage: 'kelurahan',
        applicant_side: 'both',
        is_required: true,
        document_name:
          profile.region_mode === 'dki_ptsp'
            ? 'Formulir Pengantar Nikah (PM.1 / N1) via PTSP / JakEvo'
            : 'Formulir Model N1 (Pengantar Nikah)',
        notes:
          profile.region_mode === 'dki_ptsp'
            ? 'Unduh PDF pengantar nikah digital dari JakEvo setelah diverifikasi petugas PTSP kelurahan.'
            : 'Diterbitkan kantor kelurahan/desa domisili dengan melampirkan fotokopi KTP, KK, & Akta Kelahiran.',
      });
    }

    docs.push(
      {
        template_key: 'kelurahan_n2',
        stage: 'kelurahan',
        applicant_side: 'both',
        is_required: true,
        document_name: 'Formulir Model N2 (Permohonan Kehendak Nikah)',
        notes: 'Formulir permohonan pencatatan nikah yang diajukan ke KUA tempat akad (bisa juga dicetak via SIMKAH).',
      },
      {
        template_key: 'kelurahan_n4',
        stage: 'kelurahan',
        applicant_side: 'both',
        is_required: true,
        document_name: 'Formulir Model N4 (Persetujuan Calon Mempelai)',
        notes: 'Ditandatangani kedua calon mempelai tanpa paksaan.',
      }
    );
  } else {
    docs.push({
      template_key: 'capil_pengantar_kelurahan',
      stage: 'kelurahan',
      applicant_side: splitBySide ? 'groom' : 'both',
      is_required: true,
      document_name:
        profile.region_mode === 'dki_ptsp'
          ? 'Surat Pengantar Perkawinan (PM.1) via PTSP / JakEvo'
          : 'Surat Pengantar Perkawinan & Keterangan Belum Menikah',
      notes: 'Diterbitkan kelurahan/desa untuk lampiran pendaftaran pencatatan sipil di Disdukcapil.',
    });
    if (splitBySide) {
      docs.push({
        template_key: 'capil_pengantar_kelurahan_bride',
        stage: 'kelurahan',
        applicant_side: 'bride',
        is_required: true,
        document_name:
          profile.region_mode === 'dki_ptsp'
            ? 'Surat Pengantar Perkawinan (PM.1) — Wanita'
            : 'Surat Pengantar Perkawinan — Wanita',
        notes: 'Diterbitkan kelurahan/desa domisili mempelai wanita.',
      });
    }
  }

  // 3. Kesehatan (Puskesmas / Faskes / Elsimil)
  if (splitBySide) {
    docs.push(
      {
        template_key: 'kesehatan_sehat_groom',
        stage: 'kesehatan',
        applicant_side: 'groom',
        is_required: true,
        document_name:
          profile.region_mode === 'dki_ptsp'
            ? 'Sertifikat Layak Kawin Puskesmas & Elsimil — Pria'
            : 'Surat Keterangan Sehat Faskes / Elsimil — Pria',
        notes:
          profile.marriage_type === 'kua'
            ? 'Wajib surat keterangan sehat faskes (Pasal 4 PMA 30/2024). Isi kuesioner Elsimil BKKBN bila diminta Puskesmas/KUA.'
            : 'Pemeriksaan kesehatan pranikah di Puskesmas/faskes setempat.',
      },
      {
        template_key: 'kesehatan_sehat_bride',
        stage: 'kesehatan',
        applicant_side: 'bride',
        is_required: true,
        document_name:
          profile.region_mode === 'dki_ptsp'
            ? 'Sertifikat Layak Kawin Puskesmas & Elsimil — Wanita'
            : 'Surat Keterangan Sehat Faskes / Elsimil — Wanita',
        notes:
          'Wajib surat sehat faskes (PMA 30/2024). Cek HB, golongan darah, dan unduh sertifikat Elsimil BKKBN.',
      }
    );
  } else {
    docs.push({
      template_key: 'kesehatan_sehat_elsimil',
      stage: 'kesehatan',
      applicant_side: 'both',
      is_required: true,
      document_name:
        profile.region_mode === 'dki_ptsp'
          ? 'Sertifikat Layak Kawin (Puskesmas) & Elsimil BKKBN'
          : 'Surat Sehat Faskes / Sertifikat Elsimil (BKKBN)',
      notes:
        profile.region_mode === 'dki_ptsp'
          ? 'Wajib periksa di Puskesmas Kecamatan untuk terbit Sertifikat Layak Kawin (diunggah ke JakEvo) & sertifikat Elsimil.'
          : 'Surat keterangan sehat faskes wajib sesuai PMA 30/2024. Sertifikat Elsimil BKKBN sering diminta KUA/Puskesmas sebagai pendamping.',
    });
  }

  docs.push({
    template_key: 'kesehatan_tt',
    stage: 'kesehatan',
    applicant_side: 'bride',
    is_required: false,
    document_name: 'Suntik / Vaksin Tetanus Toksoid (TT/Td)',
    notes:
      'Khusus calon pengantin wanita di Puskesmas. Tidak semua KUA/daerah mewajibkan—tandai "Tidak Berlaku" jika tidak diminta.',
  });

  // 4. KUA SIMKAH / Disdukcapil
  if (profile.marriage_type === 'kua') {
    docs.push(
      {
        template_key: 'kua_pas_foto',
        stage: 'kua_disdukcapil',
        applicant_side: 'both',
        is_required: true,
        document_name: 'Pas Foto Berlatar Biru (2x3 & 4x6)',
        notes:
          'Format resmi KUA dengan busana sopan/berkerah. Konfirmasi jumlah lembar (umumnya 4-5 lembar 2x3 & 2-4 lembar 4x6) ke KUA tujuan.',
      },
      {
        template_key: 'kua_simkah',
        stage: 'kua_disdukcapil',
        applicant_side: 'both',
        is_required: true,
        due_date: kuaDue,
        document_name: 'Pendaftaran SIMKAH, Bimwin & Kode Billing PNBP',
        notes:
          'Daftar via simkah4.kemenag.go.id paling lambat H-10 hari kerja. Biaya resmi: Rp0 di KUA jam kerja, atau Rp600.000 di luar KUA via kode billing bank.',
      }
    );

    if (splitBySide) {
      docs.push({
        template_key: 'kua_rekomendasi_numpang',
        stage: 'kua_disdukcapil',
        applicant_side: 'both',
        is_required: true,
        document_name: 'Surat Rekomendasi Nikah (Numpang Nikah) dari KUA Asal',
        notes:
          'Diurus di KUA kecamatan domisili asal setelah berkas N1-N4 selesai, lalu diserahkan ke KUA kecamatan lokasi akad nikah.',
      });
    }
  } else {
    docs.push(
      {
        template_key: 'capil_pemberkatan_agama',
        stage: 'kua_disdukcapil',
        applicant_side: 'both',
        is_required: true,
        document_name: 'Surat Keterangan Pemberkatan Perkawinan (Pemuka Agama)',
        notes: 'Surat perkawinan sah menurut agama/kepercayaan (Gereja, Vihara, Pura, Klenteng, dll.) sebelum pencatatan di Disdukcapil.',
      },
      {
        template_key: 'capil_foto_gandeng',
        stage: 'kua_disdukcapil',
        applicant_side: 'both',
        is_required: true,
        document_name: 'Pas Foto Gandeng Mempelai & Berkas Saksi (Disdukcapil)',
        notes: 'Siapkan pas foto berwarna berdampingan (ukuran 4x6) serta fotokopi KTP 2 orang saksi pencatatan sipil.',
      },
      {
        template_key: 'capil_akta_perkawinan',
        stage: 'kua_disdukcapil',
        applicant_side: 'both',
        is_required: true,
        due_date: kuaDue,
        document_name: 'Pendaftaran Akta Perkawinan di Disdukcapil',
        notes: 'Ajukan pencatatan sipil (offline/layanan online Disdukcapil daerah) untuk penerbitan Kutipan Akta Perkawinan & pembaruan KK/KTP.',
      }
    );
  }

  // 5. Kondisi Khusus Tambahan
  if (profile.extra_conditions.includes('duda_janda')) {
    docs.push({
      template_key: 'extra_akta_cerai_kematian',
      stage: 'kua_disdukcapil',
      applicant_side: 'both',
      is_required: true,
      document_name: 'Akta Cerai (Cerai Hidup) / Akta Kematian (Cerai Mati)',
      notes: 'Wajib melampirkan Akta Cerai asli dari Pengadilan atau Akta Kematian pasangan sebelumnya.',
    });
  }

  if (profile.extra_conditions.includes('tni_polri')) {
    docs.push({
      template_key: 'extra_izin_komandan',
      stage: 'kua_disdukcapil',
      applicant_side: 'both',
      is_required: true,
      document_name: 'Surat Izin Kawin dari Atasan / Komandan (TNI / POLRI)',
      notes: 'Wajib bagi anggota aktif TNI/POLRI sesuai peraturan dinas kesatuan dan PMA 30/2024.',
    });
  }

  if (profile.extra_conditions.includes('under_21')) {
    docs.push({
      template_key: 'extra_izin_ortu_n5',
      stage: 'kelurahan',
      applicant_side: 'both',
      is_required: true,
      document_name: 'Formulir Model N5 (Surat Izin Orang Tua/Wali — Usia < 21 Th)',
      notes: 'Wajib ditandatangani orang tua/wali apabila salah satu atau kedua mempelai berusia di bawah 21 tahun.',
    });
  }

  if (profile.extra_conditions.includes('under_19')) {
    docs.push({
      template_key: 'extra_dispensasi_pengadilan',
      stage: 'kua_disdukcapil',
      applicant_side: 'both',
      is_required: true,
      document_name: 'Penetapan Dispensasi Kawin dari Pengadilan Agama / PN',
      notes: 'Wajib sesuai UU No. 16 Tahun 2019 apabila calon pengantin berusia di bawah 19 tahun saat akad.',
    });
  }

  return docs;
}

export function planAdminDocumentSync(
  existingDocs: AdminDocument[],
  profile: AdminRegionProfile,
  weddingDate?: string
): {
  toInsert: PresetDocumentSpec[];
  toDeleteIds: string[];
  toRestorePendingIds: string[];
} {
  const desired = generatePresetDocuments(profile, weddingDate);
  const desiredKeys = new Set(desired.map((d) => d.template_key));

  const existingByKey = new Map<string, AdminDocument>();
  const existingByName = new Map<string, AdminDocument>();

  for (const doc of existingDocs) {
    if (doc.template_key) {
      existingByKey.set(doc.template_key, doc);
    }
    existingByName.set(doc.document_name.trim().toLowerCase(), doc);
  }

  const toInsert: PresetDocumentSpec[] = [];
  const toRestorePendingIds: string[] = [];

  for (const spec of desired) {
    const matched =
      existingByKey.get(spec.template_key) ??
      existingByName.get(spec.document_name.trim().toLowerCase());

    if (!matched) {
      toInsert.push(spec);
    } else if (matched.status === 'not_applicable' && spec.is_required) {
      toRestorePendingIds.push(matched.id);
    }
  }

  // Hapus bersih dokumen preset lama yang belum dikerjakan dan belum punya file scan
  // agar tidak menumpuk menjadi "Tidak Berlaku" ketika user berganti mode daerah/domisili.
  // Dokumen custom (template_key null) dan dokumen yang sudah ada progres tetap dipertahankan.
  const toDeleteIds = existingDocs
    .filter(
      (doc) =>
        Boolean(doc.template_key) &&
        !desiredKeys.has(doc.template_key!) &&
        doc.status === 'not_started' &&
        !doc.file_url
    )
    .map((doc) => doc.id);

  return { toInsert, toDeleteIds, toRestorePendingIds };
}

const STAGE_SORT_ORDER: Record<AdminDocStage, number> = {
  rt_rw: 1,
  kelurahan: 2,
  kesehatan: 3,
  kua_disdukcapil: 4,
};

export function sortAdminDocuments(docs: AdminDocument[]): AdminDocument[] {
  return [...docs].sort((a, b) => {
    const stageDiff = (STAGE_SORT_ORDER[a.stage] ?? 99) - (STAGE_SORT_ORDER[b.stage] ?? 99);
    if (stageDiff !== 0) return stageDiff;
    const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
    const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
    return timeA - timeB;
  });
}

export function parseAdminFileDisplay(fileUrl: string): {
  fileName: string;
  extLabel: string;
  isPdf: boolean;
} {
  const cleanUrl = fileUrl.split('?')[0] ?? fileUrl;
  const rawBase = cleanUrl.split('/').pop() || 'berkas-scan';
  const fileName = rawBase.replace(/^\d{10,}-/, '') || rawBase;
  const extMatch = fileName.match(/\.([a-zA-Z0-9]+)$/);
  const ext = extMatch ? extMatch[1].toUpperCase() : 'FILE';
  const isPdf = ext === 'PDF';
  return {
    fileName,
    extLabel: isPdf ? 'PDF' : ext === 'JPEG' ? 'JPG' : ext,
    isPdf,
  };
}

export interface AdminDeadlineInfo {
  formattedDate: string;
  urgencyLabel?: string;
  urgencyTone: 'overdue' | 'soon' | 'normal';
}

export function getAdminDeadlineInfo(
  dueDateStr?: string,
  status?: AdminDocStatus
): AdminDeadlineInfo | null {
  if (!dueDateStr) return null;
  const datePart = dueDateStr.slice(0, 10);
  const due = new Date(`${datePart}T00:00:00`);
  if (Number.isNaN(due.getTime())) {
    return { formattedDate: dueDateStr, urgencyTone: 'normal' };
  }

  const formattedDate = due.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  if (status === 'completed' || status === 'not_applicable') {
    return { formattedDate, urgencyTone: 'normal' };
  }

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return {
      formattedDate,
      urgencyLabel: `Terlewat ${Math.abs(diffDays)} hari`,
      urgencyTone: 'overdue',
    };
  }
  if (diffDays === 0) {
    return {
      formattedDate,
      urgencyLabel: 'Hari Ini!',
      urgencyTone: 'overdue',
    };
  }
  if (diffDays <= 7) {
    return {
      formattedDate,
      urgencyLabel: `${diffDays} hari lagi`,
      urgencyTone: 'soon',
    };
  }
  return { formattedDate, urgencyTone: 'normal' };
}

export interface AdminPortalLink {
  id: string;
  label: string;
  subtitle: string;
  url: string;
}

export function getRelevantAdminPortals(profile: AdminRegionProfile): AdminPortalLink[] {
  const portals: AdminPortalLink[] = [];

  if (profile.marriage_type === 'kua') {
    portals.push({
      id: 'simkah',
      label: 'SIMKAH Kemenag',
      subtitle: 'Pendaftaran nikah online',
      url: 'https://simkah4.kemenag.go.id',
    });
  }

  if (profile.region_mode === 'dki_ptsp') {
    portals.push({
      id: 'jakevo',
      label: 'JakEvo PTSP DKI',
      subtitle: 'Pengantar PM.1 online',
      url: 'https://jakevo.jakarta.go.id',
    });
  }

  portals.push({
    id: 'elsimil',
    label: 'Elsimil BKKBN',
    subtitle: 'Skrining siap nikah',
    url: 'https://elsimil.bkkbn.go.id',
  });

  return portals;
}

const SHARE_STATUS_ICON: Record<AdminDocStatus, string> = {
  completed: '[✓]',
  ready_to_submit: '[Siap Kirim]',
  in_progress: '[Proses]',
  not_started: '[ ]',
  not_applicable: '[N/A]',
};

export function buildAdminChecklistShareText(
  weddingTitle: string,
  weddingDateLabel: string,
  profile: AdminRegionProfile,
  docs: AdminDocument[]
): string {
  const stageMeta = getStageDisplayMeta(profile);
  const active = sortAdminDocuments(docs).filter((d) => d.status !== 'not_applicable');
  const completed = active.filter((d) => d.status === 'completed').length;

  const lines: string[] = [
    `*Checklist Administrasi Pernikahan — ${weddingTitle}*`,
    `Tanggal Acara: ${weddingDateLabel}`,
    `Progres: ${completed}/${active.length} berkas selesai`,
    '',
  ];

  const stages: AdminDocStage[] = ['rt_rw', 'kelurahan', 'kesehatan', 'kua_disdukcapil'];
  for (const stage of stages) {
    const stageDocs = active.filter((d) => d.stage === stage);
    if (stageDocs.length === 0) continue;

    lines.push(`*${stageMeta[stage].title}*`);
    for (const doc of stageDocs) {
      const sideTag =
        doc.applicant_side === 'groom'
          ? ' (Pria)'
          : doc.applicant_side === 'bride'
            ? ' (Wanita)'
            : '';
      const dueTag = doc.due_date ? ` [Batas: ${doc.due_date.slice(0, 10)}]` : '';
      lines.push(`${SHARE_STATUS_ICON[doc.status]} ${doc.document_name}${sideTag}${dueTag}`);
    }
    lines.push('');
  }

  return lines.join('\n').trim();
}
