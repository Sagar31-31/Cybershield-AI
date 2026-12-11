# CyberShield AI — Supabase Authentication & PostgreSQL Setup (Module 3)

## 1. Create a Supabase Project
1. Sign in at https://supabase.com and create a new project (for example, `cybershield-ai`).
2. Wait for the PostgreSQL database to finish provisioning.

## 2. Run the SQL Migration
1. Open **SQL Editor** in your Supabase project dashboard.
2. Copy the full contents of `supabase/migrations/001_cybershield_schema.sql` and click **Run**.
3. Verify that `public.profiles`, `public.scans`, and `public.scan_results` exist under **Table Editor** with **RLS Enabled**.

## 3. Configure Frontend Environment Variables
1. Go to **Project Settings → API** in Supabase.
2. Copy your **Project URL** and **anon public key** (never use the `service_role` key in the frontend).
3. Create a `.env` file in the project root (or set them in AI Studio Secrets):
   ```env
   VITE_SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co"
   VITE_SUPABASE_ANON_KEY="YOUR_SUPABASE_ANON_KEY"
   ```
4. Under **Authentication → URL Configuration** in Supabase, add your app URL (e.g. `http://localhost:3000` and your preview URL) to **Redirect URLs** so password reset links redirect back cleanly.
5. Restart the Vite dev server (`npm run dev`).
