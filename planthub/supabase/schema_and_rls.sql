-- ============================================================
-- Greenera Foundation (PlantHub) — Supabase Schema & RLS Setup
-- Run in: Supabase Dashboard -> SQL Editor (Role: postgres)
-- ============================================================

-- 1) Admin helper function (reads server-side app_metadata OR owner email)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin'
    or lower(coalesce(auth.jwt() ->> 'email', '')) = 'rishabhkashyap87134@gmail.com';
$$;

-- Ensure the owner account has confirmed email & server-side admin role
-- (Only succeeds when run as postgres role in SQL Editor)
update auth.users
set email_confirmed_at = coalesce(email_confirmed_at, now()),
    raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
where lower(email) = 'rishabhkashyap87134@gmail.com';

-- 2) Extend existing orders table safely (idempotent)
alter table if exists public.orders
  add column if not exists user_id uuid references auth.users(id) on delete set null,
  add column if not exists customer_name text,
  add column if not exists customer_email text,
  add column if not exists customer_phone text,
  add column if not exists shipping_address text,
  add column if not exists payment_method text default 'razorpay',
  add column if not exists payment_id text,
  add column if not exists coupon_code text,
  add column if not exists discount_amount numeric default 0,
  add column if not exists is_gift boolean default false,
  add column if not exists gift_message text;

-- 3) Create central tables for customer inquiries, feedback & bulk quotes
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  name text not null,
  email text not null,
  subject text not null,
  message text not null,
  status text not null default 'open',
  created_at timestamptz not null default now()
);

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  rating integer not null check (rating >= 1 and rating <= 5),
  category text not null,
  message text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.gift_quotes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  name text not null,
  company text,
  email text not null,
  phone text not null,
  details text not null,
  status text not null default 'new',
  created_at timestamptz not null default now()
);

-- 4) Enable Row Level Security (RLS) on ALL tables
alter table if exists public.products enable row level security;
alter table if exists public.orders enable row level security;
alter table if exists public.order_items enable row level security;
alter table if exists public.contact_messages enable row level security;
alter table if exists public.feedback enable row level security;
alter table if exists public.gift_quotes enable row level security;

-- 5) Drop old policies safely so this script can be re-run cleanly
drop policy if exists "products_public_read" on public.products;
drop policy if exists "products_admin_write" on public.products;
drop policy if exists "orders_owner_or_admin_read" on public.orders;
drop policy if exists "orders_user_insert" on public.orders;
drop policy if exists "orders_admin_update" on public.orders;
drop policy if exists "orders_admin_delete" on public.orders;
drop policy if exists "order_items_owner_or_admin_read" on public.order_items;
drop policy if exists "order_items_user_insert" on public.order_items;
drop policy if exists "order_items_admin_modify" on public.order_items;
drop policy if exists "contact_public_insert" on public.contact_messages;
drop policy if exists "contact_admin_read" on public.contact_messages;
drop policy if exists "contact_admin_modify" on public.contact_messages;
drop policy if exists "feedback_public_insert" on public.feedback;
drop policy if exists "feedback_admin_read" on public.feedback;
drop policy if exists "gift_quotes_public_insert" on public.gift_quotes;
drop policy if exists "gift_quotes_admin_read" on public.gift_quotes;
drop policy if exists "gift_quotes_admin_modify" on public.gift_quotes;

-- 6) Least-privilege RLS Policies

-- PRODUCTS: everyone can view catalog; ONLY admin can create/edit/delete
create policy "products_public_read"
  on public.products for select
  using (true);

create policy "products_admin_write"
  on public.products for all
  using (public.is_admin())
  with check (public.is_admin());

-- ORDERS: owner or admin can read; authenticated users can insert own orders; ONLY admin can update/delete
create policy "orders_owner_or_admin_read"
  on public.orders for select
  using (public.is_admin() or auth.uid() = user_id);

create policy "orders_user_insert"
  on public.orders for insert
  with check (auth.uid() is not null and (user_id is null or user_id = auth.uid()));

create policy "orders_admin_update"
  on public.orders for update
  using (public.is_admin())
  with check (public.is_admin());

create policy "orders_admin_delete"
  on public.orders for delete
  using (public.is_admin());

-- ORDER ITEMS: tied to parent order ownership or admin
create policy "order_items_owner_or_admin_read"
  on public.order_items for select
  using (
    public.is_admin()
    or exists (
      select 1 from public.orders o
      where o.id = order_items.order_id
        and o.user_id = auth.uid()
    )
  );

create policy "order_items_user_insert"
  on public.order_items for insert
  with check (
    public.is_admin()
    or exists (
      select 1 from public.orders o
      where o.id = order_items.order_id
        and o.user_id = auth.uid()
    )
  );

create policy "order_items_admin_modify"
  on public.order_items for all
  using (public.is_admin())
  with check (public.is_admin());

-- CONTACT MESSAGES: anyone can submit; ONLY admin can read/update/delete
create policy "contact_public_insert"
  on public.contact_messages for insert
  with check (true);

create policy "contact_admin_read"
  on public.contact_messages for select
  using (public.is_admin());

create policy "contact_admin_modify"
  on public.contact_messages for all
  using (public.is_admin())
  with check (public.is_admin());

-- FEEDBACK: anyone can submit; ONLY admin can read
create policy "feedback_public_insert"
  on public.feedback for insert
  with check (true);

create policy "feedback_admin_read"
  on public.feedback for select
  using (public.is_admin());

-- GIFT QUOTES: anyone can submit; ONLY admin can read/update/delete
create policy "gift_quotes_public_insert"
  on public.gift_quotes for insert
  with check (true);

create policy "gift_quotes_admin_read"
  on public.gift_quotes for select
  using (public.is_admin());

create policy "gift_quotes_admin_modify"
  on public.gift_quotes for all
  using (public.is_admin())
  with check (public.is_admin());
