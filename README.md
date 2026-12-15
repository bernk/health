# Labs

A personal lab results dashboard. It shows each panel (lipids, blood sugar, kidney, liver, blood count, …) with the
latest value, the change since the previous draw, the reference range and an optional personal goal, plus a full
history chart for every test. It is a PWA tuned for iOS Safari, so it can be added to the Home Screen and used like
an app.

- **Frontend:** Vite + React + TypeScript, no UI framework. Hosted on Vercel.
- **Data:** Supabase (Postgres + Auth). Row level security keeps each user's rows private.
- **Import:** PDF lab reports (LifeLabs and BC hospital labs) are parsed in the browser with pdf.js; only the
  extracted results are stored.

## Set up

### 1. Supabase

1. Create a project at [supabase.com](https://supabase.com/dashboard).
2. In **SQL Editor**, run [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql).
3. In **Authentication → Users → Add user → Create new user**, create your login (tick *Auto confirm user*).
4. In **Authentication → Sign In / Providers**, turn off *Allow new users to sign up* so nobody else can register.
5. From **Project Settings → API** (or the **Connect** button), copy the project URL and the publishable (anon) key.

### 2. Vercel

1. **Add New → Project**, import this GitHub repository. The Vite preset is detected automatically.
2. Add environment variables:
   - `VITE_SUPABASE_URL` = your project URL
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = your publishable / anon key
3. Deploy.

### 3. Load your results

Open the app, sign in, go to **Import** and pick your PDF reports (several at once is fine). Importing the same report
again replaces it, so duplicates are harmless.

Alternatively, generate a SQL seed locally and paste it into the SQL editor:

```sh
npm install
node scripts/make-seed.mts ~/path/to/reports/*.pdf > seed.sql
```

Seed files contain personal health data. They are git-ignored; keep them out of the repository.

### 4. Add to Home Screen (iPhone)

Open the deployed URL in Safari → Share → **Add to Home Screen**. Sign in once inside the installed app (it has its
own storage, separate from Safari).

## Develop

```sh
cp .env.example .env.local   # fill in your Supabase values
npm install
npm run dev
npm test                     # parser tests
npm run icons                # regenerate PNG icons (needs Playwright)
```

## How it works

- `src/lib/catalog.ts` lists known tests: display name, panel, which direction is better, secondary units
  (e.g. mg/dL for cholesterol). Unknown tests with a numeric value and reference range are still imported, and show
  up under *Other tests*.
- `src/lib/parse.ts` turns report text into results; `src/lib/pdf.ts` rebuilds text lines from a PDF with pdf.js.
- Change badges are green when the change is in the better direction (down for LDL, up for HDL) and orange when it
  isn't. For tests where only the range matters, they're orange only when the latest value is out of range.
- The last loaded data is cached on the device, so the app opens instantly and works offline.
