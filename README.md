# Kash Created Performance Hub

Multi-client paid media reporting and lead attribution app. Connects advertising
performance (Meta, Google Ads) to lead quality and revenue outcomes for each
client, with GoHighLevel as the intended lead/CRM source of truth.

**Status:** All 7 build phases complete for V1. Real ad-platform/CRM
integrations are intentionally not wired up yet (see "What's next" below) —
the app runs on realistic seeded demo data, architected so those integrations
can be dropped in later without touching the frontend.

## Tech stack

Next.js 14 (App Router) · TypeScript · Tailwind CSS · Supabase (Postgres, Auth, Row Level Security) · Recharts-ready · Vercel

## 1. Accounts you need to create

| Account | Why | Cost |
|---|---|---|
| [Supabase](https://supabase.com) | Database, authentication, security | Free tier is enough for this |
| [GitHub](https://github.com) | Version control, connects to Vercel | Free |
| [Vercel](https://vercel.com) | Hosting/deployment | Free tier is enough to start |

## 2 & 3. Environment variables — what they are and where to find them

Copy `.env.example` to `.env.local` and fill in:

| Variable | Where to find it |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase dashboard → your project → **Settings → API** → "Project URL" |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Same page → "Project API keys" → `anon` `public` key |
| `SUPABASE_SERVICE_ROLE_KEY` | Same page → "Project API keys" → `service_role` key. **Secret.** Never commit it, never put it in a `NEXT_PUBLIC_*` variable, never reference it from browser code. |
| `GOHIGHLEVEL_WEBHOOK_SECRET` | Not from GoHighLevel yet — generate any random string for now, e.g. run `openssl rand -hex 32` in Terminal. Used once the webhook is actually connected. |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` locally; your Vercel URL once deployed |

```bash
cp .env.example .env.local
```

## 4. SQL migrations to run

There's one migration: [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql).

In your Supabase project: **SQL Editor → New query**, paste the entire file, click **Run**.
This creates every table, enum, trigger, index, Row Level Security policy, and
reporting view the app needs. It's the single source of truth for the schema —
read the comments in that file if you want to understand exactly how client
data isolation is enforced.

## 5. How to create the first admin user

There's no public sign-up page by design — accounts are provisioned by an
admin.

1. Supabase dashboard → **Authentication → Users → Add user**. Create a user
   with an email + password of your choice.
2. Supabase dashboard → **Table Editor → profiles**. Find the row that was
   auto-created for that user (a database trigger creates it). Edit the
   `role` column from `client` to `admin`.
3. Sign in at `/login` with that email/password — you'll land on `/admin`.

## 6. How to seed demo data

Once your `.env.local` is filled in and the migration has run:

```bash
npm install
npm run seed
```

This creates 3 demo clients (a dental practice, a roofing company, a fitness
studio), each with: ad accounts on Meta and Google, campaigns, ad sets, ads,
creatives, ~60 days of daily ad performance, 65-90 leads with full attribution
and realistic backdated status histories, appointments, and closed sales.

It also creates one **client-role login per demo client** and prints the
email/password for each to your terminal at the end — use those to see the
CLIENT role view (a single client's data only). Use your admin account (step
5) to see the ADMIN view (all clients).

Safe to re-run — each run adds 3 new clients rather than touching existing ones.

## 7. How to run locally

```bash
npm install
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000).

Other useful scripts:

```bash
npm run build       # production build
npm run lint         # ESLint
npm run typecheck   # TypeScript, no emit
```

## 8. How to push this project to GitHub

From the `performance-hub` folder:

```bash
git init
git add .
git commit -m "Initial commit"
```

Then create a new empty repository on [github.com/new](https://github.com/new)
(don't initialize it with a README — this project already has one), and run
the two commands GitHub shows you afterward, which will look like:

```bash
git remote add origin https://github.com/<your-username>/<repo-name>.git
git branch -M main
git push -u origin main
```

`.gitignore` already excludes `node_modules`, `.env.local`, and build output —
your Supabase keys will not be committed.

## 9. How to connect GitHub to Vercel

1. Go to [vercel.com/new](https://vercel.com/new).
2. Click **Import** next to your GitHub repository (authorize Vercel to
   access GitHub the first time you do this).
3. Vercel auto-detects Next.js — leave the build settings as default.
4. Before deploying, add the same environment variables from step 2 & 3 above
   under **Environment Variables** (use your production Supabase project's
   values, and set `NEXT_PUBLIC_APP_URL` to the Vercel URL you're about to get,
   e.g. `https://your-project.vercel.app`).

## 10. How to deploy

Click **Deploy** in that same Vercel import flow. Every future `git push` to
your main branch redeploys automatically. There's nothing else to configure —
`next.config.mjs` is already production-safe, and no secrets are committed to
the repo.

---

## Security model

- **Authentication:** Supabase Auth (email/password), session cookies managed
  by middleware (`middleware.ts` → `lib/supabase/middleware.ts`).
- **Authorization:** Row Level Security, enforced in Postgres — not just in
  the frontend. Every client-owned table's policies check
  `has_client_access(client_id)`, true for admins or users with a
  `client_users` membership row. Full policy list at the bottom of
  `supabase/migrations/0001_init.sql`.
- **To verify tenant isolation yourself:** sign in as one of the seeded
  client logins, note its client ID from the URL on `/clients/<id>`, sign out,
  sign in as a *different* client login, and manually edit the URL to the
  first client's ID. You should get the "Client not found" screen, not their
  data — the query itself returns zero rows under RLS, there's no separate
  authorization check that could've been forgotten.
- **Service role key:** only read in `lib/supabase/server.ts`'s
  `createAdminClient()` (throws if called from the browser) and in
  `supabase/seed/seed.ts`. Never used by anything that renders UI.

## Project structure

```
app/
  (auth)/login/               unauthenticated login page
  (app)/                      authenticated shell (sidebar layout)
    admin/                    agency-wide overview (admin only)
    dashboard/, leads/, advertising/, creatives/, follow-up/
                               flat convenience routes → redirect to the
                               active client's canonical page below
    clients/[clientId]/       canonical per-client pages (overview, leads,
                               advertising, creatives, follow-up)
    settings/                 admin only, placeholder
  api/webhooks/gohighlevel/   secure placeholder webhook receiver
components/
  ui/                         design-system primitives (button, card, table…)
  dashboard/, leads/, advertising/, creatives/, follow-up/, nav/, shared/
lib/
  supabase/                   browser / server / admin Supabase clients
  auth/                       session + active-client resolution, route guards
  data/                       the ONLY place that queries Supabase
  metrics/                    safe-division calculations, shared by every page
  integrations/               meta/, google-ads/, gohighlevel/, ga4/ — normalized
                               interfaces, no live API calls yet (see below)
  types/database.types.ts     hand-authored to match the migration; regenerate
                               from your live project once it's linked:
                               npx supabase gen types typescript --project-id <ref>
supabase/
  migrations/0001_init.sql    full schema + RLS policies + reporting views
  seed/seed.ts                demo data generator
```

## What's next (intentionally not built yet)

- **Real integrations.** `lib/integrations/{meta,google-ads,gohighlevel,ga4}`
  have normalized interfaces and TODO comments explaining exactly what each
  needs, but make no live API calls. When you're ready to connect one, its
  job is: call the platform API, map the response into the normalized types,
  and upsert into the same tables the seed script writes to — the frontend
  won't need to change.
- **GoHighLevel webhook.** `/api/webhooks/gohighlevel` validates signatures
  and logs events idempotently, but doesn't act on them yet — GoHighLevel's
  actual payload shape needs to be confirmed from a real delivery first
  rather than guessed at.
- **Settings page** (client/integration management) is a labeled "Coming Soon"
  placeholder.
