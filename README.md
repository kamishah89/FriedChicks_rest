# Fried Chicks · Kot Momin — Closing System

A full-stack web application that ports the **Fried Chicks Kot Momin** restaurant
closing workbook (November 2026) into a live, editable system backed by Supabase
Postgres.

Every sheet, field, formula, dashboard tile and workflow from the source workbook
is reproduced and recalculated live from the database.

| Workbook sheet | App module | What it does |
| --- | --- | --- |
| `DASHBOARD` | **Dashboard** (`/`) | KPI cards, payment-channel mix, expense categories, receivables/payables book, working-capital coverage, daily sales-vs-expense chart |
| `DAILY CLOSING DATA` | **Daily Closing** (`/closing`) | Daily closing ledger + edit form for every column (Computer Sale → Expected Closing Cash → Extra/Short) |
| `NOTE COUNT` | **Note Count calculator** | PKR 10 / 50 / 100 / 500 / 1,000 / 5,000 denomination counter that feeds the day's physical cash |
| `Staff Attendance` | **Staff & Payroll** (`/staff`) | Attendance matrix (Present = 1 day, Half Day = 0.5, Absent = 0) producing the daily salary line on the closing sheet; salary changes apply from the selected month onward |
| `Customers` / `Customer Transactions` | **Customers** (`/customers`) | Credit ledger with live balances, credit sales, receipts and account management |
| `Customer Statement` | **Customer Statement** (`/customers/:name/statement`) | Printable statement with running balance and totals |
| `VENDOR` / `VENDOR Transactions` | **Vendors** (`/vendors`) | Supplier book by category with purchases, payments and live payables |
| `VENDOR Statement` | **Vendor Statement** (`/vendors/:name/statement`) | Printable statement with running balance and totals |

---

# ▶ Run it on your local system with VS Code

The project is a **Vite + React + TypeScript** front end with **Vercel serverless
functions** in `api/` talking to **Supabase**. A small dev middleware inside
`vite.config.ts` runs those same `/api` functions while you work locally, so
**one command gives you the whole application**.

## 0. Prerequisites

| Tool | Version | Why |
| --- | --- | --- |
| [Node.js](https://nodejs.org) | **20.19+ or 22.12+** (check with `node -v`) | Vite 7 + Vercel functions |
| [VS Code](https://code.visualstudio.com) | any | the editor |
| [Python](https://python.org) | 3.9+ | **optional** — only to re-extract data from the source `.xlsx` |
| A [Supabase](https://supabase.com) project | free tier is fine | the database |

Recommended VS Code extensions (install from the Extensions panel `Ctrl+Shift+X`):

* **ESLint** – `dbaeumer.vscode-eslint`
* **Prettier** – `esbenp.prettier-vscode` (optional, formatting only)
* **Supabase** – `supabase.vscode-supabase` (optional, lets you browse the database without leaving VS Code)
* **Git** – `git-vscode.git` (optional, version control)

## 1. Open the project in VS Code

```bash
cd path/to/fried-chicks-closing
code .          # or: File ▸ Open Folder… in VS Code
```

The folder opens as a workspace. The trust prompt → **"Yes, I trust the authors"**.

## 2. Install the dependencies

Open the VS Code terminal (`Ctrl+` `) and run:

```bash
npm install
```

This installs React, Tailwind, Vite, the Supabase client and the Vercel types.

## 3. Create the database tables

1. Go to [supabase.com/dashboard](https://supabase.com/dashboard) and open your project.
2. In the sidebar choose **SQL Editor ▸ New query**.
3. Open the file **`supabase/schema.sql`** from this project in VS Code, copy everything
   and paste it into the SQL editor.
4. Press **Run**. You should see *"Success. No rows returned"* — the tables are created:

`months`, `daily_closing`, `note_counts`, `staff_members`, `staff_salary_history`, `staff_attendance`,
   `customers`, `customer_transactions`, `vendors`, `vendor_transactions`

If your database is already set up, run the updated `supabase/schema.sql` again to add
`staff_salary_history`; the statements are safe to rerun and do not clear your data.
To enable bill numbers for vendor payments on an existing database, also run
`supabase/migrations/20261206_vendor_transaction_bills.sql` in the SQL Editor.
For sign-in, user roles, attribution fields and the activity log, run
`supabase/migrations/20261210_user_access_audit.sql` after creating the schema.
If you already applied this migration, run it again to apply the service-role
permissions required by `npm run create-admin`; it is safe to rerun.

   > The migration enables Row Level Security and removes direct browser access. The API
   > verifies each signed-in user and uses the server-only service-role key for data access.

## 4. Configure the environment file

In the project root there is a `.env` file. Fill in **your own** project's keys:

```env
# ── Supabase project (supabase.com/dashboard ▸ Project Settings ▸ API) ──
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...        # "anon public" key
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOi...           # "service_role" key  ← server only!

# ── Used by Vite for the browser build (no secret here) ──
VITE_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
```

> ⚠️ **`SUPABASE_SERVICE_ROLE_KEY` is mandatory for local development.** It is only read
> by the server-side code in `api/` and is never bundled into the browser build
> (Vite only exposes `VITE_*` variables). Never commit it — `.env` is already in
> `.gitignore`.

## 5. Create the initial administrator

After applying the user access/audit migration, create the first administrator once.
In Supabase Authentication settings, turn off public sign-ups; accounts are provisioned
only by the administrator.
Add `INITIAL_ADMIN_USERNAME` and `INITIAL_ADMIN_PASSWORD` to `.env` (use a unique
username and a password of at least 8 characters; a longer unique password is
recommended), then run:

```powershell
npm run create-admin
```

Alternatively, set those two variables in PowerShell; shell variables take
precedence over `.env`. The script reads the Supabase URL and service-role key from
`.env`. The initial administrator can sign in with that username and password. Admins can add standard
users from **Manage users**; each new user must change the temporary password on
their first sign-in. Users can change it later from **Change password**. Usernames
are the sign-in names; no email is collected, so
there is no email-based password recovery. Standard users can view, add and edit
records; only admins can delete records or manage users. **Activity history**
records who created, edited or deleted records, and record screens show the latest
editor.

If the initial administrator exists but its password is unknown, update
`INITIAL_ADMIN_PASSWORD` in `.env` to a new password of at least 8 characters,
then run `npm run reset-admin-password`. This updates the existing admin’s
Supabase Auth password; it does not create another account.

## 6. Load the workbook data into the database

The full November 2026 dataset from the source workbook is already extracted to
`data/seed.json`. Seed it with:

```bash
npm run seed
```

Expected output:

```
cleared existing rows
  daily_closing: 30 rows
  note_counts: 30 rows
  staff_members: 28 rows
  staff_salary_history: 28 rows
  staff_attendance: 832 rows
  customers: 76 rows
  customer_transactions: 156 rows
  vendors: 34 rows
  vendor_transactions: 308 rows
  months: 1 rows
seed complete
```

> ⚠️ `npm run seed` **clears and re-inserts** the rows in those tables. Do not run it on a
> database you have already entered data into.

Sanity-check the imported figures at any time:

```bash
npm run verify
```

```
KPIs
  total_sales 5100533          ← November computer sale
  total_salaries 718250        ← attendance × daily wage
  receivables 1547476          ← customer book
  payables 1503805.18          ← vendor book
```

## 7. Run the app

```bash
npm run dev
```

Then open **http://localhost:5173** in your browser.

The dev server serves both the React app **and** the `/api` functions, so the
dashboard, closing sheet, staff matrix and ledgers all work with live Supabase data.

To stop the server press `Ctrl+C` in the terminal.

### Alternative: run the real Vercel functions locally

If you prefer the production runtime (needed to debug deployment-specific behaviour),
install the [Vercel CLI](https://vercel.com/docs/cli) and use:

```bash
npm i -g vercel
vercel link            # connect this folder to your Vercel project (one-off)
vercel dev             # serves the app + the api/ functions exactly as in production
```

## 8. Everyday commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the app + local API on http://localhost:5173 |
| `npm run build` | Type-check (`tsc -b`) and build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | ESLint over the project |
| `npm run seed` | Re-load `data/seed.json` into Supabase (**destructive**) |
| `npm run verify` | Print the recalculated dashboard to compare with the workbook |
| `npm run extract` | Re-read the source `.xlsx` into `data/seed.json` (needs Python + `openpyxl`) |

## 9. Troubleshooting

| Symptom | Fix |
| --- | --- |
| API returns `{"error":"Invalid API key"}` | `SUPABASE_SERVICE_ROLE_KEY` is missing/wrong in `.env` — restart `npm run dev` after editing it |
| API returns `relation "…" does not exist` | The tables were not created — re-run `supabase/schema.sql` in the SQL Editor |
| Tables exist but the app shows zeroes | The data was not seeded — run `npm run seed` |
| Port 5173 already in use | `npm run dev -- --port 5174` |
| `npm run seed` fails with a permission error | Use the service-role key in `.env` (the anon key may be blocked by RLS) |
| Changed `.env` but nothing happened | Stop and restart the dev server — env vars are read at startup |

---

## Project structure

```
.
├── api/                    Vercel serverless functions (the backend)
│   ├── db-client.js        Supabase client (service role) + auto-recovery
│   ├── auth-me.js          Authenticated user profile
│   ├── auth-password.js    Password change
│   ├── users.js            Administrator-only user provisioning
│   ├── activity.js         Authenticated activity history
│   ├── dashboard.js        DASHBOARD sheet — KPIs, channels, working capital
│   ├── daily-closing.js    DAILY CLOSING DATA sheet
│   ├── note-counts.js      NOTE COUNT sheet
│   ├── staff.js            Staff Attendance sheet
│   ├── customers.js        Customers sheet
│   ├── customer-transactions.js
│   ├── vendors.js          VENDOR sheet
│   ├── vendor-transactions.js
│   ├── statements.js       Customer / Vendor statements
│   └── months.js           closing periods: list / open / close / reopen
├── lib/server/calc.js      the calculation engine (all workbook formulas)
├── lib/server/request-auth.js  API authentication and role checks
├── src/
│   ├── components/         Layout, MonthSwitcher, charts, UI kit
│   ├── contexts/           Authentication and MonthContext
│   ├── pages/              Business pages, user management and activity history
│   └── lib/                api client + formatting helpers
├── scripts/                create-admin.mjs, extract.py, seed.mjs, verify.mjs
├── supabase/schema.sql     CREATE TABLE statements for a fresh project
├── supabase/migrations/    Database upgrades, including access controls and audit log
├── data/seed.json          the full workbook dataset
├── vite.config.ts          Vite config + local /api dev middleware
└── .env                    your Supabase keys (git-ignored)
```

## Closing periods (not November-only)

The system runs on **closing periods**, not a fixed month — it is built for every month
that comes after the source workbook, not only November or December. Each period is a row
in `months` and the whole app follows the period selected in the header.

* **Switch period** — the header switcher lists every period with its status, sales and
  how many days are recorded.
* **Open any month** — the switcher has an *“Open another period”* month picker, so any
  future (or past) month can be started at any time — not just the month after the last
  one. Every period gets its own closing sheet, note counts and staff attendance.
* **Close a period** — freezes the closing sheet, note counts and attendance, stores a
  final snapshot (sales, expanse, net profit, expected closing cash, variance) and marks
  every day `Closed`. Closed periods stay fully readable but every write is rejected.
* **Continue with the next month** — the same action opens the following period, carries
  the closing cash and the daily float forward, and pre-creates a closing row, a note
  count **and a staff attendance slot for every employee on every day** of the new month.
* **Reopen** — a closed period can be reopened from the switcher.

### What a closed period locks

| Action | Result when the period is closed |
| --- | --- |
| Edit / create / delete a closing day or note count | `403 — This period is closed` |
| Add, edit or delete a customer / vendor transaction dated in it | `403 — that date falls in a closed period` |
| Mark attendance for a day in it | `403 — This period is closed` |
| Change a daily wage rate | `403 — the wage rate is locked while a period is closed` |

## Ported calculations

```
Cash Sale            = Cash (note count) − Float Cash + AFTER CLOSING
Total Online         = Jazz Cash + Easy Paisa + Bank + Card Swipe
Salaries             = SUMPRODUCT(daily wage, attendance factor)  ← Staff Attendance
TOTAL EXPANSE        = Salaries + Other Expanse + paid to vendor
Expected Closing Cash= Cash Sale + Online + Advance + Credit to customer
                      + Sale Return + TOTAL EXPANSE + Credit Receipts + AFTER 12
Extra / (Short)      = COMPUTER SALE − Expected Closing Cash
RECIVING CUSTOMER    = SUMIFS(Customer Transactions credit, date)
PAYMENT (cash out)   = SUMIFS(VENDOR Transactions debit, date) + TOTAL EXPANSE − paid to vendor
Customer balance     = opening + SUMIFS(debit) − SUMIFS(credit)
Vendor balance       = opening + SUMIFS(payments) − SUMIFS(purchases)
```

## Stack

* Vite + React 19 + TypeScript + Tailwind CSS v4
* Vercel serverless functions in `api/` (authenticated, server-only service role)
* Supabase Postgres — business tables plus user accounts and an activity audit log

## Deploying to Vercel

```bash
npm i -g vercel
vercel            # preview deploy
vercel --prod     # production deploy
```

Add the three Supabase variables (`NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) to the Vercel project
settings — the platform injects them at build/runtime, and `vercel.json` already
carries the SPA rewrite that makes `/closing`, `/staff`, … work on refresh.
