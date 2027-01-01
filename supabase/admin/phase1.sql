-- Chỉ chạy sau khi đã cài 202612270001_family_entry.sql.
-- Cập nhật hàm tạo Nhà và danh sách quản trị, giữ nguyên dữ liệu cũ.
-- Preserve existing names and memberships. Use the submitted name for a
-- pre-created default household only on the owner's first setup.
begin;
create or replace function public.em_family_entry(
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
    select * into house from public.households where created_by=uid_now
      order by created_at,id limit 1 for update;
    if not found then
      insert into public.households(name,created_by) values(trim(label),uid_now) returning * into house;
    elsif house.name = 'Nhà của mình' and not exists (
      select 1 from public.em_family_details d
      where d.account=uid_now and d.home=house.id::text
    ) and not exists (
      select 1 from public.household_members m
      where m.household_id=house.id and m.user_id<>uid_now
    ) then
      update public.households h set name=trim(label)
        where h.id=house.id and h.created_by=uid_now returning h.* into house;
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
-- EverMoment | Chạy bằng postgres trong SQL Editor, PostgreSQL 15+.
-- Chỉ tạo các view quản trị. Không thêm schema này vào Exposed schemas.

create schema if not exists em_admin;
revoke all on schema em_admin from public, anon, authenticated;

create or replace view em_admin.account_summary
with (security_invoker = true) as
select u.id as uid, c.customer_code as ma_ev, h.name as ten_nha,
       u.email, u.is_anonymous as an_danh,
       exists(select 1 from auth.identities i
              where i.user_id=u.id and i.provider='google') as co_google,
       u.created_at as ngay_tao, u.last_sign_in_at as dang_nhap_gan_nhat,
       (select count(*) from public.household_members m
         where m.household_id=h.id and m.user_id<>u.id) as thanh_vien_khac,
       (select count(*) from public.journeys j
         where j.customer_id::text=c.id::text) as so_hanh_trinh,
       (select coalesce(sum((o.metadata->>'size')::numeric),0)
          from storage.objects o where o.bucket_id='memories'
           and o.owner_id=u.id::text) as dung_luong_so_huu_bytes
from auth.users u
left join lateral (
  select id, customer_code from public.customers
  where auth_user_id::text=u.id::text order by created_at,id limit 1
) c on true
left join lateral (
  select id,name from public.households where created_by=u.id
  order by created_at,id limit 1
) h on true;

create or replace view em_admin.users_google with (security_invoker=true)
as select * from em_admin.account_summary where co_google;
create or replace view em_admin.users_unlinked with (security_invoker=true)
as select * from em_admin.account_summary where not co_google;
revoke all on em_admin.account_summary, em_admin.users_google, em_admin.users_unlinked
from public, anon, authenticated;
do $$
begin
  if exists (
    select 1 from (values ('anon'),('authenticated')) as client(role_name)
    where has_schema_privilege(client.role_name::name,'em_admin','USAGE')
  ) then raise exception 'Unexpected client access to em_admin'; end if;
  if (select count(*) from em_admin.users_google) +
     (select count(*) from em_admin.users_unlinked) <> (select count(*) from auth.users)
  then raise exception 'Account counts do not match'; end if;
end; $$;
commit;

-- Chạy lại riêng phần SELECT để đối chiếu sau khi liên kết Google.
select count(*) filter(where co_google) as da_lien_ket,
       count(*) filter(where not co_google) as chua_lien_ket,
       count(*) filter(where an_danh) as an_danh,
       count(*) as tong_tai_khoan
from em_admin.account_summary;

