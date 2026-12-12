-- =============================================================================
-- S.T.P.B Livestock & Dairy Farm — Initial Production Seed Data (supabase/seed.sql)
-- Run AFTER running supabase/schema.sql in Supabase SQL Editor.
-- Safe to re-run (uses ON CONFLICT DO NOTHING).
-- =============================================================================

-- 1. Staff & Cashiers (Organization Admin Janna P. Pa-iman is already seeded in schema.sql)
INSERT INTO public.profiles (id, organization_id, full_name, role, email, phone, pos_pin, avatar_url, status) VALUES
  ('22222222-2222-4222-8222-222222222226', '11111111-1111-4111-8111-111111111111', 'Clarisse Dizon', 'Cashier', 'clarisse.pos@stpb-farm.ph', '+63 917 555 0175', '2001', '', 'active'),
  ('22222222-2222-4222-8222-222222222227', '11111111-1111-4111-8111-111111111111', 'Rafael Soriano', 'Cashier', 'rafael.pos@stpb-farm.ph', '+63 918 555 0181', '2002', '', 'active'),
  ('22222222-2222-4222-8222-222222222224', '11111111-1111-4111-8111-111111111111', 'Marco Villanueva', 'Farm Manager', 'marco.v@stpb-farm.ph', '+63 918 555 0164', '3001', '', 'active'),
  ('22222222-2222-4222-8222-222222222223', '11111111-1111-4111-8111-111111111111', 'Dr. Elena Santos, DVM', 'Veterinary Tech', 'elena.santos@stpb-farm.ph', '+63 917 555 0192', '4001', '', 'active'),
  ('22222222-2222-4222-8222-222222222225', '11111111-1111-4111-8111-111111111111', 'Teresita Mendoza', 'Cold-Chain Officer', 'teresita.m@stpb-farm.ph', '+63 920 555 0133', '5001', '', 'active')
ON CONFLICT (id) DO NOTHING;

-- 2. Products (Meat, Poultry, Dairy)
INSERT INTO public.products (id, organization_id, sku, name, category, unit, unit_price, cost_price, default_shelf_life_days, storage_zone, reorder_level, image_url, image_path, description, is_archived, archived_at) VALUES
  ('a0000001-0001-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'MT-BEEF-001', 'Prime Grass-Fed Beef Ribeye', 'meat', 'kg', 580.00, 410.00, 7, 'Cold Room A (Chiller)', 25, 'assets/products/beef-ribeye.jpg', 'assets/products/beef-ribeye.jpg', 'Dry-chilled prime ribeye cuts from S.T.P.B grass-finished cattle.', FALSE, NULL),
  ('a0000001-0001-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'MT-PORK-002', 'Fresh Pork Belly Slab (Liempo)', 'meat', 'kg', 365.00, 255.00, 6, 'Cold Room A (Chiller)', 30, 'assets/products/pork-belly.jpg', 'assets/products/pork-belly.jpg', 'Lean-layered pork belly harvested from antibiotic-free Landrace-Large White swine.', FALSE, NULL),
  ('a0000001-0001-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'PL-CHKN-003', 'Whole Dressed Broiler Chicken', 'poultry', 'kg', 215.00, 150.00, 5, 'Poultry Chiller B', 40, 'assets/products/whole-chicken.jpg', 'assets/products/whole-chicken.jpg', 'Chilled dressed whole broiler, 1.4kg–1.7kg average dressed weight.', FALSE, NULL),
  ('a0000001-0001-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'PL-EGGS-004', 'Farm Fresh Brown Eggs (Tray)', 'poultry', 'trays', 265.00, 185.00, 21, 'Egg Grading Room', 35, 'assets/products/brown-eggs.jpg', 'assets/products/brown-eggs.jpg', 'Daily-collected graded brown table eggs from free-range Rhode Island Red layers.', FALSE, NULL),
  ('a0000001-0001-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', 'DY-MILK-005', 'Pasteurized Whole Cow Milk (1L)', 'dairy', 'L', 145.00, 88.00, 7, 'Dairy Cold Vault', 40, 'assets/products/fresh-milk.jpg', 'assets/products/fresh-milk.jpg', 'Low-temp pasteurized full-cream Holstein milk bottled fresh every morning.', FALSE, NULL),
  ('a0000001-0001-4000-8000-000000000006', '11111111-1111-4111-8111-111111111111', 'DY-CHSE-006', 'Artisan Farmstead Cheese (250g)', 'dairy', 'packs', 195.00, 115.00, 10, 'Dairy Cold Vault', 20, 'assets/products/artisan-cheese.jpg', 'assets/products/artisan-cheese.jpg', 'Soft unripened farmstead white cheese crafted from morning dairy harvest.', FALSE, NULL),
  ('a0000001-0001-4000-8000-000000000007', '11111111-1111-4111-8111-111111111111', 'MT-GOAT-007', 'Frozen Boer Chevon Cuts', 'meat', 'kg', 490.00, 340.00, 30, 'Blast Freezer C', 15, 'assets/products/beef-ribeye.jpg', 'assets/products/beef-ribeye.jpg', 'Vacuum-sealed Boer goat stew & shoulder cuts, blast frozen at -18°C.', FALSE, NULL),
  ('a0000001-0001-4000-8000-000000000008', '11111111-1111-4111-8111-111111111111', 'DY-YOGR-008', 'Greek Strained Farm Yogurt (500g)', 'dairy', 'packs', 175.00, 102.00, 12, 'Dairy Cold Vault', 20, 'assets/products/fresh-milk.jpg', 'assets/products/fresh-milk.jpg', 'Probiotic-rich thick strained dairy yogurt cultured in small batches.', TRUE, NOW() - INTERVAL '3 days')
ON CONFLICT (id) DO NOTHING;

-- 3. Breeding & Growing Animal Batches
INSERT INTO public.animal_batches (id, organization_id, batch_code, name, species, breed, stage, headcount, mortality_count, avg_weight_kg, daily_yield_qty, daily_yield_unit, enclosure, breeding_date, expected_event_date, sire_dam_info, health_status, last_vaccinated_at, notes) VALUES
  ('b0000001-0001-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'ANI-CD-01', 'Holstein Dairy Herd Alpha', 'cattle_dairy', 'Holstein-Friesian', 'lactating_laying', 34, 0, 545.00, 520.00, 'L/day', 'Dairy Milking Barn 1', CURRENT_DATE - 120, CURRENT_DATE + 45, 'AI Sire: HF-Prime #882', 'healthy', CURRENT_DATE - 25, 'Peak lactation cycle; supplies Milk Bottling & Artisan Cheese Room.'),
  ('b0000001-0001-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'ANI-CB-04', 'Brahman-Angus Finisher Lot 4', 'cattle_beef', 'Brangus Cross', 'ready_for_harvest', 18, 0, 485.00, 0, '', 'Feedlot Paddock B', CURRENT_DATE - 420, CURRENT_DATE + 2, 'Sire: Angus #401 x Brahman Dam', 'healthy', CURRENT_DATE - 40, 'Target finish weight reached (485kg avg). Ready for slaughter & beef ribeye cuts.'),
  ('b0000001-0001-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'ANI-SW-12', 'Landrace Gestating Sows & Growers', 'swine', 'Landrace x Large White', 'gestation_incubation', 42, 1, 92.00, 0, '', 'Swine House 2', CURRENT_DATE - 104, CURRENT_DATE + 10, 'Duroc Terminal Boar #19', 'observation', CURRENT_DATE - 14, '10 sows due to farrow in 10 days; finisher pens supply Liempo pork slabs.'),
  ('b0000001-0001-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'ANI-PB-27', 'Cobb 500 Broiler Flock #27', 'poultry_broiler', 'Cobb 500', 'growing', 1250, 14, 1.65, 0, '', 'Tunnel House Poultry 1', CURRENT_DATE - 28, CURRENT_DATE + 7, 'Hatchery Batch H-904', 'healthy', CURRENT_DATE - 10, 'Day 28 grower stage; FCR at 1.54. Dressing scheduled in 7 days.'),
  ('b0000001-0001-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', 'ANI-PL-09', 'Rhode Island Red Layer Flock #9', 'poultry_layer', 'Rhode Island Red', 'lactating_laying', 920, 4, 1.90, 27.00, 'trays/day', 'Layer Coop East', CURRENT_DATE - 190, CURRENT_DATE + 90, 'Certified Layer Pullets', 'healthy', CURRENT_DATE - 30, '88% lay rate; producing ~27 trays of brown eggs daily.'),
  ('b0000001-0001-4000-8000-000000000006', '11111111-1111-4111-8111-111111111111', 'ANI-GT-03', 'Boer Goat Breeding Trio & Kids', 'goat', 'Fullblood Boer', 'breeding', 26, 0, 38.00, 0, '', 'Elevated Goat Barn', CURRENT_DATE - 6, CURRENT_DATE + 144, 'Buck: Boer King #07 x 12 Does', 'healthy', CURRENT_DATE - 18, 'Active natural mating window; kids from prior batch weaning.')
ON CONFLICT (id) DO NOTHING;

-- 4. Production Logs
INSERT INTO public.production_logs (id, organization_id, animal_batch_id, log_date, log_type, quantity, unit, feed_kg, avg_weight_kg, notes, recorded_by) VALUES
  ('e0000001-0001-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'b0000001-0001-4000-8000-000000000001', CURRENT_DATE, 'milk_yield', 520, 'L', 680, 545, 'AM 285L + PM 235L; butterfat test 3.9%.', 'Janna P. Pa-iman'),
  ('e0000001-0001-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'b0000001-0001-4000-8000-000000000001', CURRENT_DATE - 2, 'cheese_making', 48, 'packs', 0, 545, 'Cultured 120L fresh milk into 48 packs of Artisan Farmstead Cheese.', 'Marco Villanueva'),
  ('e0000001-0001-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'b0000001-0001-4000-8000-000000000005', CURRENT_DATE, 'egg_yield', 27, 'trays', 112, 1.9, '27 full trays graded Large & XL.', 'Marco Villanueva'),
  ('e0000001-0001-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'b0000001-0001-4000-8000-000000000004', CURRENT_DATE - 1, 'weight_check', 1250, 'heads', 145, 1.65, 'Weekly sample weighing of 50 birds; uniform growth.', 'Dr. Elena Santos, DVM')
ON CONFLICT (id) DO NOTHING;

-- 5. Suppliers & Purchase Orders
INSERT INTO public.suppliers (id, organization_id, name, supplier_type, contact_person, phone, email, address, lead_time_days) VALUES
  ('70000001-0001-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Mindanao Premium Feeds & Breeder Corp.', 'Feed & Breeder Stock', 'Engr. Danilo Reyes', '+63 917 312 8840', 'dispatch@mindanaofeeds.ph', 'Km 12 Agro Park, Bukidnon', 2),
  ('70000001-0001-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'Highland Partner Ranch & Abattoir', 'Supplemental Meat & Poultry', 'Marisol Magbanua', '+63 918 902 1147', 'orders@highlandranch.ph', 'Valencia Cold Hub, Bukidnon', 1),
  ('70000001-0001-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'PurePack Dairy Bottles & Cultures Co.', 'Dairy Cultures & Packaging', 'Kenneth Tan', '+63 920 441 7723', 'sales@purepack.ph', 'Sasa Port Industrial, Davao City', 3)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.purchase_orders (id, organization_id, po_number, supplier_id, supplier_name, product_id, item_name, quantity, unit, unit_cost, total_cost, expected_date, status, notes, ordered_by) VALUES
  ('80000001-0001-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'PO-2026-041', '70000001-0001-4000-8000-000000000002', 'Highland Partner Ranch & Abattoir', 'a0000001-0001-4000-8000-000000000001', 'Prime Grass-Fed Beef Ribeye (Supplemental Cut)', 40, 'kg', 405.00, 16200.00, CURRENT_DATE + 1, 'In Transit', 'Cold-van scheduled 06:00 AM arrival to Cold Room A', 'Janna P. Pa-iman'),
  ('80000001-0001-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'PO-2026-040', '70000001-0001-4000-8000-000000000001', 'Mindanao Premium Feeds & Breeder Corp.', NULL, 'Broiler Finisher Pellets & Dairy Mineral Premix', 50, 'sacks', 1450.00, 72500.00, CURRENT_DATE - 2, 'Received', 'Delivered to Feed Bodega 1', 'Janna P. Pa-iman')
ON CONFLICT (id) DO NOTHING;

-- 6. Product Batches / Lots (Expiration & FEFO Inventory)
INSERT INTO public.product_batches (id, organization_id, product_id, source_animal_batch_id, source_po_id, origin_type, origin_label, batch_code, production_date, expiration_date, initial_qty, remaining_qty, storage_zone, markdown_price, status, notes) VALUES
  ('d0000001-0001-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'a0000001-0001-4000-8000-000000000005', 'b0000001-0001-4000-8000-000000000001', NULL, 'dairy_milking', 'Milking · Holstein Alpha', 'LOT-DY-2401', CURRENT_DATE - 5, CURRENT_DATE + 2, 80, 24, 'Dairy Cold Vault', NULL, 'expiring_soon', 'Morning milking batch — prioritize for POS & counter orders (FEFO)'),
  ('d0000001-0001-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'a0000001-0001-4000-8000-000000000005', 'b0000001-0001-4000-8000-000000000001', NULL, 'dairy_milking', 'Milking · Holstein Alpha', 'LOT-DY-2408', CURRENT_DATE, CURRENT_DATE + 7, 95, 95, 'Dairy Cold Vault', NULL, 'fresh', 'Today fresh pasteurized run'),
  ('d0000001-0001-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'a0000001-0001-4000-8000-000000000006', 'b0000001-0001-4000-8000-000000000001', NULL, 'cheese_production', 'Cheese Room · Holstein Alpha', 'LOT-CH-2395', CURRENT_DATE - 11, CURRENT_DATE - 1, 30, 6, 'Dairy Cold Vault', NULL, 'expired', 'Expired yesterday — quarantine for disposal verification'),
  ('d0000001-0001-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'a0000001-0001-4000-8000-000000000006', 'b0000001-0001-4000-8000-000000000001', NULL, 'cheese_production', 'Cheese Room · Holstein Alpha', 'LOT-CH-2405', CURRENT_DATE - 2, CURRENT_DATE + 8, 48, 42, 'Dairy Cold Vault', NULL, 'fresh', 'Standard salted farmstead batch'),
  ('d0000001-0001-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', 'a0000001-0001-4000-8000-000000000003', 'b0000001-0001-4000-8000-000000000004', NULL, 'slaughter_processing', 'Dressing · Broiler Flock #27', 'LOT-PL-2402', CURRENT_DATE - 3, CURRENT_DATE + 2, 110, 32, 'Poultry Chiller B', 185.00, 'expiring_soon', 'Marked down 14% for same-day pickup/POS'),
  ('d0000001-0001-4000-8000-000000000006', '11111111-1111-4111-8111-111111111111', 'a0000001-0001-4000-8000-000000000003', 'b0000001-0001-4000-8000-000000000004', NULL, 'slaughter_processing', 'Dressing · Broiler Flock #27', 'LOT-PL-2409', CURRENT_DATE, CURRENT_DATE + 5, 140, 140, 'Poultry Chiller B', NULL, 'fresh', 'Fresh morning dressing line'),
  ('d0000001-0001-4000-8000-000000000007', '11111111-1111-4111-8111-111111111111', 'a0000001-0001-4000-8000-000000000004', 'b0000001-0001-4000-8000-000000000005', NULL, 'egg_collection', 'Layer Coop · Flock #9', 'LOT-EG-2404', CURRENT_DATE - 2, CURRENT_DATE + 19, 160, 128, 'Egg Grading Room', NULL, 'fresh', 'Graded Large (58-63g)'),
  ('d0000001-0001-4000-8000-000000000008', '11111111-1111-4111-8111-111111111111', 'a0000001-0001-4000-8000-000000000001', 'b0000001-0001-4000-8000-000000000002', NULL, 'slaughter_processing', 'Slaughter · Brangus Lot 4', 'LOT-MT-2403', CURRENT_DATE - 4, CURRENT_DATE + 3, 75, 18, 'Cold Room A (Chiller)', NULL, 'expiring_soon', 'Vacuum-chilled ribeye cuts'),
  ('d0000001-0001-4000-8000-000000000009', '11111111-1111-4111-8111-111111111111', 'a0000001-0001-4000-8000-000000000002', 'b0000001-0001-4000-8000-000000000003', NULL, 'slaughter_processing', 'Slaughter · Swine Lot #12', 'LOT-MT-2406', CURRENT_DATE - 1, CURRENT_DATE + 5, 120, 96, 'Cold Room A (Chiller)', NULL, 'fresh', 'Grade-A belly slabs'),
  ('d0000001-0001-4000-8000-000000000010', '11111111-1111-4111-8111-111111111111', 'a0000001-0001-4000-8000-000000000007', 'b0000001-0001-4000-8000-000000000006', NULL, 'slaughter_processing', 'Slaughter · Boer Batch #3', 'LOT-MT-2399', CURRENT_DATE - 8, CURRENT_DATE + 22, 40, 12, 'Blast Freezer C', NULL, 'fresh', 'Low stock — Boer batch #2 ready soon')
ON CONFLICT (id) DO NOTHING;

-- 7. Customers
INSERT INTO public.customers (id, organization_id, name, customer_type, contact_person, phone, email, address) VALUES
  ('c0000001-0001-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Harbor Bistro & Café', 'Restaurant', 'Chef Lena Ortiz', '+63 917 821 4401', 'orders@harborbistro.ph', '14 Seaside Blvd, Davao City'),
  ('c0000001-0001-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'GreenLeaf Fresh Mart', 'Supermarket', 'Marco Lee', '+63 918 403 9921', 'purchasing@greenleafmart.ph', '88 National Hwy, Cagayan de Oro'),
  ('c0000001-0001-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'Eastline Meat & Grill Supply', 'Wholesale', 'Ramon Bautista', '+63 920 711 3820', 'ramon@eastlinemeats.ph', 'Cold Chain Hub 3, Bukidnon'),
  ('c0000001-0001-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'Artisan Creamery Co.', 'Distributor', 'Clarisse Lim', '+63 917 655 1290', 'supply@artisancreamery.ph', '205 Diversion Rd, Davao City')
ON CONFLICT (id) DO NOTHING;

-- 8. Sales Orders & Line Items (OTC POS + Online Delivery + Pick-Up Later)
INSERT INTO public.sales_orders (id, organization_id, invoice_number, customer_id, customer_name, order_channel, fulfillment_type, delivery_address, pickup_schedule, delivery_fee, payment_method, amount_tendered, change_due, subtotal, discount, total_amount, payment_status, status, cashier_name, notes, sold_at) VALUES
  ('f0000001-0001-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'INV-2026-1048', 'c0000001-0001-4000-8000-000000000001', 'Harbor Bistro & Café', 'online', 'delivery', '14 Seaside Blvd, Davao City', '', 150, 'GCash / Bank Transfer', 25000, 0, 24850, 0, 25000, 'Paid', 'Out for Delivery', 'Online Portal', 'Cold-box van delivery before noon', NOW()),
  ('f0000001-0001-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'INV-2026-1047', 'c0000001-0001-4000-8000-000000000002', 'GreenLeaf Fresh Mart', 'online', 'pickup_later', '', TO_CHAR(CURRENT_DATE, 'YYYY-MM-DD') || ' 16:00', 0, 'Bank Transfer', 31200, 0, 31200, 0, 31200, 'Paid', 'Ready for Pickup', 'Online Portal', 'Staged at Cold Dock #2 for driver pickup', NOW() - INTERVAL '1 hour'),
  ('f0000001-0001-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'INV-2026-1046', NULL, 'Walk-in Counter Buyer', 'over_the_counter', 'counter_immediate', '', '', 0, 'Cash', 4500, 265, 4235, 0, 4235, 'Paid', 'Completed', 'Clarisse Dizon', 'POS Counter #1', NOW() - INTERVAL '30 minutes'),
  ('f0000001-0001-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'INV-2026-1045', 'c0000001-0001-4000-8000-000000000003', 'Eastline Meat & Grill Supply', 'over_the_counter', 'counter_immediate', '', '', 0, 'Cash', 40650, 0, 41650, 1000, 40650, 'Paid', 'Completed', 'Rafael Soriano', 'OTC Wholesale Counter', NOW() - INTERVAL '1 day'),
  ('f0000001-0001-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', 'INV-2026-1044', 'c0000001-0001-4000-8000-000000000004', 'Artisan Creamery Co.', 'online', 'delivery', '205 Diversion Rd, Davao City', '', 200, 'Bank Transfer', 19650, 0, 19450, 0, 19650, 'Paid', 'Completed', 'Online Portal', '', NOW() - INTERVAL '2 days'),
  ('f0000001-0001-4000-8000-000000000006', '11111111-1111-4111-8111-111111111111', 'INV-2026-1043', 'c0000001-0001-4000-8000-000000000001', 'Harbor Bistro & Café', 'over_the_counter', 'counter_immediate', '', '', 0, 'Card', 27400, 0, 27400, 0, 27400, 'Paid', 'Completed', 'Clarisse Dizon', '', NOW() - INTERVAL '3 days'),
  ('f0000001-0001-4000-8000-000000000007', '11111111-1111-4111-8111-111111111111', 'INV-2026-1042', 'c0000001-0001-4000-8000-000000000002', 'GreenLeaf Fresh Mart', 'online', 'pickup_later', '', TO_CHAR(CURRENT_DATE - 4, 'YYYY-MM-DD') || ' 14:00', 0, 'GCash', 34800, 0, 34800, 0, 34800, 'Paid', 'Completed', 'Online Portal', '', NOW() - INTERVAL '4 days'),
  ('f0000001-0001-4000-8000-000000000008', '11111111-1111-4111-8111-111111111111', 'INV-2026-1041', 'c0000001-0001-4000-8000-000000000003', 'Eastline Meat & Grill Supply', 'over_the_counter', 'counter_immediate', '', '', 0, 'Cash', 22900, 0, 22900, 0, 22900, 'Paid', 'Completed', 'Rafael Soriano', '', NOW() - INTERVAL '5 days')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.sales_order_items (id, order_id, product_id, batch_id, product_name, quantity, unit_price, line_total) VALUES
  ('f1000001-0001-4000-8000-000000000001', 'f0000001-0001-4000-8000-000000000001', 'a0000001-0001-4000-8000-000000000001', 'd0000001-0001-4000-8000-000000000008', 'Prime Grass-Fed Beef Ribeye', 25, 580, 14500),
  ('f1000001-0001-4000-8000-000000000002', 'f0000001-0001-4000-8000-000000000001', 'a0000001-0001-4000-8000-000000000005', 'd0000001-0001-4000-8000-000000000001', 'Pasteurized Whole Cow Milk (1L)', 40, 145, 5800),
  ('f1000001-0001-4000-8000-000000000003', 'f0000001-0001-4000-8000-000000000001', 'a0000001-0001-4000-8000-000000000006', 'd0000001-0001-4000-8000-000000000004', 'Artisan Farmstead Cheese (250g)', 23, 195, 4550),
  ('f1000001-0001-4000-8000-000000000004', 'f0000001-0001-4000-8000-000000000002', 'a0000001-0001-4000-8000-000000000004', 'd0000001-0001-4000-8000-000000000007', 'Farm Fresh Brown Eggs (Tray)', 60, 265, 15900),
  ('f1000001-0001-4000-8000-000000000005', 'f0000001-0001-4000-8000-000000000002', 'a0000001-0001-4000-8000-000000000003', 'd0000001-0001-4000-8000-000000000005', 'Whole Dressed Broiler Chicken', 70, 215, 15300),
  ('f1000001-0001-4000-8000-000000000006', 'f0000001-0001-4000-8000-000000000003', 'a0000001-0001-4000-8000-000000000002', 'd0000001-0001-4000-8000-000000000009', 'Fresh Pork Belly Slab (Liempo)', 8, 365, 2920),
  ('f1000001-0001-4000-8000-000000000007', 'f0000001-0001-4000-8000-000000000003', 'a0000001-0001-4000-8000-000000000005', 'd0000001-0001-4000-8000-000000000001', 'Pasteurized Whole Cow Milk (1L)', 5, 145, 725),
  ('f1000001-0001-4000-8000-000000000008', 'f0000001-0001-4000-8000-000000000003', 'a0000001-0001-4000-8000-000000000006', 'd0000001-0001-4000-8000-000000000004', 'Artisan Farmstead Cheese (250g)', 3, 195, 590),
  ('f1000001-0001-4000-8000-000000000009', 'f0000001-0001-4000-8000-000000000004', 'a0000001-0001-4000-8000-000000000002', 'd0000001-0001-4000-8000-000000000009', 'Fresh Pork Belly Slab (Liempo)', 70, 365, 25550),
  ('f1000001-0001-4000-8000-000000000010', 'f0000001-0001-4000-8000-000000000004', 'a0000001-0001-4000-8000-000000000001', 'd0000001-0001-4000-8000-000000000008', 'Prime Grass-Fed Beef Ribeye', 28, 580, 16100)
ON CONFLICT (id) DO NOTHING;

-- 9. Cold-Storage Monitoring Zones
INSERT INTO public.cold_storage_zones (id, organization_id, zone_name, target_temp_c, current_temp_c, humidity_pct, status) VALUES
  ('90000001-0001-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Cold Room A (Chiller)', 2.0, 2.1, 82, 'optimal'),
  ('90000001-0001-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'Poultry Chiller B', 1.5, 2.8, 85, 'warning'),
  ('90000001-0001-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'Dairy Cold Vault', 3.0, 2.9, 78, 'optimal'),
  ('90000001-0001-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'Blast Freezer C', -18.0, -18.4, 65, 'optimal'),
  ('90000001-0001-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', 'Egg Grading Room', 14.0, 13.8, 72, 'optimal')
ON CONFLICT (id) DO NOTHING;

-- 10. Multi-Item Purchase Order Lines, Breeding, Health, Cold Logs, Shifts, Movements & Fulfillments (v3)
INSERT INTO public.purchase_order_items (id, organization_id, purchase_order_id, product_id, item_name, quantity, unit, unit_cost, line_total) VALUES
  ('81000001-0001-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', '80000001-0001-4000-8000-000000000001', 'a0000001-0001-4000-8000-000000000001', 'Prime Grass-Fed Beef Ribeye (Supplemental Cut)', 40, 'kg', 405.00, 16200.00),
  ('81000001-0001-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', '80000001-0001-4000-8000-000000000002', NULL, 'Broiler Finisher Pellets & Dairy Mineral Premix', 50, 'sacks', 1450.00, 72500.00)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.breeding_records (id, organization_id, animal_batch_id, breeding_date, method, sire_info, dam_count, expected_birth_date, actual_offspring_count, status, notes, recorded_by) VALUES
  ('31000001-0001-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'b0000001-0001-4000-8000-000000000001', CURRENT_DATE - 120, 'Artificial Insemination', 'AI Sire: HF-Prime #882', 18, CURRENT_DATE + 45, 0, 'confirmed_pregnant', 'Synchronized AI cycle; milk yield steady at 520L/day.', 'Dr. Elena Santos, DVM'),
  ('31000001-0001-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'b0000001-0001-4000-8000-000000000003', CURRENT_DATE - 104, 'Natural Mating', 'Duroc Terminal Boar #19', 10, CURRENT_DATE + 10, 0, 'confirmed_pregnant', '10 sows confirmed pregnant; farrowing crates sanitized.', 'Marco Villanueva'),
  ('31000001-0001-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'b0000001-0001-4000-8000-000000000006', CURRENT_DATE - 6, 'Natural Mating', 'Buck: Boer King #07', 12, CURRENT_DATE + 144, 0, 'active', '21-day mating observation window.', 'Marco Villanueva')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.animal_health_records (id, organization_id, animal_batch_id, record_date, record_type, treatment_name, dosage, withdrawal_days, next_due_date, administered_by, notes) VALUES
  ('32000001-0001-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'b0000001-0001-4000-8000-000000000001', CURRENT_DATE - 25, 'Vaccination', 'FMD & Brucellosis Booster', '2 mL IM', 21, CURRENT_DATE + 155, 'Dr. Elena Santos, DVM', 'Withdrawal period cleared; milk quality tested clean.'),
  ('32000001-0001-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'b0000001-0001-4000-8000-000000000004', CURRENT_DATE - 10, 'Vaccination', 'Newcastle Disease (ND) + IBD Booster', 'Eye drop / Drinking water', 7, CURRENT_DATE + 18, 'Dr. Elena Santos, DVM', 'Flock #27 100% covered; zero post-vax reaction.')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.cold_chain_logs (id, organization_id, zone_id, zone_name, recorded_temp_c, humidity_pct, status, recorded_by, notes, recorded_at) VALUES
  ('91000001-0001-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', '90000001-0001-4000-8000-000000000001', 'Cold Room A (Chiller)', 2.1, 82, 'optimal', 'Teresita Mendoza', 'Morning inspection within 0–4°C target.', NOW() - INTERVAL '2 hours'),
  ('91000001-0001-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', '90000001-0001-4000-8000-000000000002', 'Poultry Chiller B', 2.8, 85, 'warning', 'Teresita Mendoza', 'Defrost cycle completed; monitoring fan coil.', NOW() - INTERVAL '30 minutes')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.pos_shifts (id, organization_id, shift_code, cashier_name, opening_cash, closing_cash, tickets_count, total_sales, status, opened_at, notes) VALUES
  ('92000001-0001-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'SHF-2026-001', 'Clarisse Dizon', 3000.00, NULL, 1, 4235.00, 'open', NOW() - INTERVAL '3 hours', 'POS Counter #1 morning shift active')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.inventory_movements (id, organization_id, product_id, batch_id, movement_type, qty_change, reference_code, reason, performed_by, created_at) VALUES
  ('93000001-0001-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'a0000001-0001-4000-8000-000000000005', 'd0000001-0001-4000-8000-000000000002', 'production_in', 95, 'LOT-DY-2408', 'Morning Holstein milking & pasteurization run', 'Marco Villanueva', NOW() - INTERVAL '4 hours'),
  ('93000001-0001-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'a0000001-0001-4000-8000-000000000002', 'd0000001-0001-4000-8000-000000000009', 'sale_out', -8, 'INV-2026-1046', 'OTC Counter POS checkout', 'Clarisse Dizon', NOW() - INTERVAL '30 minutes')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.order_fulfillments (id, organization_id, order_id, fulfillment_type, driver_or_dock, dispatch_status, scheduled_at, notes) VALUES
  ('94000001-0001-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'f0000001-0001-4000-8000-000000000001', 'delivery', 'Cold-Van #1 (Driver: Noel)', 'Dispatched', 'Before 12:00 PM', 'Cold-box van delivery to Harbor Bistro'),
  ('94000001-0001-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'f0000001-0001-4000-8000-000000000002', 'pickup_later', 'Cold Dock Counter #2', 'Ready at Dock', TO_CHAR(CURRENT_DATE, 'YYYY-MM-DD') || ' 16:00', 'Staged for GreenLeaf driver pickup')
ON CONFLICT (id) DO NOTHING;
