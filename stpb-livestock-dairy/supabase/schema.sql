-- =============================================================================
-- S.T.P.B Livestock & Dairy Farm — Production Supabase PostgreSQL Schema (v2)
-- Includes: Organizations, Staff/Cashiers, Products, Breeding/Slaughter/Milk/Cheese,
-- Expiration Batches, Suppliers & Purchase Orders, OTC POS & Online Orders
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Organizations (Multi-tenant Workspace / Branch Isolation)
CREATE TABLE IF NOT EXISTS public.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'PHP',
  expiry_warning_days INTEGER NOT NULL DEFAULT 3,
  farm_location TEXT DEFAULT '',
  settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Staff & Cashier Profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'Cashier' CHECK (role IN ('Organization Admin', 'Cashier', 'Farm Manager', 'Cold-Chain Officer', 'Veterinary Tech')),
  email TEXT NOT NULL,
  phone TEXT DEFAULT '',
  pos_pin TEXT DEFAULT '1234',
  avatar_url TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, email)
);

-- 3. Products Catalog (Meat, Poultry, Dairy)
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('meat', 'poultry', 'dairy')),
  unit TEXT NOT NULL DEFAULT 'kg',
  unit_price NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
  cost_price NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
  default_shelf_life_days INTEGER NOT NULL DEFAULT 7 CHECK (default_shelf_life_days > 0),
  storage_zone TEXT NOT NULL DEFAULT 'Cold Room A (Chiller)',
  reorder_level NUMERIC(12, 2) NOT NULL DEFAULT 15,
  image_url TEXT,
  image_path TEXT,
  description TEXT DEFAULT '',
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, sku)
);

-- 4. Breeding & Growing Animal Production Batches
CREATE TABLE IF NOT EXISTS public.animal_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  batch_code TEXT NOT NULL,
  name TEXT NOT NULL,
  species TEXT NOT NULL CHECK (species IN ('cattle_dairy', 'cattle_beef', 'swine', 'poultry_broiler', 'poultry_layer', 'goat')),
  breed TEXT NOT NULL DEFAULT '',
  stage TEXT NOT NULL CHECK (stage IN ('breeding', 'gestation_incubation', 'growing', 'lactating_laying', 'ready_for_harvest', 'harvested', 'archived')),
  headcount INTEGER NOT NULL CHECK (headcount >= 0),
  mortality_count INTEGER NOT NULL DEFAULT 0 CHECK (mortality_count >= 0),
  avg_weight_kg NUMERIC(10, 2) NOT NULL DEFAULT 0,
  daily_yield_qty NUMERIC(10, 2) NOT NULL DEFAULT 0,
  daily_yield_unit TEXT DEFAULT '',
  enclosure TEXT NOT NULL DEFAULT 'Barn A',
  breeding_date DATE,
  expected_event_date DATE,
  sire_dam_info TEXT DEFAULT '',
  health_status TEXT NOT NULL DEFAULT 'healthy' CHECK (health_status IN ('healthy', 'observation', 'treatment')),
  last_vaccinated_at DATE,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, batch_code)
);

-- 5. Production Logs (Breeding, Slaughter/Dressing, Milking, Cheese Making, Egg Collection, Weight, Health)
CREATE TABLE IF NOT EXISTS public.production_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  animal_batch_id UUID NOT NULL REFERENCES public.animal_batches(id) ON DELETE CASCADE,
  log_date DATE NOT NULL DEFAULT CURRENT_DATE,
  log_type TEXT NOT NULL CHECK (log_type IN ('milk_yield', 'cheese_making', 'egg_yield', 'slaughter_harvest', 'weight_check', 'feed_log', 'health_check')),
  quantity NUMERIC(12, 2) NOT NULL DEFAULT 0,
  unit TEXT DEFAULT '',
  feed_kg NUMERIC(10, 2) DEFAULT 0,
  avg_weight_kg NUMERIC(10, 2),
  notes TEXT DEFAULT '',
  recorded_by TEXT DEFAULT 'Janna P. Pa-iman',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Suppliers & Admin Purchase Orders
CREATE TABLE IF NOT EXISTS public.suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  supplier_type TEXT NOT NULL DEFAULT 'Livestock & Feed',
  contact_person TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  email TEXT DEFAULT '',
  address TEXT DEFAULT '',
  lead_time_days INTEGER NOT NULL DEFAULT 2,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.purchase_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  po_number TEXT NOT NULL,
  supplier_id UUID REFERENCES public.suppliers(id) ON DELETE SET NULL,
  supplier_name TEXT NOT NULL,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  item_name TEXT NOT NULL,
  quantity NUMERIC(12, 2) NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL DEFAULT 'kg',
  unit_cost NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_cost NUMERIC(12, 2) NOT NULL DEFAULT 0,
  expected_date DATE,
  status TEXT NOT NULL DEFAULT 'Ordered' CHECK (status IN ('Draft', 'Ordered', 'In Transit', 'Received', 'Cancelled')),
  notes TEXT DEFAULT '',
  ordered_by TEXT DEFAULT 'Janna P. Pa-iman',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, po_number)
);

-- 7. Product Batches / Lots (Per-Batch Expiration, Origin Traceability & FEFO Inventory)
CREATE TABLE IF NOT EXISTS public.product_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  source_animal_batch_id UUID REFERENCES public.animal_batches(id) ON DELETE SET NULL,
  source_po_id UUID REFERENCES public.purchase_orders(id) ON DELETE SET NULL,
  origin_type TEXT NOT NULL DEFAULT 'farm_production' CHECK (origin_type IN ('slaughter_processing', 'dairy_milking', 'cheese_production', 'egg_collection', 'supplier_purchase', 'farm_production')),
  origin_label TEXT DEFAULT '',
  batch_code TEXT NOT NULL,
  production_date DATE NOT NULL DEFAULT CURRENT_DATE,
  expiration_date DATE NOT NULL,
  initial_qty NUMERIC(12, 2) NOT NULL CHECK (initial_qty >= 0),
  remaining_qty NUMERIC(12, 2) NOT NULL CHECK (remaining_qty >= 0),
  storage_zone TEXT NOT NULL DEFAULT 'Cold Room A (Chiller)',
  markdown_price NUMERIC(12, 2),
  status TEXT NOT NULL DEFAULT 'fresh' CHECK (status IN ('fresh', 'expiring_soon', 'expired', 'quarantined', 'depleted', 'disposed')),
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, batch_code)
);

-- 8. Customers
CREATE TABLE IF NOT EXISTS public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  customer_type TEXT NOT NULL DEFAULT 'Wholesale' CHECK (customer_type IN ('Wholesale', 'Retail', 'Restaurant', 'Supermarket', 'Distributor', 'Online Buyer')),
  contact_person TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  email TEXT DEFAULT '',
  address TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Sales Orders (Supports Over-the-Counter POS vs Online Delivery vs Online Pick-Up Later)
CREATE TABLE IF NOT EXISTS public.sales_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  invoice_number TEXT NOT NULL,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  order_channel TEXT NOT NULL DEFAULT 'over_the_counter' CHECK (order_channel IN ('over_the_counter', 'online')),
  fulfillment_type TEXT NOT NULL DEFAULT 'counter_immediate' CHECK (fulfillment_type IN ('counter_immediate', 'delivery', 'pickup_later')),
  delivery_address TEXT DEFAULT '',
  pickup_schedule TEXT DEFAULT '',
  delivery_fee NUMERIC(12, 2) NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'Cash',
  amount_tendered NUMERIC(12, 2) DEFAULT 0,
  change_due NUMERIC(12, 2) DEFAULT 0,
  subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0,
  discount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  payment_status TEXT NOT NULL DEFAULT 'Paid' CHECK (payment_status IN ('Paid', 'Pending', 'Partial')),
  status TEXT NOT NULL DEFAULT 'Completed' CHECK (status IN ('Completed', 'Pending Verification', 'Packing', 'Ready for Pickup', 'Out for Delivery', 'Processing', 'Cancelled')),
  cashier_name TEXT DEFAULT 'Janna P. Pa-iman',
  notes TEXT DEFAULT '',
  sold_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, invoice_number)
);

CREATE TABLE IF NOT EXISTS public.sales_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.sales_orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  batch_id UUID REFERENCES public.product_batches(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  quantity NUMERIC(12, 2) NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
  line_total NUMERIC(12, 2) NOT NULL CHECK (line_total >= 0)
);

-- 10. Cold-Chain Monitoring Zones
CREATE TABLE IF NOT EXISTS public.cold_storage_zones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  zone_name TEXT NOT NULL,
  target_temp_c NUMERIC(5, 2) NOT NULL,
  current_temp_c NUMERIC(5, 2) NOT NULL,
  humidity_pct NUMERIC(5, 2) NOT NULL DEFAULT 80,
  status TEXT NOT NULL DEFAULT 'optimal' CHECK (status IN ('optimal', 'warning', 'critical')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Breeding & Artificial Insemination / Hatching Records (v3)
CREATE TABLE IF NOT EXISTS public.breeding_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  animal_batch_id UUID NOT NULL REFERENCES public.animal_batches(id) ON DELETE CASCADE,
  breeding_date DATE NOT NULL DEFAULT CURRENT_DATE,
  method TEXT NOT NULL DEFAULT 'Natural Mating' CHECK (method IN ('Natural Mating', 'Artificial Insemination', 'Hatchery Incubation', 'Embryo Transfer')),
  sire_info TEXT DEFAULT '',
  dam_count INTEGER NOT NULL DEFAULT 1,
  expected_birth_date DATE,
  actual_offspring_count INTEGER DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'confirmed_pregnant', 'completed', 'failed')),
  notes TEXT DEFAULT '',
  recorded_by TEXT DEFAULT 'Janna P. Pa-iman',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Animal Health, Vaccination & Biosecurity Records (v3)
CREATE TABLE IF NOT EXISTS public.animal_health_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  animal_batch_id UUID NOT NULL REFERENCES public.animal_batches(id) ON DELETE CASCADE,
  record_date DATE NOT NULL DEFAULT CURRENT_DATE,
  record_type TEXT NOT NULL DEFAULT 'Vaccination' CHECK (record_type IN ('Vaccination', 'Deworming', 'Treatment', 'Biosecurity Check', 'Mortality Audit')),
  treatment_name TEXT NOT NULL,
  dosage TEXT DEFAULT '',
  withdrawal_days INTEGER NOT NULL DEFAULT 0,
  next_due_date DATE,
  administered_by TEXT DEFAULT 'Dr. Elena Santos, DVM',
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Purchase Order Line Items (Multi-item Supplier POs) (v3)
CREATE TABLE IF NOT EXISTS public.purchase_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  purchase_order_id UUID NOT NULL REFERENCES public.purchase_orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  item_name TEXT NOT NULL,
  quantity NUMERIC(12, 2) NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL DEFAULT 'kg',
  unit_cost NUMERIC(12, 2) NOT NULL DEFAULT 0,
  line_total NUMERIC(12, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Inventory Movements & Spoilage Audit Ledger (v3)
CREATE TABLE IF NOT EXISTS public.inventory_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  batch_id UUID REFERENCES public.product_batches(id) ON DELETE SET NULL,
  movement_type TEXT NOT NULL CHECK (movement_type IN ('production_in', 'po_receive', 'sale_out', 'online_out', 'spoilage_dispose', 'adjustment')),
  qty_change NUMERIC(12, 2) NOT NULL,
  reference_code TEXT DEFAULT '',
  reason TEXT DEFAULT '',
  performed_by TEXT DEFAULT 'Janna P. Pa-iman',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. Cold-Chain Temperature & Humidity History Logs (v3)
CREATE TABLE IF NOT EXISTS public.cold_chain_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  zone_id UUID NOT NULL REFERENCES public.cold_storage_zones(id) ON DELETE CASCADE,
  zone_name TEXT NOT NULL,
  recorded_temp_c NUMERIC(5, 2) NOT NULL,
  humidity_pct NUMERIC(5, 2) NOT NULL DEFAULT 80,
  status TEXT NOT NULL DEFAULT 'optimal' CHECK (status IN ('optimal', 'warning', 'critical')),
  recorded_by TEXT DEFAULT 'Teresita Mendoza',
  notes TEXT DEFAULT '',
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. Cashier OTC POS Shifts (v3)
CREATE TABLE IF NOT EXISTS public.pos_shifts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  shift_code TEXT NOT NULL,
  cashier_name TEXT NOT NULL,
  opening_cash NUMERIC(12, 2) NOT NULL DEFAULT 0,
  closing_cash NUMERIC(12, 2),
  tickets_count INTEGER NOT NULL DEFAULT 0,
  total_sales NUMERIC(12, 2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at TIMESTAMPTZ,
  notes TEXT DEFAULT ''
);

-- 17. Online Delivery Dispatch & Cold-Dock Pickup Handoff (v3)
CREATE TABLE IF NOT EXISTS public.order_fulfillments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  order_id UUID NOT NULL UNIQUE REFERENCES public.sales_orders(id) ON DELETE CASCADE,
  fulfillment_type TEXT NOT NULL CHECK (fulfillment_type IN ('delivery', 'pickup_later')),
  driver_or_dock TEXT DEFAULT 'Cold-Van #1',
  dispatch_status TEXT NOT NULL DEFAULT 'Scheduled' CHECK (dispatch_status IN ('Scheduled', 'Packing', 'Dispatched', 'Ready at Dock', 'Delivered', 'Picked Up', 'Cancelled')),
  scheduled_at TEXT DEFAULT '',
  completed_at TIMESTAMPTZ,
  notes TEXT DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_org_archived ON public.products(organization_id, is_archived, category);
CREATE INDEX IF NOT EXISTS idx_batches_org_expiry ON public.product_batches(organization_id, expiration_date, status);
CREATE INDEX IF NOT EXISTS idx_sales_channel ON public.sales_orders(organization_id, order_channel, fulfillment_type, sold_at DESC);
CREATE INDEX IF NOT EXISTS idx_po_org_status ON public.purchase_orders(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_breeding_batch ON public.breeding_records(organization_id, animal_batch_id, breeding_date DESC);
CREATE INDEX IF NOT EXISTS idx_health_batch ON public.animal_health_records(organization_id, animal_batch_id, record_date DESC);
CREATE INDEX IF NOT EXISTS idx_po_items_po ON public.purchase_order_items(purchase_order_id);
CREATE INDEX IF NOT EXISTS idx_inv_movements_org ON public.inventory_movements(organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cold_logs_zone ON public.cold_chain_logs(organization_id, zone_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_pos_shifts_org ON public.pos_shifts(organization_id, opened_at DESC);
CREATE INDEX IF NOT EXISTS idx_fulfillments_order ON public.order_fulfillments(organization_id, order_id);

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_organizations_updated ON public.organizations;
CREATE TRIGGER trg_organizations_updated BEFORE UPDATE ON public.organizations FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_profiles_updated ON public.profiles;
CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_products_updated ON public.products;
CREATE TRIGGER trg_products_updated BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_product_batches_updated ON public.product_batches;
CREATE TRIGGER trg_product_batches_updated BEFORE UPDATE ON public.product_batches FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_animal_batches_updated ON public.animal_batches;
CREATE TRIGGER trg_animal_batches_updated BEFORE UPDATE ON public.animal_batches FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_suppliers_updated ON public.suppliers;
CREATE TRIGGER trg_suppliers_updated BEFORE UPDATE ON public.suppliers FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_purchase_orders_updated ON public.purchase_orders;
CREATE TRIGGER trg_purchase_orders_updated BEFORE UPDATE ON public.purchase_orders FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.current_user_org_id()
RETURNS UUID AS $$
  SELECT COALESCE(
    (SELECT organization_id FROM public.profiles WHERE auth_user_id = auth.uid() LIMIT 1),
    (SELECT organization_id FROM public.profiles WHERE LOWER(email) = LOWER(auth.jwt() ->> 'email') LIMIT 1),
    (SELECT organization_id FROM public.customers WHERE LOWER(email) = LOWER(auth.jwt() ->> 'email') LIMIT 1)
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Automatically link Supabase Auth users to existing S.T.P.B staff profiles on signup/creation
CREATE OR REPLACE FUNCTION public.handle_auth_user_link()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.profiles
     SET auth_user_id = NEW.id
   WHERE LOWER(email) = LOWER(NEW.email)
     AND auth_user_id IS NULL;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created_link_profile ON auth.users;
CREATE TRIGGER on_auth_user_created_link_profile
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_auth_user_link();

-- Default S.T.P.B Workspace & Primary Admin Row (prevents FK errors on first sync)
INSERT INTO public.organizations (id, slug, name, currency, expiry_warning_days, farm_location)
VALUES (
  '11111111-1111-4111-8111-111111111111',
  'stpb-livestock-dairy',
  'S.T.P.B Livestock & Dairy Farm',
  'PHP',
  3,
  'Bukidnon & Davao Agro-Industrial Zone'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.profiles (id, organization_id, full_name, role, email, phone, pos_pin, avatar_url, status)
VALUES (
  '22222222-2222-4222-8222-222222222222',
  '11111111-1111-4111-8111-111111111111',
  'Janna P. Pa-iman',
  'Organization Admin',
  'janna.paiman@stpb-farm.ph',
  '+63 917 555 0148',
  '1001',
  'assets/images/janna-paiman.jpg',
  'active'
)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.animal_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.production_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cold_storage_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.breeding_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.animal_health_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cold_chain_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_fulfillments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "org_member_read_org" ON public.organizations;
CREATE POLICY "org_member_read_org" ON public.organizations FOR SELECT USING (id = public.current_user_org_id() OR auth.role() = 'authenticated');
DROP POLICY IF EXISTS "org_member_update_org" ON public.organizations;
CREATE POLICY "org_member_update_org" ON public.organizations FOR UPDATE USING (id = public.current_user_org_id());
DROP POLICY IF EXISTS "org_member_profiles" ON public.profiles;
CREATE POLICY "org_member_profiles" ON public.profiles FOR ALL USING (organization_id = public.current_user_org_id());
DROP POLICY IF EXISTS "org_member_products" ON public.products;
CREATE POLICY "org_member_products" ON public.products FOR ALL USING (organization_id = public.current_user_org_id());
DROP POLICY IF EXISTS "authenticated_read_store_products" ON public.products;
CREATE POLICY "authenticated_read_store_products" ON public.products FOR SELECT USING (auth.role() = 'authenticated' AND is_archived = FALSE);
DROP POLICY IF EXISTS "org_member_product_batches" ON public.product_batches;
CREATE POLICY "org_member_product_batches" ON public.product_batches FOR ALL USING (organization_id = public.current_user_org_id());
DROP POLICY IF EXISTS "authenticated_read_store_batches" ON public.product_batches;
CREATE POLICY "authenticated_read_store_batches" ON public.product_batches FOR SELECT USING (auth.role() = 'authenticated');
DROP POLICY IF EXISTS "authenticated_deduct_store_batches" ON public.product_batches;
CREATE POLICY "authenticated_deduct_store_batches" ON public.product_batches FOR UPDATE USING (auth.role() = 'authenticated');
DROP POLICY IF EXISTS "org_member_animal_batches" ON public.animal_batches;
CREATE POLICY "org_member_animal_batches" ON public.animal_batches FOR ALL USING (organization_id = public.current_user_org_id());
DROP POLICY IF EXISTS "org_member_production_logs" ON public.production_logs;
CREATE POLICY "org_member_production_logs" ON public.production_logs FOR ALL USING (organization_id = public.current_user_org_id());
DROP POLICY IF EXISTS "org_member_suppliers" ON public.suppliers;
CREATE POLICY "org_member_suppliers" ON public.suppliers FOR ALL USING (organization_id = public.current_user_org_id());
DROP POLICY IF EXISTS "org_member_purchase_orders" ON public.purchase_orders;
CREATE POLICY "org_member_purchase_orders" ON public.purchase_orders FOR ALL USING (organization_id = public.current_user_org_id());
DROP POLICY IF EXISTS "org_member_customers" ON public.customers;
CREATE POLICY "org_member_customers" ON public.customers FOR ALL USING (organization_id = public.current_user_org_id());
DROP POLICY IF EXISTS "self_customer_signup_insert" ON public.customers;
CREATE POLICY "self_customer_signup_insert" ON public.customers FOR INSERT WITH CHECK (
  auth.role() = 'authenticated' AND LOWER(email) = LOWER(auth.jwt() ->> 'email')
);
DROP POLICY IF EXISTS "self_customer_read_update_own" ON public.customers;
CREATE POLICY "self_customer_read_update_own" ON public.customers FOR SELECT USING (
  auth.role() = 'authenticated' AND LOWER(email) = LOWER(auth.jwt() ->> 'email')
);
DROP POLICY IF EXISTS "self_customer_update_own" ON public.customers;
CREATE POLICY "self_customer_update_own" ON public.customers FOR UPDATE USING (
  auth.role() = 'authenticated' AND LOWER(email) = LOWER(auth.jwt() ->> 'email')
);
DROP POLICY IF EXISTS "org_member_sales_orders" ON public.sales_orders;
CREATE POLICY "org_member_sales_orders" ON public.sales_orders FOR ALL USING (organization_id = public.current_user_org_id());
DROP POLICY IF EXISTS "customer_place_online_order" ON public.sales_orders;
CREATE POLICY "customer_place_online_order" ON public.sales_orders FOR INSERT WITH CHECK (
  auth.role() = 'authenticated' AND order_channel = 'online'
);
DROP POLICY IF EXISTS "customer_read_online_orders" ON public.sales_orders;
CREATE POLICY "customer_read_online_orders" ON public.sales_orders FOR SELECT USING (
  organization_id = public.current_user_org_id() OR (auth.role() = 'authenticated' AND order_channel = 'online')
);
DROP POLICY IF EXISTS "org_member_cold_zones" ON public.cold_storage_zones;
CREATE POLICY "org_member_cold_zones" ON public.cold_storage_zones FOR ALL USING (organization_id = public.current_user_org_id());
DROP POLICY IF EXISTS "org_member_sales_items" ON public.sales_order_items;
CREATE POLICY "org_member_sales_items" ON public.sales_order_items FOR ALL USING (
  EXISTS (SELECT 1 FROM public.sales_orders o WHERE o.id = sales_order_items.order_id AND o.organization_id = public.current_user_org_id())
);
DROP POLICY IF EXISTS "customer_insert_online_order_items" ON public.sales_order_items;
CREATE POLICY "customer_insert_online_order_items" ON public.sales_order_items FOR INSERT WITH CHECK (
  auth.role() = 'authenticated'
);
DROP POLICY IF EXISTS "customer_read_online_order_items" ON public.sales_order_items;
CREATE POLICY "customer_read_online_order_items" ON public.sales_order_items FOR SELECT USING (
  auth.role() = 'authenticated'
);
DROP POLICY IF EXISTS "org_member_breeding_records" ON public.breeding_records;
CREATE POLICY "org_member_breeding_records" ON public.breeding_records FOR ALL USING (organization_id = public.current_user_org_id());
DROP POLICY IF EXISTS "org_member_animal_health_records" ON public.animal_health_records;
CREATE POLICY "org_member_animal_health_records" ON public.animal_health_records FOR ALL USING (organization_id = public.current_user_org_id());
DROP POLICY IF EXISTS "org_member_po_items" ON public.purchase_order_items;
CREATE POLICY "org_member_po_items" ON public.purchase_order_items FOR ALL USING (organization_id = public.current_user_org_id());
DROP POLICY IF EXISTS "org_member_inv_movements" ON public.inventory_movements;
CREATE POLICY "org_member_inv_movements" ON public.inventory_movements FOR ALL USING (organization_id = public.current_user_org_id());
DROP POLICY IF EXISTS "customer_log_online_inv_movement" ON public.inventory_movements;
CREATE POLICY "customer_log_online_inv_movement" ON public.inventory_movements FOR INSERT WITH CHECK (
  auth.role() = 'authenticated' AND movement_type = 'online_out'
);
DROP POLICY IF EXISTS "org_member_cold_chain_logs" ON public.cold_chain_logs;
CREATE POLICY "org_member_cold_chain_logs" ON public.cold_chain_logs FOR ALL USING (organization_id = public.current_user_org_id());
DROP POLICY IF EXISTS "org_member_pos_shifts" ON public.pos_shifts;
CREATE POLICY "org_member_pos_shifts" ON public.pos_shifts FOR ALL USING (organization_id = public.current_user_org_id());
DROP POLICY IF EXISTS "org_member_order_fulfillments" ON public.order_fulfillments;
CREATE POLICY "org_member_order_fulfillments" ON public.order_fulfillments FOR ALL USING (organization_id = public.current_user_org_id());
DROP POLICY IF EXISTS "customer_create_online_fulfillment" ON public.order_fulfillments;
CREATE POLICY "customer_create_online_fulfillment" ON public.order_fulfillments FOR INSERT WITH CHECK (
  auth.role() = 'authenticated'
);
DROP POLICY IF EXISTS "customer_read_online_fulfillment" ON public.order_fulfillments;
CREATE POLICY "customer_read_online_fulfillment" ON public.order_fulfillments FOR SELECT USING (
  organization_id = public.current_user_org_id() OR auth.role() = 'authenticated'
);

INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read product images" ON storage.objects FOR SELECT USING (bucket_id = 'product-images');
CREATE POLICY "Authenticated upload product images" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'product-images' AND auth.role() = 'authenticated');
CREATE POLICY "Authenticated update product images" ON storage.objects FOR UPDATE USING (bucket_id = 'product-images' AND auth.role() = 'authenticated');
CREATE POLICY "Authenticated delete product images" ON storage.objects FOR DELETE USING (bucket_id = 'product-images' AND auth.role() = 'authenticated');
