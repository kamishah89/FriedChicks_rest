create table if not exists public.app_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique,
  role text not null default 'user' check (role in ('admin', 'user')),
  must_change_password boolean not null default true,
  created_at timestamptz not null default now(),
  created_by text,
  updated_by text,
  constraint app_users_username_format check (username ~ '^[a-z0-9][a-z0-9._-]{2,29}$')
);

create table if not exists public.activity_log (
  id bigint generated always as identity primary key,
  actor_user_id uuid,
  actor_username text not null,
  table_name text not null,
  operation text not null check (operation in ('INSERT', 'UPDATE', 'DELETE')),
  record_id text,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);

create index if not exists activity_log_created_at_idx on public.activity_log (created_at desc);
create index if not exists activity_log_record_idx on public.activity_log (table_name, record_id);

alter table public.app_users enable row level security;
alter table public.activity_log enable row level security;
revoke all on public.app_users from anon, authenticated;
revoke all on public.activity_log from anon, authenticated;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'months',
    'daily_closing',
    'note_counts',
    'staff_members',
    'staff_salary_history',
    'staff_attendance',
    'customers',
    'customer_transactions',
    'vendors',
    'vendor_transactions',
    'app_users'
  ]
  loop
    execute format('alter table public.%I add column if not exists created_by text', table_name);
    execute format('alter table public.%I add column if not exists updated_by text', table_name);
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on table public.%I from anon, authenticated', table_name);
    execute format('grant all privileges on table public.%I to service_role', table_name);
  end loop;
end
$$;

grant all privileges on table public.activity_log to service_role;
grant usage, select on all sequences in schema public to service_role;

create or replace function public.capture_app_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  request_headers jsonb;
  actor_id uuid;
  actor_name text;
  old_row jsonb;
  new_row jsonb;
  record_key text;
begin
  request_headers := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
  actor_id := nullif(request_headers ->> 'x-actor-user-id', '')::uuid;
  actor_name := nullif(request_headers ->> 'x-actor-username', '');

  if tg_op = 'INSERT' then
    new.created_by := coalesce(actor_name, new.created_by);
    new.updated_by := coalesce(actor_name, new.updated_by);
    new_row := to_jsonb(new);
    record_key := coalesce(new_row ->> 'id', new_row ->> 'user_id');
  elsif tg_op = 'UPDATE' then
    new.created_by := old.created_by;
    new.updated_by := coalesce(actor_name, new.updated_by, old.updated_by);
    old_row := to_jsonb(old);
    new_row := to_jsonb(new);
    record_key := coalesce(new_row ->> 'id', new_row ->> 'user_id');
  else
    old_row := to_jsonb(old);
    record_key := coalesce(old_row ->> 'id', old_row ->> 'user_id');
  end if;

  if actor_name is not null then
    insert into public.activity_log (
      actor_user_id,
      actor_username,
      table_name,
      operation,
      record_id,
      old_data,
      new_data
    )
    values (
      actor_id,
      actor_name,
      tg_table_name,
      tg_op,
      record_key,
      old_row,
      new_row
    );
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke all on function public.capture_app_change() from public, anon, authenticated;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'months',
    'daily_closing',
    'note_counts',
    'staff_members',
    'staff_salary_history',
    'staff_attendance',
    'customers',
    'customer_transactions',
    'vendors',
    'vendor_transactions',
    'app_users'
  ]
  loop
    execute format('drop trigger if exists capture_app_change on public.%I', table_name);
    execute format(
      'create trigger capture_app_change before insert or update or delete on public.%I for each row execute function public.capture_app_change()',
      table_name
    );
  end loop;
end
$$;
