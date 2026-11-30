-- Increment 6: a category can come from a plugin (see src/lib/plugins.ts); null means user-made.
alter table public.categories add column plugin text check(plugin is null or length(plugin) between 1 and 40);

-- Activity + its plugin's starter parts in one transaction; invoker rights keep RLS in force.
create function public.create_activity(p_category uuid,p_name text,p_start date,p_end date,p_parts text[]) returns jsonb language plpgsql security invoker set search_path='' as $$
declare a public.activities; parts jsonb;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if coalesce(array_length(p_parts,1),0)>20 then raise exception 'Too many parts' using errcode='23514'; end if;
 insert into public.activities(user_id,category_id,name,start_date,end_date) values(auth.uid(),p_category,p_name,p_start,p_end) returning * into a;
 insert into public.activity_parts(user_id,activity_id,name,position)
  select auth.uid(),a.id,t.name,(t.ord-1)::integer from unnest(coalesce(p_parts,'{}'::text[])) with ordinality as t(name,ord);
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'activity_id',p.activity_id,'name',p.name,'pic',p.pic,'is_hidden',p.is_hidden,'position',p.position) order by p.position),'[]'::jsonb)
  into parts from public.activity_parts p where p.activity_id=a.id;
 return jsonb_build_object('activity',jsonb_build_object('id',a.id,'category_id',a.category_id,'name',a.name,'status',a.status,'start_date',a.start_date,'end_date',a.end_date,'is_hidden',a.is_hidden),'parts',parts);
end;$$;
revoke execute on function public.create_activity(uuid,text,date,date,text[]) from public,anon;
grant execute on function public.create_activity(uuid,text,date,date,text[]) to authenticated;
