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
commit;
