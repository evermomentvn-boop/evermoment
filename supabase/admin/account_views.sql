-- EverMoment | Chạy bằng postgres trong SQL Editor, PostgreSQL 15+.
-- Chỉ tạo các view quản trị. Không thêm schema này vào Exposed schemas.
begin;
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
         where j.customer_id=c.id) as so_hanh_trinh,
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
commit;

-- Chạy lại riêng phần SELECT để đối chiếu sau khi liên kết Google.
select count(*) filter(where co_google) as da_lien_ket,
       count(*) filter(where not co_google) as chua_lien_ket,
       count(*) filter(where an_danh) as an_danh,
       count(*) as tong_tai_khoan
from em_admin.account_summary;
