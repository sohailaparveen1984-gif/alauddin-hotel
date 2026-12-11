-- 002_rls_policies.sql
-- Strict Row Level Security (RLS) policies for Noor Mahal

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_activity_logs ENABLE ROW LEVEL SECURITY;

-- Authoritative server-side role verification helper
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

-- PROFILES: users can only read their own profile; never self-promote role
CREATE POLICY "profiles_select_own_or_admin"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (id = auth.uid() OR public.is_admin());

CREATE POLICY "profiles_admin_manage"
  ON public.profiles FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- MENU CATEGORIES: public reads active categories; admins manage all
CREATE POLICY "categories_public_read_active"
  ON public.menu_categories FOR SELECT
  TO anon, authenticated
  USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "categories_admin_insert"
  ON public.menu_categories FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "categories_admin_update"
  ON public.menu_categories FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "categories_admin_delete"
  ON public.menu_categories FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- MENU ITEMS: public reads available items in active categories; admins manage all
CREATE POLICY "menu_items_public_read_available"
  ON public.menu_items FOR SELECT
  TO anon, authenticated
  USING (
    public.is_admin()
    OR (
      is_available = TRUE
      AND EXISTS (
        SELECT 1 FROM public.menu_categories c
        WHERE c.id = category_id AND c.is_active = TRUE
      )
    )
  );

CREATE POLICY "menu_items_admin_insert"
  ON public.menu_items FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "menu_items_admin_update"
  ON public.menu_items FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "menu_items_admin_delete"
  ON public.menu_items FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- RESERVATIONS: ZERO public SELECT/UPDATE/DELETE; controlled INSERT only with status = 'pending'
CREATE POLICY "reservations_public_controlled_insert"
  ON public.reservations FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    status = 'pending'
    AND guest_count BETWEEN 1 AND 20
    AND reservation_date >= CURRENT_DATE
  );

CREATE POLICY "reservations_admin_select"
  ON public.reservations FOR SELECT
  TO authenticated
  USING (public.is_admin());

CREATE POLICY "reservations_admin_update"
  ON public.reservations FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "reservations_admin_delete"
  ON public.reservations FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- RESTAURANT SETTINGS: public read; admin-only update
CREATE POLICY "settings_public_read"
  ON public.restaurant_settings FOR SELECT
  TO anon, authenticated
  USING (TRUE);

CREATE POLICY "settings_admin_update"
  ON public.restaurant_settings FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ADMIN ACTIVITY LOGS: strictly admin-only
CREATE POLICY "activity_logs_admin_select"
  ON public.admin_activity_logs FOR SELECT
  TO authenticated
  USING (public.is_admin());

CREATE POLICY "activity_logs_admin_insert"
  ON public.admin_activity_logs FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin() AND admin_id = auth.uid());
