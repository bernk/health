# Labs

A personal lab results dashboard. It shows each panel (lipids, blood sugar, kidney, liver, blood count, …) with the
latest value, the change since the previous draw, the reference range and an optional personal goal, plus a full
history chart for every test. It is a PWA tuned for iOS Safari, so it can be added to the Home Screen and used like
an app.

- **Frontend:** Vite + React + TypeScript, no UI framework. Hosted on Vercel.
- **API:** one Vercel Function (`api/index.ts`) talking to Postgres.
- **Data:** Neon Postgres. Tables are created automatically on first use (reference copy in `db/schema.sql`).
- **Login:** a single password (`APP_PASSWORD`) that sets a signed, HttpOnly session cookie for 180 days.
- **Import:** PDF lab reports (LifeLabs and BC hospital labs) are parsed in the browser with pdf.js; only the
  extracted results are stored.

## Set up

1. **Vercel:** *Add New → Project* and import this repository. The Vite preset is detected automatically.
2. **Neon:** in the Vercel project, open *Storage → Create Database → Neon* and connect it to the project. This sets
   `DATABASE_URL` for you. (Or create a project at [neon.tech](https://console.neon.tech) and add its pooled
   connection string as `DATABASE_URL`.)
3. **Password:** add an environment variable `APP_PASSWORD` with the password you want to unlock the app with.
4. **Redeploy** so the new variables take effect.
5. **Load your results:** open the app, sign in, go to **Import** and pick your PDF reports (several at once is
   fine). Importing the same report again replaces it. Alternatively generate SQL and run it in the Neon SQL editor
   after opening the app once:

   ```sh
   npm install
   node scripts/make-seed.mts ~/path/to/reports/*.pdf > seed.sql
   ```

   Seed files contain personal health data. They are git-ignored; keep them out of the repository.

6. **Add to Home Screen (iPhone):** open the deployed URL in Safari → Share → **Add to Home Screen**, then sign in
   once inside the installed app (it has its own storage, separate from Safari).

Changing `APP_PASSWORD` signs out every device.

## Develop

```sh
cp .env.example .env         # DATABASE_URL + APP_PASSWORD
npm install
npx vercel dev               # runs the Vite app and the API together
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
- `api/index.ts` serves `/api/session`, `/api/login`, `/api/logout`, `/api/data`, `/api/draws` and `/api/goals`.
- The last loaded data is cached on the device, so the app opens instantly and works offline.
