-- Increment 4: break an Activity into parts (divisi, milestone) with a person in charge.
-- Progress is computed from the parts' Tasks, not stored.
create table public.activity_parts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.users(id) on delete cascade,
 activity_id uuid not null references public.activities(id) on delete cascade,
 name text not null check(length(trim(name)) between 1 and 120),
 pic text not null default '' check(length(pic)<=100),
 is_hidden boolean not null default false,
 position integer not null default 0,
 created_at timestamptz not null default now(),
 unique(id,activity_id)
);
create index activity_parts_activity_idx on public.activity_parts(activity_id,position);
alter table public.activity_parts enable row level security;
revoke all on public.activity_parts from anon,authenticated;
grant select,insert,delete on public.activity_parts to authenticated;
grant update(name,pic,is_hidden,position) on public.activity_parts to authenticated;
create policy own_activity_parts on public.activity_parts for all to authenticated
 using(user_id=(select auth.uid()))
 with check(user_id=(select auth.uid())
  and exists(select 1 from public.activities a where a.id=activity_id and a.user_id=(select auth.uid())));

-- A Task's part must belong to the Task's own Activity; deleting a part keeps its Tasks.
alter table public.tasks add column part_id uuid;
alter table public.tasks add constraint tasks_part_fk foreign key(part_id,activity_id)
 references public.activity_parts(id,activity_id) on delete set null (part_id);
-- MATCH SIMPLE skips the FK when activity_id is null, so forbid a part without an Activity.
alter table public.tasks add constraint tasks_part_needs_activity check(part_id is null or activity_id is not null);
create index tasks_part_idx on public.tasks(part_id);
grant update(part_id) on public.tasks to authenticated;
