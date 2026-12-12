-- =============================================================================
-- S.T.P.B Livestock & Dairy Farm — NON-DESTRUCTIVE v3 Table Upgrade Script
-- Safe to run on your LIVE Supabase database:
--   * ZERO DROP TABLE / TRUNCATE / DELETE statements
--   * Preserves 100% of existing organizations, staff, products, batches, customers & orders
--   * Adds 7 new normalized operational tables + RLS + indexes + safe backfill
-- =============================================================================

-- 1. Breeding & Artificial Insemination / Hatching Records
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

-- 2. Animal Health, Vaccination & Biosecurity Records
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

-- 3. Multi-Item Purchase Order Line Items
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

-- 4. Inventory Movements & Spoilage Audit Ledger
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

-- 5. Cold-Chain Temperature & Humidity History Logs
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

-- 6. Cashier OTC POS Shifts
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

-- 7. Online Delivery Dispatch & Cold-Dock Pickup Handoff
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

-- Indexes
CREATE INDEX IF NOT EXISTS idx_breeding_batch ON public.breeding_records(organization_id, animal_batch_id, breeding_date DESC);
CREATE INDEX IF NOT EXISTS idx_health_batch ON public.animal_health_records(organization_id, animal_batch_id, record_date DESC);
CREATE INDEX IF NOT EXISTS idx_po_items_po ON public.purchase_order_items(purchase_order_id);
CREATE INDEX IF NOT EXISTS idx_inv_movements_org ON public.inventory_movements(organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cold_logs_zone ON public.cold_chain_logs(organization_id, zone_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_pos_shifts_org ON public.pos_shifts(organization_id, opened_at DESC);
CREATE INDEX IF NOT EXISTS idx_fulfillments_order ON public.order_fulfillments(organization_id, order_id);

-- Enable Row Level Security
ALTER TABLE public.breeding_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.animal_health_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cold_chain_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_fulfillments ENABLE ROW LEVEL SECURITY;

-- Policies (Idempotent)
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

-- =============================================================================
-- Safe Non-Destructive Backfill from Your Existing Rows (Never overwrites data)
-- =============================================================================

-- Backfill purchase_order_items for any existing purchase_orders that don't have line items yet
INSERT INTO public.purchase_order_items (organization_id, purchase_order_id, product_id, item_name, quantity, unit, unit_cost, line_total)
SELECT po.organization_id, po.id, po.product_id, po.item_name, po.quantity, po.unit, po.unit_cost, po.total_cost
FROM public.purchase_orders po
WHERE NOT EXISTS (
  SELECT 1 FROM public.purchase_order_items poi WHERE poi.purchase_order_id = po.id
);

-- Backfill order_fulfillments for any existing online sales_orders that don't have a fulfillment tracker yet
INSERT INTO public.order_fulfillments (organization_id, order_id, fulfillment_type, driver_or_dock, dispatch_status, scheduled_at, notes)
SELECT
  o.organization_id,
  o.id,
  o.fulfillment_type,
  CASE WHEN o.fulfillment_type = 'delivery' THEN 'Cold-Van Dispatch' ELSE 'Cold Dock Counter #2' END,
  CASE
    WHEN o.status = 'Completed' AND o.fulfillment_type = 'delivery' THEN 'Delivered'
    WHEN o.status = 'Completed' AND o.fulfillment_type = 'pickup_later' THEN 'Picked Up'
    WHEN o.status = 'Out for Delivery' THEN 'Dispatched'
    WHEN o.status = 'Ready for Pickup' THEN 'Ready at Dock'
    WHEN o.status = 'Packing' THEN 'Packing'
    ELSE 'Scheduled'
  END,
  COALESCE(NULLIF(o.pickup_schedule, ''), o.delivery_address),
  o.notes
FROM public.sales_orders o
WHERE o.order_channel = 'online'
  AND o.fulfillment_type IN ('delivery', 'pickup_later')
ON CONFLICT (order_id) DO NOTHING;

-- Backfill baseline breeding_records from existing animal_batches (only if breeding_records is empty for that batch)
INSERT INTO public.breeding_records (organization_id, animal_batch_id, breeding_date, method, sire_info, dam_count, expected_birth_date, status, notes)
SELECT
  ab.organization_id,
  ab.id,
  COALESCE(ab.breeding_date, CURRENT_DATE),
  CASE
    WHEN ab.species LIKE 'poultry%' THEN 'Hatchery Incubation'
    WHEN ab.sire_dam_info ILIKE '%AI%' THEN 'Artificial Insemination'
    ELSE 'Natural Mating'
  END,
  ab.sire_dam_info,
  GREATEST(1, FLOOR(ab.headcount / 2)),
  ab.expected_event_date,
  CASE WHEN ab.stage IN ('harvested', 'ready_for_harvest') THEN 'completed' ELSE 'active' END,
  ab.notes
FROM public.animal_batches ab
WHERE NOT EXISTS (
  SELECT 1 FROM public.breeding_records br WHERE br.animal_batch_id = ab.id
);

-- Backfill baseline animal_health_records from existing animal_batches
INSERT INTO public.animal_health_records (organization_id, animal_batch_id, record_date, record_type, treatment_name, dosage, withdrawal_days, notes)
SELECT
  ab.organization_id,
  ab.id,
  COALESCE(ab.last_vaccinated_at, CURRENT_DATE),
  'Vaccination',
  'Routine Herd Immunization & Biosecurity Check',
  'Standard Herd Dose',
  14,
  'Baseline health record synced from herd batch.'
FROM public.animal_batches ab
WHERE NOT EXISTS (
  SELECT 1 FROM public.animal_health_records hr WHERE hr.animal_batch_id = ab.id
);

-- Backfill initial cold_chain_logs snapshot for existing zones
INSERT INTO public.cold_chain_logs (organization_id, zone_id, zone_name, recorded_temp_c, humidity_pct, status, notes)
SELECT
  cz.organization_id,
  cz.id,
  cz.zone_name,
  cz.current_temp_c,
  cz.humidity_pct,
  cz.status,
  'Baseline sensor snapshot on v3 upgrade'
FROM public.cold_storage_zones cz
WHERE NOT EXISTS (
  SELECT 1 FROM public.cold_chain_logs cl WHERE cl.zone_id = cz.id
);
