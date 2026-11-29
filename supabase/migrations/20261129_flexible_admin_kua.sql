-- ==============================================================================
-- RESTUKISAH: MIGRATION - ADMINISTRASI KUA / DISDUKCAPIL FLEKSIBEL LINTAS DAERAH
-- Jalankan file ini di Supabase SQL Editor setelah schema.sql dan
-- 20261128_auth_onboarding_rls_fixes.sql. Aman dijalankan berulang kali.
-- ==============================================================================

-- 1. TAMBAH STATUS 'not_applicable' UNTUK BERKAS YANG TIDAK BERLAKU DI DAERAH TERTENTU
ALTER TYPE public.admin_doc_status ADD VALUE IF NOT EXISTS 'not_applicable';

-- 2. TAMBAH KOLOM FLEKSIBEL PADA TABEL ADMIN_DOCUMENTS
ALTER TABLE public.admin_documents
  ADD COLUMN IF NOT EXISTS applicant_side TEXT NOT NULL DEFAULT 'both',
  ADD COLUMN IF NOT EXISTS is_required BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS template_key TEXT;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'admin_documents_applicant_side_check'
  ) THEN
    ALTER TABLE public.admin_documents
      ADD CONSTRAINT admin_documents_applicant_side_check
      CHECK (applicant_side IN ('both', 'groom', 'bride'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_admin_documents_wedding_stage
  ON public.admin_documents(wedding_id, stage);

-- 3. SIMPAN PROFIL DAERAH & SKENARIO NIKAH DI TABEL WEDDINGS
ALTER TABLE public.weddings
  ADD COLUMN IF NOT EXISTS admin_region_profile JSONB NOT NULL DEFAULT '{
    "region_mode": "umum",
    "marriage_type": "kua",
    "domicile_mode": "same_district",
    "extra_conditions": [],
    "is_configured": false
  }'::jsonb;

-- 4. HELPER SQL: HITUNG BATAS AMAN H-10 HARI KERJA (SENIN-JUMAT)
CREATE OR REPLACE FUNCTION public.get_kua_deadline(p_wedding_date DATE)
RETURNS DATE AS $$
DECLARE
  v_cursor DATE := p_wedding_date;
  v_remaining INT := 10;
BEGIN
  IF p_wedding_date IS NULL THEN
    RETURN NULL;
  END IF;

  WHILE v_remaining > 0 LOOP
    v_cursor := v_cursor - 1;
    IF EXTRACT(DOW FROM v_cursor) NOT IN (0, 6) THEN
      v_remaining := v_remaining - 1;
    END IF;
  END LOOP;

  RETURN v_cursor;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- 5. PERBARUI TRIGGER SEED DATA AWAL AGAR MENYERTAKAN TEMPLATE_KEY & H-10 HARI KERJA
CREATE OR REPLACE FUNCTION public.seed_default_wedding_data()
RETURNS TRIGGER AS $$
DECLARE
  v_simkah_due DATE := public.get_kua_deadline(NEW.wedding_date);
  v_groom_nick TEXT := COALESCE(NULLIF(trim(NEW.groom_nickname), ''), split_part(NEW.groom_name, ' ', 1));
  v_bride_nick TEXT := COALESCE(NULLIF(trim(NEW.bride_nickname), ''), split_part(NEW.bride_name, ' ', 1));
BEGIN
  INSERT INTO public.wedding_members (wedding_id, user_id, role)
  VALUES (NEW.id, NEW.owner_id, 'owner')
  ON CONFLICT (wedding_id, user_id) DO NOTHING;

  INSERT INTO public.admin_documents (
    wedding_id, stage, document_name, due_date, notes, applicant_side, is_required, template_key
  ) VALUES
    (NEW.id, 'rt_rw', 'Surat Pengantar Nikah RT & RW', NULL, 'Minta pengantar dari ketua RT dan RW domisili masing-masing mempelai (sesuaikan jika daerah tanpa RW).', 'both', true, 'rt_rw_pengantar'),
    (NEW.id, 'kelurahan', 'Formulir Model N1 (Pengantar Nikah)', NULL, 'Diterbitkan kantor kelurahan/desa domisili.', 'both', true, 'kelurahan_n1'),
    (NEW.id, 'kelurahan', 'Formulir Model N2 (Permohonan Kehendak Nikah)', NULL, 'Diterbitkan kantor kelurahan/desa atau diisi saat daftar SIMKAH.', 'both', true, 'kelurahan_n2'),
    (NEW.id, 'kelurahan', 'Formulir Model N4 (Persetujuan Calon Mempelai)', NULL, 'Ditandatangani kedua calon mempelai tanpa paksaan.', 'both', true, 'kelurahan_n4'),
    (NEW.id, 'kesehatan', 'Surat Sehat Faskes / Sertifikat Elsimil', NULL, 'Wajib surat sehat faskes (PMA 30/2024). Banyak Puskesmas/KUA juga meminta sertifikat Elsimil BKKBN.', 'both', true, 'kesehatan_sehat_elsimil'),
    (NEW.id, 'kesehatan', 'Suntik / Vaksin Tetanus Toksoid (TT/Td)', NULL, 'Khusus calon pengantin wanita di Puskesmas (tandai Tidak Berlaku jika KUA/Puskesmas daerah Anda tidak mewajibkan).', 'bride', false, 'kesehatan_tt'),
    (NEW.id, 'kua_disdukcapil', 'Pas Foto Berlatar Biru (2x3 & 4x6)', NULL, 'Format resmi KUA dengan busana sopan/berkerah. Cek jumlah lembar ke KUA tujuan.', 'both', true, 'kua_pas_foto'),
    (NEW.id, 'kua_disdukcapil', 'Pendaftaran SIMKAH & Kode Billing PNBP', v_simkah_due, 'Daftar via simkah4.kemenag.go.id paling lambat H-10 hari kerja. Biaya: Rp0 di KUA jam kerja, Rp600.000 di luar KUA via bank.', 'both', true, 'kua_simkah');

  INSERT INTO public.checklist_items (wedding_id, category, timeframe, title, notes) VALUES
    (NEW.id, 'Konsep & Tanggal', 'H-12 Bulan', 'Tentukan Tanggal & Konsep Acara', 'Diskusikan bersama kedua keluarga besar.'),
    (NEW.id, 'Venue & Catering', 'H-10 Bulan', 'Booking Tempat / Gedung & DP Catering', 'Catering dan venue biasanya menjadi alokasi anggaran terbesar.'),
    (NEW.id, 'MUA & Dokumentasi', 'H-8 Bulan', 'Pilih Makeup Artist (MUA) & Fotografer Utama', 'Amankan jadwal vendor pilihan sebelum tanggal terisi.'),
    (NEW.id, 'Legalitas', 'H-3 Bulan', 'Mulai Pengurusan Berkas KUA / Catatan Sipil', 'Urus surat pengantar RT/RW, kelurahan/PTSP, dan Puskesmas.'),
    (NEW.id, 'Tamu & Undangan', 'H-2 Bulan', 'Finalisasi Daftar Tamu & Setup Undangan Digital', 'Lengkapi nomor WhatsApp tamu undangan.'),
    (NEW.id, 'Technical Meeting', 'H-2 Minggu', 'Technical Meeting (TM) Seluruh Vendor & WO', 'Sinkronisasi rundown acara dan kebutuhan teknis hari-H.');

  INSERT INTO public.invitation_settings (wedding_id, template_theme)
  VALUES (NEW.id, 'jawa_parchment')
  ON CONFLICT (wedding_id) DO NOTHING;

  IF to_regclass('public.wedding_template_settings') IS NOT NULL THEN
    INSERT INTO public.wedding_template_settings (wedding_id, theme_id, quote_arabic_text)
    VALUES (
      NEW.id,
      'jawa_parchment',
      'وَمِنْ آيَاتِهِ أَنْ خَلَقَ لَكُم مِّنْ أَنفُسِكُمْ أَزْوَاجًا لِّتَسْكُنُوا إِلَيْهَا وَجَعَلَ بَيْنَكُم مَّوَدَّةً وَرَحْمَةً'
    )
    ON CONFLICT (wedding_id) DO NOTHING;
  END IF;

  IF to_regclass('public.wedding_couples') IS NOT NULL THEN
    INSERT INTO public.wedding_couples (
      wedding_id,
      groom_full_name,
      groom_nickname,
      groom_father_name,
      groom_mother_name,
      bride_full_name,
      bride_nickname,
      bride_father_name,
      bride_mother_name
    ) VALUES (
      NEW.id,
      NEW.groom_name,
      v_groom_nick,
      '',
      '',
      NEW.bride_name,
      v_bride_nick,
      '',
      ''
    )
    ON CONFLICT (wedding_id) DO NOTHING;
  END IF;

  IF to_regclass('public.wedding_guest_guides') IS NOT NULL THEN
    INSERT INTO public.wedding_guest_guides (wedding_id, family_members)
    VALUES (
      NEW.id,
      '{"brideFamily":{"label":"Keluarga Mempelai Wanita","members":[]},"groomFamily":{"label":"Keluarga Mempelai Pria","members":[]}}'::jsonb
    )
    ON CONFLICT (wedding_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 6. SUPABASE STORAGE BUCKET & RLS UNTUK ARSIP SCAN BERKAS ADMINISTRASI
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'admin-documents',
  'admin-documents',
  false,
  5242880,
  ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DO $$ BEGIN
  DROP POLICY IF EXISTS "Wedding members can view admin document files" ON storage.objects;
  CREATE POLICY "Wedding members can view admin document files"
    ON storage.objects FOR SELECT
    TO authenticated
    USING (
      bucket_id = 'admin-documents'
      AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
      AND public.is_wedding_member(((storage.foldername(name))[1])::uuid)
    );

  DROP POLICY IF EXISTS "Wedding members can upload admin document files" ON storage.objects;
  CREATE POLICY "Wedding members can upload admin document files"
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (
      bucket_id = 'admin-documents'
      AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
      AND public.is_wedding_member(((storage.foldername(name))[1])::uuid)
    );

  DROP POLICY IF EXISTS "Wedding members can update admin document files" ON storage.objects;
  CREATE POLICY "Wedding members can update admin document files"
    ON storage.objects FOR UPDATE
    TO authenticated
    USING (
      bucket_id = 'admin-documents'
      AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
      AND public.is_wedding_member(((storage.foldername(name))[1])::uuid)
    );

  DROP POLICY IF EXISTS "Wedding members can delete admin document files" ON storage.objects;
  CREATE POLICY "Wedding members can delete admin document files"
    ON storage.objects FOR DELETE
    TO authenticated
    USING (
      bucket_id = 'admin-documents'
      AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
      AND public.is_wedding_member(((storage.foldername(name))[1])::uuid)
    );
END $$;

-- 7. RPC AMAN UNTUK MEMPERBARUI ADMIN_REGION_PROFILE OLEH ANGGOTA PROYEK (OWNER / PARTNER / ORGANIZER)
CREATE OR REPLACE FUNCTION public.set_wedding_admin_region_profile(
  p_wedding_id UUID,
  p_profile JSONB
)
RETURNS JSONB AS $$
DECLARE
  v_updated JSONB;
BEGIN
  IF NOT public.is_wedding_member(p_wedding_id) THEN
    RAISE EXCEPTION 'Anda tidak memiliki akses ke proyek pernikahan ini.'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.weddings
  SET
    admin_region_profile = COALESCE(p_profile, admin_region_profile),
    updated_at = NOW()
  WHERE id = p_wedding_id
  RETURNING admin_region_profile INTO v_updated;

  IF v_updated IS NULL THEN
    RAISE EXCEPTION 'Proyek pernikahan tidak ditemukan.'
      USING ERRCODE = 'P0002';
  END IF;

  RETURN v_updated;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.set_wedding_admin_region_profile(UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_wedding_admin_region_profile(UUID, JSONB) TO authenticated;

-- 8. AKTIFKAN REALTIME UNTUK ADMIN_DOCUMENTS & WEDDINGS AGAR SINKRON ANTAR PASANGAN
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'admin_documents'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.admin_documents;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'weddings'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.weddings;
  END IF;
END $$;
