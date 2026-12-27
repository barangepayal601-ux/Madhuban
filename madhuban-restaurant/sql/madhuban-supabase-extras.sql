-- =====================================================
-- MADHUBAN RESTAURANT — OPTIONAL SUPABASE EXTRAS
-- Run AFTER your main setup SQL script if you want:
--   1. Realtime incoming orders in Owner Dashboard
--   2. Owner product image uploads (Storage bucket)
--   3. Privacy-safe live status tracking on confirmation page
-- =====================================================

-- 1. ENABLE REALTIME FOR INCOMING ORDERS
alter publication supabase_realtime add table public.orders;

-- 2. CREATE PUBLIC STORAGE BUCKET FOR DISH PHOTOS
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

-- Public read access for menu photos
drop policy if exists "Public view product images" on storage.objects;
create policy "Public view product images"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'product-images');

-- Authenticated restaurant owners can upload/update/delete inside their own folder
drop policy if exists "Owner upload product images" on storage.objects;
create policy "Owner upload product images"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'product-images'
  and (storage.foldername(name))[1] in (
    select restaurant_id::text from public.profiles
    where id = (select auth.uid())
  )
);

drop policy if exists "Owner delete product images" on storage.objects;
create policy "Owner delete product images"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'product-images'
  and (storage.foldername(name))[1] in (
    select restaurant_id::text from public.profiles
    where id = (select auth.uid())
  )
);

-- 3. SECURE ORDER STATUS TRACKING RPC (by exact order UUID)
-- Allows a guest with their own order UUID to see live status without
-- granting anonymous SELECT access on the entire public.orders table.
create or replace function public.get_order_status(p_order_id uuid)
returns table (
  id uuid,
  table_code text,
  customer_name text,
  status text,
  total numeric(10,2),
  notes text,
  created_at timestamptz
)
language sql
security definer
set search_path = ''
as $$
  select
    o.id,
    t.table_code,
    o.customer_name,
    o.status,
    o.total,
    o.notes,
    o.created_at
  from public.orders o
  left join public.dining_tables t on t.id = o.table_id
  where o.id = p_order_id;
$$;

revoke all on function public.get_order_status(uuid) from public;
grant execute on function public.get_order_status(uuid) to anon, authenticated;
