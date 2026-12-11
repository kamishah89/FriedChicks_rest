create table if not exists public.staff_salary_history (
  id              serial primary key,
  staff_id        integer     not null references public.staff_members (id) on delete cascade,
  effective_month text        not null,
  salary          numeric     not null default 0,
  created_at      timestamptz default now(),
  unique (staff_id, effective_month),
  check (effective_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
);

insert into public.staff_salary_history (staff_id, effective_month, salary)
select id, '0000-01', coalesce(salary, 0)
from public.staff_members
on conflict (staff_id, effective_month) do nothing;

grant all privileges on table public.staff_salary_history to service_role;
grant usage, select on sequence public.staff_salary_history_id_seq to service_role;

notify pgrst, 'reload schema';
