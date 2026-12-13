# GeoRadar Field CRM

Isolated 3-Tier Invite-Only Field Operations CRM & Map Extractor Integration.

## 3-Tier Invite-Only Hierarchy
- **No Public Self-Signup** — All accounts are provisioned by higher tiers.
- **No Auto-Login Switching** — Creating a Company Manager, Co-Manager, or Field Rep never logs out or switches the creator's session.

| Tier | Entry Page | Capabilities |
| :--- | :--- | :--- |
| **Level 1 — Program Owner / Super Admin** | `/admin` (`public/admin.html`) | Create Company Managers with exact quotas & permissions (`max_reps`, `can_create_reps`, `can_add_co_managers` defaulting to `false`, `can_extract_maps`, `can_export_excel`, `can_use_field_tracking`), one-click Copy Credentials card, instant Suspend/Activate toggle, Customer Support log, Supabase connection config. |
| **Level 2 — Company Manager** | `/manager` (`public/manager.html`) | Strictly obeys Super Admin permissions, creates Field Reps up to `max_reps` with 6 granular per-rep toggles (`rep_require_gps_checkin`, `rep_can_log_visits`, `rep_can_add_places`, `rep_can_search_map`, `rep_can_upload_photos`, `rep_can_export`), imports extracted places via JSON/CSV/Excel or direct Supabase sync, assigns places to reps, monitors live GPS attendance & field visits. |
| **Level 3 — Field Representative (Mobile-First)** | `/rep` (`public/rep.html`) | Shows only tools enabled by their Company Manager: one-tap GPS Check-In/Out attendance, assigned places with Google Maps navigation, and Field Visit reporting (status, contact info, notes, optional photo). |
| **Unified Invite-Only Login** | `/login` (`public/login.html`) | Authenticates users and routes automatically to their tier dashboard. |
| **Map Extractor Core** | `/extractor` (`public/index.html`) | Isolated copy of the GeoRadar Map Extractor & Excel/JSON export helpers. |

## Supabase Setup (Live Mode)
1. Create a new Supabase project.
2. Open **SQL Editor** and run [`supabase_schema.sql`](./supabase_schema.sql).
3. Create your Super Admin user in Supabase Auth, then insert their row into `public.profiles` with `role = 'super_admin'`.
4. Sign in to `/admin` (in Demo Mode first if needed) and save your `SUPABASE_URL` and `SUPABASE_ANON_KEY` under the **Supabase** tab.

## Deploy to Separate Live URL
- **Netlify**: Connect this repository (`publish = "public"` is pre-configured in `netlify.toml`).
- **Render**: Connect this repository as a Web Service (`render.yaml` is pre-configured as `georadar-field-crm`).
