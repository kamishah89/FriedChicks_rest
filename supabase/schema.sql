-- =====================================================================
--  Fried Chicks · Kot Momin — closing system
--  Supabase / PostgreSQL schema
--
--  How to apply
--    1. Open your project  →  SQL Editor  →  New query
--    2. Paste this file and press Run
--    3. Then seed the data:  npm run seed   (see README)
--
--  The tables are intentionally left without Row Level Security so the
--  local seed script (and the service-role API routes) can write to them.
--  The browser never talks to Supabase directly — every read/write goes
--  through the serverless functions in /api.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Closing periods (one row per month; status: open | closed)
-- ---------------------------------------------------------------------
create table if not exists months (
  id           serial primary key,
  month        text        not null,              -- 'YYYY-MM'
  label        text,                              -- 'November 2026'
  status       text        default 'open',        -- 'open' | 'closed'
  opening_cash numeric     default 0,             -- cash carried in from the previous period
  closing_cash numeric     default 0,             -- expected closing cash at period end
  closed_at    timestamptz,                       -- when the period was closed
  totals       jsonb,                             -- final snapshot stored on close
  created_at   timestamptz default now()
);

-- ---------------------------------------------------------------------
-- Daily closing sheet   (workbook sheet: DAILY CLOSING DATA)
-- ---------------------------------------------------------------------
create table if not exists daily_closing (
  id                 serial primary key,
  date               date        not null,
  computer_sale      numeric     default 0,       -- B  COMPUTER SALE
  float_cash         numeric     default 0,       -- D  Float Cash
  jazz_cash          numeric     default 0,       -- F  Jazz Cash
  easy_paisa         numeric     default 0,       -- G  Easy paisa
  bank               numeric     default 0,       -- H  Bank
  card_swipe         numeric     default 0,       -- I  Card Swipe
  advance_received   numeric     default 0,       -- K  Advance Receiving
  credit_receipts    numeric     default 0,       -- L  Credit Receipts (In)
  after_closing      numeric     default 0,       -- M  AFTER CLOSING
  after_12           numeric     default 0,       -- N  AFTER 12
  credit_to_customer numeric     default 0,       -- O  Credit to customer
  sale_return        numeric     default 0,       -- P  Sale Return
  discount           numeric     default 0,       -- Q  Discount
  other_expense      numeric     default 0,       -- R  Other Expanse
  paid_to_vendor     numeric     default 0,       -- S  paid to vendor
  status             text        default 'Open',  -- X  Open | Closed | Panding
  created_at         timestamptz default now()
);

-- ---------------------------------------------------------------------
-- Note count   (workbook sheet: NOTE COUNT) — physical cash denominations
-- ---------------------------------------------------------------------
create table if not exists note_counts (
  id       serial primary key,
  date     date    not null,
  d10      integer default 0,
  d50      integer default 0,
  d100     integer default 0,
  d500     integer default 0,
  d1000    integer default 0,
  d5000    integer default 0
);

-- ---------------------------------------------------------------------
-- Staff   (workbook sheet: Staff Attendance)
-- ---------------------------------------------------------------------
create table if not exists staff_members (
  id         serial primary key,
  name       text        not null,
  salary     numeric     default 0,               -- daily wage rate
  role       text        default 'Staff',
  created_at timestamptz default now()
);

create table if not exists staff_salary_history (
  id              serial primary key,
  staff_id        integer     not null references staff_members (id) on delete cascade,
  effective_month text        not null,
  salary          numeric     not null default 0,
  created_at      timestamptz default now(),
  unique (staff_id, effective_month),
  check (effective_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
);

create table if not exists staff_attendance (
  id         serial primary key,
  staff_id   integer     not null references staff_members (id) on delete cascade,
  work_date  date        not null,
  status     text        default 'P'             -- P = present, H = half day, A = absent, '' = not marked
);

-- ---------------------------------------------------------------------
-- Customers   (workbook sheets: Customers, Customer Transactions)
-- ---------------------------------------------------------------------
create table if not exists customers (
  id              serial primary key,
  code            text,                           -- 'C-001'
  name            text        not null,           -- ledger is keyed by this name
  phone           text,
  address         text,
  opening_balance numeric     default 0,
  in_dashboard    boolean     default true,       -- counts towards the dashboard receivables book
  created_at      timestamptz default now()
);

create table if not exists customer_transactions (
  id          serial primary key,
  tx_date     date        not null,
  party       text        not null,               -- customer name
  description text,
  debit       numeric     default 0,              -- bill raised (+)
  credit      numeric     default 0,              -- cash received (-)
  created_at  timestamptz default now()
);

-- ---------------------------------------------------------------------
-- Vendors   (workbook sheets: VENDOR, VENDOR Transactions)
-- ---------------------------------------------------------------------
create table if not exists vendors (
  id              serial primary key,
  code            text,                           -- 'V-001'
  name            text        not null,           -- ledger is keyed by this name
  category        text,                           -- CHICKEN SHOP, TRADERS, …
  phone           text,
  opening_balance numeric     default 0,
  in_dashboard    boolean     default true,       -- counts towards the dashboard payables book
  created_at      timestamptz default now()
);

create table if not exists vendor_transactions (
  id          serial primary key,
  tx_date     date        not null,
  party       text        not null,               -- vendor name
  description text,
  debit       numeric     default 0,              -- payment made (+)
  credit      numeric     default 0,              -- purchase on credit (-)
  is_bill     boolean     not null default false,
  bill_number text,
  created_at  timestamptz default now()
);

-- ---------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------
create index if not exists idx_daily_closing_date     on daily_closing (date);
create index if not exists idx_note_counts_date       on note_counts (date);
create index if not exists idx_staff_attendance_pair  on staff_attendance (staff_id, work_date);
create index if not exists idx_staff_attendance_date  on staff_attendance (work_date);
create index if not exists idx_customer_tx_party      on customer_transactions (party);
create index if not exists idx_customer_tx_date       on customer_transactions (tx_date);
create index if not exists idx_vendor_tx_party        on vendor_transactions (party);
create index if not exists idx_vendor_tx_date         on vendor_transactions (tx_date);
create index if not exists idx_months_month           on months (month);
