-- ==============================================================================
-- RESTUKISAH: MIGRATION - CHECKLIST REALTIME, CO-MEMBER PROFILES & RBAC
-- Jalankan file ini di Supabase SQL Editor setelah schema.sql dan migrasi
-- sebelumnya. Aman dijalankan berulang kali (idempotent).
-- ==============================================================================

-- 1. AKTIFKAN SUPABASE REALTIME UNTUK CHECKLIST_ITEMS & WEDDING_MEMBERS
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'checklist_items'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.checklist_items;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'wedding_members'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.wedding_members;
  END IF;
END $$;

-- 2. TRIGGER UPDATED_AT OTOMATIS UNTUK CHECKLIST_ITEMS
CREATE OR REPLACE FUNCTION public.touch_checklist_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS on_checklist_item_updated ON public.checklist_items;
CREATE TRIGGER on_checklist_item_updated
  BEFORE UPDATE ON public.checklist_items
  FOR EACH ROW EXECUTE FUNCTION public.touch_checklist_updated_at();

-- 3. IZINKAN ANGGOTA PERNIKAHAN YANG SAMA MELIHAT PROFIL REKAN (UNTUK PENUGASAN PIC)
CREATE OR REPLACE FUNCTION public.shares_wedding_with(p_other_user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;

  IF auth.uid() = p_other_user_id THEN
    RETURN true;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.weddings w
    WHERE (w.owner_id = auth.uid() AND (
      w.owner_id = p_other_user_id
      OR EXISTS (
        SELECT 1 FROM public.wedding_members wm
        WHERE wm.wedding_id = w.id AND wm.user_id = p_other_user_id
      )
    ))
    OR (w.owner_id = p_other_user_id AND EXISTS (
      SELECT 1 FROM public.wedding_members wm
      WHERE wm.wedding_id = w.id AND wm.user_id = auth.uid()
    ))
  ) OR EXISTS (
    SELECT 1
    FROM public.wedding_members wm1
    JOIN public.wedding_members wm2 ON wm1.wedding_id = wm2.wedding_id
    WHERE wm1.user_id = auth.uid()
      AND wm2.user_id = p_other_user_id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DO $$ BEGIN
  DROP POLICY IF EXISTS "Wedding co-members can view profiles" ON public.profiles;
  CREATE POLICY "Wedding co-members can view profiles"
    ON public.profiles FOR SELECT
    USING (public.shares_wedding_with(id));
END $$;

-- 4. RBAC CHECKLIST: RECEPTIONIST HANYA READ-ONLY, PERENCANA BISA KELOLA PENUH
CREATE OR REPLACE FUNCTION public.can_manage_wedding_planning(p_wedding_id UUID)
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
  DROP POLICY IF EXISTS "Members can access checklists" ON public.checklist_items;
  DROP POLICY IF EXISTS "Members can view checklists" ON public.checklist_items;
  DROP POLICY IF EXISTS "Planners can insert checklists" ON public.checklist_items;
  DROP POLICY IF EXISTS "Planners can update checklists" ON public.checklist_items;
  DROP POLICY IF EXISTS "Planners can delete checklists" ON public.checklist_items;

  CREATE POLICY "Members can view checklists"
    ON public.checklist_items FOR SELECT
    USING (public.is_wedding_member(wedding_id));

  CREATE POLICY "Planners can insert checklists"
    ON public.checklist_items FOR INSERT
    WITH CHECK (public.can_manage_wedding_planning(wedding_id));

  CREATE POLICY "Planners can update checklists"
    ON public.checklist_items FOR UPDATE
    USING (public.can_manage_wedding_planning(wedding_id))
    WITH CHECK (public.can_manage_wedding_planning(wedding_id));

  CREATE POLICY "Planners can delete checklists"
    ON public.checklist_items FOR DELETE
    USING (public.can_manage_wedding_planning(wedding_id));
END $$;

-- 5. INDEX TAMBAHAN UNTUK PENGURUTAN & PENUGASAN PIC
CREATE INDEX IF NOT EXISTS idx_checklist_assigned_to
  ON public.checklist_items(assigned_to)
  WHERE assigned_to IS NOT NULL;
