-- ==============================================================================
-- RESTUKISAH: MIGRATION - AUTO-DEADLINE SEED, TEAM INVITES, BUDGET RECEIPTS & RBAC
-- Jalankan file ini di Supabase SQL Editor setelah migrasi sebelumnya.
-- Aman dijalankan berulang kali (idempotent).
-- ==============================================================================

-- 1. PERBARUI TRIGGER SEED DATA AWAL AGAR CHECKLIST BAWAAN MEMILIKI DEADLINE OTOMATIS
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

  INSERT INTO public.checklist_items (wedding_id, category, timeframe, title, deadline, notes) VALUES
    (NEW.id, 'Konsep & Tanggal', 'H-12 Bulan', 'Tentukan Tanggal & Konsep Acara', (NEW.wedding_date - INTERVAL '12 months')::DATE, 'Diskusikan bersama kedua keluarga besar.'),
    (NEW.id, 'Venue & Catering', 'H-10 Bulan', 'Booking Tempat / Gedung & DP Catering', (NEW.wedding_date - INTERVAL '10 months')::DATE, 'Catering dan venue biasanya menjadi alokasi anggaran terbesar.'),
    (NEW.id, 'MUA & Dokumentasi', 'H-8 Bulan', 'Pilih Makeup Artist (MUA) & Fotografer Utama', (NEW.wedding_date - INTERVAL '8 months')::DATE, 'Amankan jadwal vendor pilihan sebelum tanggal terisi.'),
    (NEW.id, 'Legalitas', 'H-3 Bulan', 'Mulai Pengurusan Berkas KUA / Catatan Sipil', (NEW.wedding_date - INTERVAL '3 months')::DATE, 'Urus surat pengantar RT/RW, kelurahan/PTSP, dan Puskesmas.'),
    (NEW.id, 'Tamu & Undangan', 'H-2 Bulan', 'Finalisasi Daftar Tamu & Setup Undangan Digital', (NEW.wedding_date - INTERVAL '2 months')::DATE, 'Lengkapi nomor WhatsApp tamu undangan.'),
    (NEW.id, 'Technical Meeting', 'H-2 Minggu', 'Technical Meeting (TM) Seluruh Vendor & WO', (NEW.wedding_date - INTERVAL '14 days')::DATE, 'Sinkronisasi rundown acara dan kebutuhan teknis hari-H.');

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

-- 2. AKTIFKAN REALTIME UNTUK BUDGET_ITEMS, PAYMENT_MILESTONES & RUNDOWN_ITEMS
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'budget_items'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.budget_items;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'payment_milestones'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.payment_milestones;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'rundown_items'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.rundown_items;
  END IF;
END $$;

-- 3. HELPER RBAC KEUANGAN (EXCLUDE RECEPTIONIST) & UPDATE RLS BUDGET / RUNDOWN
CREATE OR REPLACE FUNCTION public.can_access_wedding_finance(p_wedding_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM public.weddings w
    WHERE w.id = p_wedding_id AND w.owner_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM public.wedding_members wm
    WHERE wm.wedding_id = p_wedding_id
      AND wm.user_id = auth.uid()
      AND wm.role IN ('owner', 'partner', 'organizer', 'collaborator')
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DO $$ BEGIN
  DROP POLICY IF EXISTS "Members can access budget" ON public.budget_items;
  CREATE POLICY "Members can access budget"
    ON public.budget_items FOR ALL
    USING (public.can_access_wedding_finance(wedding_id))
    WITH CHECK (public.can_access_wedding_finance(wedding_id));

  DROP POLICY IF EXISTS "Members can access milestones" ON public.payment_milestones;
  CREATE POLICY "Members can access milestones"
    ON public.payment_milestones FOR ALL
    USING (
      EXISTS (
        SELECT 1 FROM public.budget_items b
        WHERE b.id = payment_milestones.budget_item_id
          AND public.can_access_wedding_finance(b.wedding_id)
      )
    )
    WITH CHECK (
      EXISTS (
        SELECT 1 FROM public.budget_items b
        WHERE b.id = payment_milestones.budget_item_id
          AND public.can_access_wedding_finance(b.wedding_id)
      )
    );

  DROP POLICY IF EXISTS "Members can access rundowns" ON public.rundown_items;
  DROP POLICY IF EXISTS "Members can view rundowns" ON public.rundown_items;
  DROP POLICY IF EXISTS "Planners can manage rundowns" ON public.rundown_items;
  DROP POLICY IF EXISTS "Planners can insert rundowns" ON public.rundown_items;
  DROP POLICY IF EXISTS "Planners can update rundowns" ON public.rundown_items;
  DROP POLICY IF EXISTS "Planners can delete rundowns" ON public.rundown_items;

  CREATE POLICY "Members can view rundowns"
    ON public.rundown_items FOR SELECT
    USING (public.is_wedding_member(wedding_id));

  CREATE POLICY "Planners can insert rundowns"
    ON public.rundown_items FOR INSERT
    WITH CHECK (public.can_access_wedding_finance(wedding_id));

  CREATE POLICY "Planners can update rundowns"
    ON public.rundown_items FOR UPDATE
    USING (public.can_access_wedding_finance(wedding_id))
    WITH CHECK (public.can_access_wedding_finance(wedding_id));

  CREATE POLICY "Planners can delete rundowns"
    ON public.rundown_items FOR DELETE
    USING (public.can_access_wedding_finance(wedding_id));
END $$;

-- 4. RPC UNDANG ANGGOTA TIM BERDASARKAN EMAIL TERDAFTAR (KHUSUS OWNER)
CREATE OR REPLACE FUNCTION public.invite_wedding_member_by_email(
  p_wedding_id UUID,
  p_email TEXT,
  p_role member_role DEFAULT 'partner'
)
RETURNS JSONB AS $$
DECLARE
  v_clean_email TEXT := lower(trim(COALESCE(p_email, '')));
  v_target_user RECORD;
  v_owner_id UUID;
  v_profile_name TEXT;
  v_avatar_url TEXT;
BEGIN
  IF NOT public.is_wedding_owner(p_wedding_id) THEN
    RAISE EXCEPTION 'Hanya pemilik utama (Owner) yang dapat mengundang atau mengubah anggota tim.'
      USING ERRCODE = '42501';
  END IF;

  IF p_role = 'owner' THEN
    RAISE EXCEPTION 'Peran Owner utama tidak dapat diduplikasi.'
      USING ERRCODE = '22023';
  END IF;

  IF v_clean_email = '' THEN
    RAISE EXCEPTION 'Alamat email wajib diisi.'
      USING ERRCODE = '22023';
  END IF;

  SELECT owner_id INTO v_owner_id FROM public.weddings WHERE id = p_wedding_id;

  SELECT id, email, raw_user_meta_data
  INTO v_target_user
  FROM auth.users
  WHERE lower(email) = v_clean_email
  LIMIT 1;

  IF v_target_user.id IS NULL THEN
    RAISE EXCEPTION 'Akun dengan email % belum terdaftar di RestuKisah. Minta rekan Anda mendaftar terlebih dahulu.', v_clean_email
      USING ERRCODE = 'P0002';
  END IF;

  IF v_target_user.id = v_owner_id THEN
    RAISE EXCEPTION 'Anda sudah menjadi pemilik utama proyek pernikahan ini.'
      USING ERRCODE = '22023';
  END IF;

  v_profile_name := COALESCE(
    NULLIF(trim(v_target_user.raw_user_meta_data->>'full_name'), ''),
    NULLIF(trim(v_target_user.raw_user_meta_data->>'name'), ''),
    NULLIF(split_part(v_target_user.email, '@', 1), ''),
    'Anggota Tim'
  );
  v_avatar_url := NULLIF(
    trim(COALESCE(v_target_user.raw_user_meta_data->>'avatar_url', v_target_user.raw_user_meta_data->>'picture', '')),
    ''
  );

  INSERT INTO public.profiles (id, full_name, avatar_url)
  VALUES (v_target_user.id, v_profile_name, v_avatar_url)
  ON CONFLICT (id) DO NOTHING;

  SELECT full_name, avatar_url INTO v_profile_name, v_avatar_url
  FROM public.profiles
  WHERE id = v_target_user.id;

  INSERT INTO public.wedding_members (wedding_id, user_id, role)
  VALUES (p_wedding_id, v_target_user.id, p_role)
  ON CONFLICT (wedding_id, user_id) DO UPDATE SET role = EXCLUDED.role;

  RETURN jsonb_build_object(
    'user_id', v_target_user.id,
    'role', p_role,
    'full_name', v_profile_name,
    'avatar_url', v_avatar_url
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth;

REVOKE ALL ON FUNCTION public.invite_wedding_member_by_email(UUID, TEXT, member_role) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.invite_wedding_member_by_email(UUID, TEXT, member_role) TO authenticated;

-- 5. RPC UPDATE TARGET PLAFON ANGGARAN (OWNER / PARTNER / ORGANIZER / COLLABORATOR)
CREATE OR REPLACE FUNCTION public.set_wedding_target_budget(
  p_wedding_id UUID,
  p_target_budget NUMERIC
)
RETURNS NUMERIC AS $$
DECLARE
  v_updated NUMERIC;
BEGIN
  IF NOT public.can_access_wedding_finance(p_wedding_id) THEN
    RAISE EXCEPTION 'Anda tidak memiliki izin mengubah plafon anggaran pernikahan ini.'
      USING ERRCODE = '42501';
  END IF;

  IF p_target_budget IS NULL OR p_target_budget < 0 THEN
    RAISE EXCEPTION 'Target anggaran tidak valid.'
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.weddings
  SET target_budget = p_target_budget, updated_at = NOW()
  WHERE id = p_wedding_id
  RETURNING target_budget INTO v_updated;

  RETURN v_updated;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.set_wedding_target_budget(UUID, NUMERIC) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_wedding_target_budget(UUID, NUMERIC) TO authenticated;

-- 6B. RELASI OPSIONAL CHECKLIST_ITEMS -> BUDGET_ITEMS (SINKRONISASI ANGGARAN LANGSUNG)
ALTER TABLE public.checklist_items
  ADD COLUMN IF NOT EXISTS budget_item_id UUID REFERENCES public.budget_items(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_checklist_budget_item_id
  ON public.checklist_items(budget_item_id)
  WHERE budget_item_id IS NOT NULL;

-- 6. STORAGE BUCKET & RLS UNTUK BUKTI KUITANSI PEMBAYARAN VENDOR
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'budget-receipts',
  'budget-receipts',
  false,
  5242880,
  ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DO $$ BEGIN
  DROP POLICY IF EXISTS "Wedding finance members can view receipts" ON storage.objects;
  CREATE POLICY "Wedding finance members can view receipts"
    ON storage.objects FOR SELECT
    TO authenticated
    USING (
      bucket_id = 'budget-receipts'
      AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
      AND public.can_access_wedding_finance(((storage.foldername(name))[1])::uuid)
    );

  DROP POLICY IF EXISTS "Wedding finance members can upload receipts" ON storage.objects;
  CREATE POLICY "Wedding finance members can upload receipts"
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (
      bucket_id = 'budget-receipts'
      AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
      AND public.can_access_wedding_finance(((storage.foldername(name))[1])::uuid)
    );

  DROP POLICY IF EXISTS "Wedding finance members can update receipts" ON storage.objects;
  CREATE POLICY "Wedding finance members can update receipts"
    ON storage.objects FOR UPDATE
    TO authenticated
    USING (
      bucket_id = 'budget-receipts'
      AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
      AND public.can_access_wedding_finance(((storage.foldername(name))[1])::uuid)
    );

  DROP POLICY IF EXISTS "Wedding finance members can delete receipts" ON storage.objects;
  CREATE POLICY "Wedding finance members can delete receipts"
    ON storage.objects FOR DELETE
    TO authenticated
    USING (
      bucket_id = 'budget-receipts'
      AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
      AND public.can_access_wedding_finance(((storage.foldername(name))[1])::uuid)
    );
END $$;
