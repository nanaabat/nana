# Esi â€” Supabase Setup (Step by Step)

**Purpose:** Get your Supabase project URL and anon key into `.env.local` so sign-in works.

**Test vs production:** For **`test-esi-web`** and **`main-esi-web`**, use **separate Supabase projects** when possible (or clearly separated schemas) so test traffic never risks production data. See `esi-environments-test-vs-main.md`.

---

## Step 1: Open your Supabase project

1. Go to [supabase.com](https://supabase.com) and sign in.
2. Click your project (e.g. **esi**) in the left sidebar.
3. Wait until the project is fully created (green checkmark).

---

## Step 2: Find the Project URL and anon key

1. Click the **gear icon** (âš™ï¸) in the left sidebar â†’ **Project Settings**.
2. In the left menu under Project Settings, click **API**.
3. On the API page youâ€™ll see:

   | What to copy | Where it is |
   |--------------|-------------|
   | **Project URL** | Under "Project URL" â€” looks like `https://abcdefghijk.supabase.co` |
   | **anon public key** | Under "Project API keys" â†’ the key labeled **anon** **public** â€” long string starting with `eyJ...` |

4. Copy both values. Keep them somewhere safe (youâ€™ll paste them in Step 3).

---

## Step 3: Create `.env.local` in your Esi project

1. Open your Esi project folder in your editor (the folder with `package.json`).
2. In the **root** of the project (same level as `package.json`), create a file named `.env.local`.
3. Paste this into `.env.local` and replace the placeholders with your real values:

   ```
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...your_full_key_here
   ```

   - Replace `https://YOUR_PROJECT_ID.supabase.co` with your **Project URL** from Step 2.
   - Replace `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...` with your full **anon public** key from Step 2.

4. Save the file.

**Important:** `.env.local` is in `.gitignore` â€” it is not committed to git. Thatâ€™s correct; keep your keys out of the repo.

---

## Step 4: Add the auth redirect URL in Supabase

1. In Supabase, go to **Authentication** (left sidebar) â†’ **URL Configuration**.
2. Set:
   - **Site URL:** `http://localhost:3000`
   - **Redirect URLs:** Add `http://localhost:3000/auth/callback` (one per line if there are others).
3. Click **Save**.

---

## Step 5: Enable Google sign-in (optional)

1. In **Google Cloud Console** â†’ APIs & Services â†’ Credentials â†’ Create OAuth client ID.
2. **App name:** Use **"Aba"** (Esi is a product of Aba â€” users should see the company name when signing in).
3. Add authorized redirect URI: `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`
4. Copy the Client ID and Client Secret.
5. In **Supabase** â†’ Authentication â†’ Providers â†’ Google â†’ enable and paste the Client ID and Secret.

---

## Step 6: Create the `projects` table (for Initialize project)

1. In Supabase, go to **SQL Editor** (left sidebar).
2. Open the file `supabase/migrations/20260304000000_create_projects.sql` in your Esi repo and copy its contents.
3. Paste into the SQL Editor and click **Run**.
4. **If Supabase shows â€œPotential issue detectedâ€ / â€œdestructive operationsâ€** â€” thatâ€™s because the script includes `DROP TRIGGER IF EXISTS` (so the trigger can be recreated safely). On a new database there is nothing to drop. Itâ€™s expected; choose **Run this query** to continue.
5. You should see â€œSuccess. No rows returned.â€ Then run **`supabase/migrations/20260305100000_projects_slug_readme_license.sql`** the same way (adds slug, README, license, template columns), then run **`supabase/migrations/20260305130000_create_project_memory.sql`** (adds `states`, `state_files`, storage bucket policies, and project timeline metadata). Refresh the app after those three succeed.  
   **Optional / legacy:** Older docs referred to desktop pairing and desktop auth migrations (`20260305150000_*`, `20260305160000_*`). The **web app does not use them** anymore. If those tables already exist and you want to remove them, run **`20260320140000_drop_desktop_tables.sql`** after backing up if needed. Desktop product and API **contracts** live in **`docs/esi-desktop-index.md`** and **`docs/esi-desktop-contract.md`** (reference until you restore those routes).

### Who is this for?

- **You run these SQL scripts once per Supabase project** (dev or production). They are **not** tied to your email or a test username.
- After that, **every person who signs in** gets their own projects. Each row stores `owner_id` = that userâ€™s Supabase auth id. **Row Level Security (RLS)** ensures users only see and edit **their own** projectsâ€”same app, many accounts.
- **Create project** in the web app is the step that registers a new â€œworldâ€ on the server for whoever is logged in. Uploading Illustrator/InDesign/Rhino files from a computer is tied to **states / commits** on the project timeline (next part of the product), not to the initial SQL migration.

---

## Step 7: Restart your dev server

1. Stop the dev server (Ctrl+C in the terminal).
2. Run `npm run dev` again.
3. Open http://localhost:3000 and sign in.
4. On the dashboard, click **Initialize project** to create your first project (Free plan: 1 project). After creating, youâ€™ll be redirected to the project page.

---

## How this works

| File / Setting | What it does |
|----------------|--------------|
| **Project URL** | Tells the Esi app which Supabase project to talk to (your database and auth). |
| **anon public key** | Lets the app call Supabase APIs (auth, DB) from the browser. Itâ€™s safe to be public; Row Level Security (RLS) protects your data. |
| **`.env.local`** | Stores these values so the app can read them. Next.js loads `.env.local` automatically when you run `npm run dev`. |
| **Redirect URL** | After sign-in (magic link or Google), Supabase sends the user to this URL. We use `/auth/callback` to finish the sign-in and redirect to the dashboard. |

---

## Troubleshooting

- **Still seeing "Add Supabase credentials"** â†’ Check that `.env.local` is in the project root and has no typos. Restart the dev server.
- **"Invalid redirect URL"** â†’ Make sure `http://localhost:3000/auth/callback` is in Supabase Auth â†’ URL Configuration â†’ Redirect URLs.
- **Magic link doesnâ€™t work** â†’ Check your email (including spam). The link expires in about 1 hour.

