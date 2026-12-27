-- Roles are reference data, not demo data.
INSERT INTO roles (key, label) VALUES
  ('customer', 'Customer'), ('restaurant', 'Restaurant partner'),
  ('delivery', 'Delivery partner'), ('admin', 'Administrator')
ON CONFLICT DO NOTHING;
--> statement-breakpoint
-- Supabase ships these roles; embedded Postgres does not.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
END $$;
--> statement-breakpoint
CREATE SCHEMA IF NOT EXISTS app;
--> statement-breakpoint
-- Same claim Supabase's auth.uid() reads, so policies work with a Supabase-signed JWT.
CREATE OR REPLACE FUNCTION app.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT nullif(nullif(current_setting('request.jwt.claims', true), '')::json ->> 'sub', '')::uuid
$$;
--> statement-breakpoint
-- SECURITY DEFINER avoids policies recursing into each other's tables.
CREATE OR REPLACE FUNCTION app.is_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM users WHERE id = app.uid() AND role = 'admin' AND status = 'active')
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app.is_staff(rid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM restaurant_staff WHERE restaurant_id = rid AND user_id = app.uid())
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app.can_see_order(oid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT app.is_admin() OR EXISTS (
    SELECT 1 FROM orders o WHERE o.id = oid AND (
      o.user_id = app.uid()
      OR EXISTS (SELECT 1 FROM restaurant_staff s WHERE s.restaurant_id = o.restaurant_id AND s.user_id = app.uid())
      OR EXISTS (SELECT 1 FROM delivery_assignments a WHERE a.order_id = o.id AND a.partner_id = app.uid() AND a.status NOT IN ('declined','cancelled'))))
$$;
--> statement-breakpoint
GRANT USAGE ON SCHEMA public, app TO anon, authenticated;
--> statement-breakpoint
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA app TO anon, authenticated;
--> statement-breakpoint
-- Deny by default on every table; the policies below re-open specific rows.
DO $$ DECLARE t text; BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
  END LOOP;
END $$;
--> statement-breakpoint
-- Public catalogue
GRANT SELECT ON restaurants, menu_categories, menu_items, customization_groups, customization_options, surplus_offers, reviews TO anon, authenticated;
--> statement-breakpoint
CREATE POLICY restaurants_read ON restaurants FOR SELECT USING (status = 'approved' OR app.is_staff(id) OR app.is_admin());
--> statement-breakpoint
CREATE POLICY categories_read ON menu_categories FOR SELECT USING (true);
--> statement-breakpoint
CREATE POLICY items_read ON menu_items FOR SELECT USING (NOT is_archived OR app.is_staff(restaurant_id));
--> statement-breakpoint
CREATE POLICY groups_read ON customization_groups FOR SELECT USING (true);
--> statement-breakpoint
CREATE POLICY options_read ON customization_options FOR SELECT USING (true);
--> statement-breakpoint
CREATE POLICY surplus_read ON surplus_offers FOR SELECT USING (is_active);
--> statement-breakpoint
CREATE POLICY reviews_read ON reviews FOR SELECT USING (true);
--> statement-breakpoint
-- A person's own rows. Writes that involve money or stock are server-only: no policy, no grant.
GRANT SELECT, INSERT, UPDATE, DELETE ON addresses, favorites, dietary_preferences TO authenticated;
--> statement-breakpoint
CREATE POLICY addresses_own ON addresses FOR ALL TO authenticated USING (user_id = app.uid()) WITH CHECK (user_id = app.uid());
--> statement-breakpoint
CREATE POLICY favorites_own ON favorites FOR ALL TO authenticated USING (user_id = app.uid()) WITH CHECK (user_id = app.uid());
--> statement-breakpoint
CREATE POLICY diet_own ON dietary_preferences FOR ALL TO authenticated USING (user_id = app.uid()) WITH CHECK (user_id = app.uid());
--> statement-breakpoint
GRANT SELECT ON profiles, notifications, carts, cart_items, orders, order_items, order_status_history, payments, delivery_assignments, delivery_partners, restaurant_staff, inventory, mealmate_messages TO authenticated;
--> statement-breakpoint
CREATE POLICY profiles_own ON profiles FOR SELECT TO authenticated USING (user_id = app.uid() OR app.is_admin());
--> statement-breakpoint
CREATE POLICY notifications_own ON notifications FOR SELECT TO authenticated USING (user_id = app.uid());
--> statement-breakpoint
CREATE POLICY carts_own ON carts FOR SELECT TO authenticated USING (user_id = app.uid());
--> statement-breakpoint
CREATE POLICY cart_items_own ON cart_items FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM carts c WHERE c.id = cart_id AND c.user_id = app.uid()));
--> statement-breakpoint
CREATE POLICY orders_visible ON orders FOR SELECT TO authenticated USING (app.can_see_order(id));
--> statement-breakpoint
CREATE POLICY order_items_visible ON order_items FOR SELECT TO authenticated USING (app.can_see_order(order_id));
--> statement-breakpoint
CREATE POLICY order_history_visible ON order_status_history FOR SELECT TO authenticated USING (app.can_see_order(order_id));
--> statement-breakpoint
CREATE POLICY payments_own ON payments FOR SELECT TO authenticated USING (app.is_admin() OR EXISTS (SELECT 1 FROM orders o WHERE o.id = order_id AND o.user_id = app.uid()));
--> statement-breakpoint
CREATE POLICY assignments_visible ON delivery_assignments FOR SELECT TO authenticated USING (partner_id = app.uid() OR app.is_admin());
--> statement-breakpoint
CREATE POLICY partners_self ON delivery_partners FOR SELECT TO authenticated USING (user_id = app.uid() OR app.is_admin());
--> statement-breakpoint
CREATE POLICY staff_self ON restaurant_staff FOR SELECT TO authenticated USING (user_id = app.uid() OR app.is_admin());
--> statement-breakpoint
CREATE POLICY inventory_staff ON inventory FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM menu_items m WHERE m.id = menu_item_id AND app.is_staff(m.restaurant_id)));
--> statement-breakpoint
CREATE POLICY mealmate_own ON mealmate_messages FOR SELECT TO authenticated USING (user_id = app.uid());
