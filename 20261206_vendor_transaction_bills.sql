alter table public.vendor_transactions
  add column if not exists is_bill boolean not null default false,
  add column if not exists bill_number text;

notify pgrst, 'reload schema';
