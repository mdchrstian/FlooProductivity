-- Increment 1: user-defined categories (Mata Kuliah, Kepanitiaan, Proyek, ...) and the Activities inside them.
create table public.categories (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.users(id) on delete cascade,
 name text not null check(length(trim(name)) between 1 and 60),
 is_hidden boolean not null default false,
 position integer not null default 0,
 created_at timestamptz not null default now()
);
create table public.activities (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.users(id) on delete cascade,
 -- RESTRICT: a category with activities must be emptied first, like Courses with Tasks.
 category_id uuid not null references public.categories(id) on delete restrict,
 name text not null check(length(trim(name)) between 1 and 200),
 status text not null default 'active' check(status in ('active','completed','archived')),
 start_date date,
 end_date date,
 is_hidden boolean not null default false,
 created_at timestamptz not null default now(),
 check(end_date is null or start_date is null or end_date>=start_date)
);
create unique index categories_user_name_idx on public.categories(user_id,lower(trim(name)));
create index activities_category_idx on public.activities(category_id,created_at);
alter table public.categories enable row level security;
alter table public.activities enable row level security;
revoke all on public.categories,public.activities from anon,authenticated;
grant select,insert,delete on public.categories,public.activities to authenticated;
grant update(name,is_hidden,position) on public.categories to authenticated;
grant update(category_id,name,status,start_date,end_date,is_hidden) on public.activities to authenticated;
create policy own_categories on public.categories for all to authenticated
 using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy own_activities on public.activities for all to authenticated
 using(user_id=(select auth.uid()))
 with check(user_id=(select auth.uid())
  and exists(select 1 from public.categories c where c.id=category_id and c.user_id=(select auth.uid())));
