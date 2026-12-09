# S.T.P.B Livestock & Dairy Farm — Operations, POS & Production Suite

Zero-build, Vercel-deployable farm management, breeding/slaughter/dairy production, meat/poultry/dairy inventory with FEFO expiration tracking, supplier procurement, over-the-counter POS, and online customer storefront — built for Supabase PostgreSQL, Auth, and Storage.

## Quick Start & Vercel Deployment

- **Run locally**: Open `index.html` directly in Chrome, Edge, or Firefox.
- **Deploy to Vercel via GitHub**:
  1. Connect your Supabase keys in `js/config.js` (`DEFAULT_SUPABASE_URL` and `DEFAULT_SUPABASE_ANON_KEY`) so every staff member, cashier, and online customer connects to the same live Supabase database automatically.
  2. Upload or push this project folder to a GitHub repository.
  3. Import the GitHub repository in **Vercel** (`Framework Preset: Other` — `vercel.json` is already included).

## Connecting to Supabase Database (Step-by-Step)

1. Create a project in **Supabase** and open **SQL Editor**.
2. Run [`supabase/schema.sql`](supabase/schema.sql) first — this creates all 12 normalized tables (`organizations`, `profiles`, `products`, `product_batches`, `animal_batches`, `production_logs`, `suppliers`, `purchase_orders`, `customers`, `sales_orders`, `sales_order_items`, `cold_storage_zones`), RLS policies, `product-images` storage bucket, and the primary organization + Admin (`Janna P. Pa-iman`).
3. Run [`supabase/seed.sql`](supabase/seed.sql) second — this populates the initial 8 products, 6 animal batches, 4 production logs, 10 expiration batches, 3 suppliers, 2 purchase orders, 4 customers, 8 sales orders (`sales_order_items`), 5 cold storage zones, and the rest of the staff/cashier profiles.
4. Open **Authentication -> Users** in Supabase and create Auth accounts (matching the emails in `profiles` and `supabase/seed.sql`) for Janna (`janna.paiman@stpb-farm.ph`) and your cashiers/staff (`clarisse.pos@stpb-farm.ph`, etc.). The SQL trigger `on_auth_user_created_link_profile` links them automatically.
5. Under **Authentication -> Sign In / Providers -> Email**, turn **OFF** *Confirm email* if you want new online customers to sign up and check out immediately.
6. Paste your **Project URL** and **Anon Key** into `js/config.js` (`DEFAULT_SUPABASE_URL` / `DEFAULT_SUPABASE_ANON_KEY`), or configure them inside **Settings -> Supabase Live Database Integration**.
