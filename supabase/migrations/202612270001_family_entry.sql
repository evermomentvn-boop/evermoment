-- Apply only after reviewing existing RLS, storage and Edge Function permissions.
begin;
create table public.em_family_links (
  token uuid primary key default gen_random_uuid(),
  home text not null,
  issuer uuid not null references auth.users on delete cascade,
  expires timestamptz not null default now() + interval '48 hours',
  accepted uuid,
  used_at timestamptz
);
alter table public.em_family_links enable row level security;
create table public.em_family_details (
  account uuid not null references auth.users on delete cascade,
  home text not null,
  relation text not null check (length(relation) between 1 and 32),
  child_name text check(length(child_name)<=40),
  primary key(account,home)
);
alter table public.em_family_details enable row level security;
revoke all on public.em_family_details, public.em_family_links from public, anon, authenticated;

-- A relation is a label, never a permission. Membership always comes from the server.
create function public.em_family_entry(
  action text, label text default null, relation_name text default null,
  child text default null, invitation uuid default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid_now uuid := auth.uid();
  house public.households%rowtype;
  link public.em_family_links%rowtype;
begin
  if action = 'preview' then
    select h.* into house from public.households h
      join public.em_family_links l on l.home=h.id::text and l.issuer=h.created_by
      where l.token=invitation and l.used_at is null and l.expires>now();
    if not found then raise exception 'invalid_invite'; end if;
    return jsonb_build_object('name',house.name);
  end if;
  if uid_now is null then raise exception 'login_required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid_now::text,0));
  if action='invite' then
    if not exists (select 1 from auth.users where id=uid_now and is_anonymous=false)
      then raise exception 'link_required'; end if;
    select * into house from public.households where created_by=uid_now and id::text=label;
    if not found then raise exception 'owner_required'; end if;
    insert into public.em_family_links(home,issuer) values(house.id::text,uid_now)
      returning * into link;
    return jsonb_build_object('token',link.token);
  end if;
  if action not in ('create','join') or action is null or nullif(trim(relation_name),'') is null
    then raise exception 'invalid_input'; end if;
  insert into public.profiles(id,display_name) values(uid_now,trim(relation_name)) on conflict(id) do nothing;
  if action='create' then
    if coalesce(length(trim(label)),0) not between 1 and 60 then raise exception 'invalid_name'; end if;
    select * into house from public.households where created_by=uid_now limit 1;
    if not found then
      insert into public.households(name,created_by) values(trim(label),uid_now) returning * into house;
    end if;
    if not exists (select 1 from public.household_members where household_id=house.id and user_id=uid_now) then
      insert into public.household_members(household_id,user_id,role) values(house.id,uid_now,'owner');
    end if;
  else
    select * into link from public.em_family_links where token=invitation for update;
    if not found or link.expires<=now() or (link.used_at is not null and link.accepted is distinct from uid_now)
      or link.issuer=uid_now then raise exception 'invalid_invite'; end if;
    select * into house from public.households where id::text=link.home and created_by=link.issuer;
    if not found then raise exception 'invalid_invite'; end if;
    if not exists (select 1 from public.household_members where household_id=house.id and user_id=uid_now) then
      if link.used_at is not null then raise exception 'invalid_invite'; end if;
      insert into public.household_members(household_id,user_id,role) values(house.id,uid_now,'member');
    end if;
    update public.em_family_links set used_at=now(),accepted=uid_now where token=invitation;
  end if;
  insert into public.em_family_details(account,home,relation,child_name)
    values(uid_now,house.id::text,trim(relation_name),case when action='create' then nullif(trim(child),'') end)
    on conflict(account,home) do nothing;
  return jsonb_build_object('id',house.id,'name',house.name,'created_by',house.created_by);
end $$;
revoke all on function public.em_family_entry(text,text,text,text,uuid) from public;
grant execute on function public.em_family_entry(text,text,text,text,uuid) to anon, authenticated;

-- One transaction for the existing EverMoment schema. No files or accounts are deleted.
do $$
begin
  if not exists(select 1 from storage.buckets where id='memories' and public=false)
    then raise exception 'Make memories private before continuing'; end if;
end $$;

-- Keep the authenticated customer's own record available to the Google login flow.
revoke select on public.customers from public,anon,authenticated;
grant select(id,created_at,customer_code,customer_name,folder_name,auth_user_id)
  on public.customers to authenticated;
alter table public.customers enable row level security;
create policy em_self_customer on public.customers as restrictive
  for select to anon,authenticated using (auth_user_id::text=(select auth.uid())::text);
create policy em_read_customer on public.customers for select to authenticated
  using (auth_user_id::text=(select auth.uid())::text);

-- A client must never choose another user's folder when creating a customer.
create policy em_own_folder on public.customers as restrictive for insert to authenticated
  with check (auth_user_id::text=auth.uid()::text and folder_name=auth.uid()::text);

-- Restrict the existing permissive storage policies. Match the family path and membership.
create function public.em_in_house(home_key text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from public.households h where h.id::text=home_key and
    (h.created_by=auth.uid() or exists (
      select 1 from public.household_members m where m.household_id=h.id and m.user_id=auth.uid()
    ))
  )
$$;
revoke all on function public.em_in_house(text) from public;
grant execute on function public.em_in_house(text) to authenticated;

create policy em_block_visitors on storage.objects as restrictive for all to anon
  using (bucket_id <> 'memories') with check (bucket_id <> 'memories');
create policy em_read_files on storage.objects as restrictive for select to authenticated
  using (bucket_id <> 'memories' or
    case when split_part(name,'/',1)='household-family'
      then public.em_in_house(split_part(name,'/',2))
      else owner_id=auth.uid()::text end);
create policy em_add_files on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'memories' or
    (owner_id=auth.uid()::text and (
      split_part(name,'/',1)=auth.uid()::text or
      exists(select 1 from public.customers c where c.auth_user_id::text=auth.uid()::text
        and split_part(name,'/',1) in (c.folder_name,c.id::text)
        and split_part(name,'/',1)<>'household-family') or
      (split_part(name,'/',1)='household-family' and split_part(name,'/',3)=auth.uid()::text
        and public.em_in_house(split_part(name,'/',2)))
    )));
create policy em_delete_files on storage.objects as restrictive for delete to authenticated
  using (bucket_id <> 'memories' or owner_id=auth.uid()::text);
create policy em_no_move on storage.objects as restrictive for update to authenticated
  using (bucket_id <> 'memories') with check (bucket_id <> 'memories');

-- Supersede the optional temporary lock only after the permanent restrictions exist.
drop policy if exists em_temporary_storage_lock on storage.objects;
commit;
select 'EverMoment - OK' as result;
