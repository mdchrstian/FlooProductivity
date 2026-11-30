-- Increment 2: a Task belongs to exactly one Course, Event or custom Activity.
-- Courses and Events stay as the built-in categories "Mata Kuliah" and "Kepanitiaan".
alter table public.tasks add column activity_id uuid references public.activities(id) on delete restrict;
alter table public.tasks drop constraint tasks_one_context;
alter table public.tasks add constraint tasks_one_context check(num_nonnulls(course_id,event_id,activity_id)=1);
create index tasks_activity_deadline_idx on public.tasks(activity_id,deadline_at);
grant update(activity_id) on public.tasks to authenticated;
drop policy own_tasks on public.tasks;
create policy own_tasks on public.tasks for all to authenticated
 using(exists(select 1 from public.courses c where c.id=course_id and c.user_id=(select auth.uid()))
    or exists(select 1 from public.events e where e.id=event_id and e.user_id=(select auth.uid()))
    or exists(select 1 from public.activities a where a.id=activity_id and a.user_id=(select auth.uid())))
 with check(exists(select 1 from public.courses c where c.id=course_id and c.user_id=(select auth.uid()))
    or exists(select 1 from public.events e where e.id=event_id and e.user_id=(select auth.uid()))
    or exists(select 1 from public.activities a where a.id=activity_id and a.user_id=(select auth.uid())));
