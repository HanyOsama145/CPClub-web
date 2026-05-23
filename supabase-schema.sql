-- ==========================================
-- CPClub Supabase Database Schema
-- Run this in Supabase SQL Editor
-- ==========================================

-- 1. USERS TABLE (coaches & admins)
create table public.users (
  id uuid references auth.users(id) on delete cascade primary key,
  email text not null,
  name text not null default 'User',
  role text not null default 'coach' check (role in ('admin', 'coach', 'member')),
  phone text,
  bio text,
  photo_url text,
  is_also_coach boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Enable RLS
alter table public.users enable row level security;

-- Users can read all users (needed for admin to see coaches)
create policy "Users can read all users" on public.users
  for select using (auth.uid() is not null);

-- Users can update their own profile
create policy "Users can update own profile" on public.users
  for update using (auth.uid() = id);

-- Users can insert their own profile (on signup)
create policy "Users can insert own profile" on public.users
  for insert with check (auth.uid() = id);

-- VULNERABILITY FIX: Prevent users from updating their own role (Privilege Escalation)
create or replace function public.enforce_role_immutability()
returns trigger as $$
begin
  -- If the user is trying to change their role, and they are not a service_role (backend server)
  if new.role is distinct from old.role and auth.jwt()->>'role' != 'service_role' then
    -- Force the role to stay the same
    new.role := old.role;
  end if;
  return new;
end;
$$ language plpgsql security definer;

create trigger prevent_role_update
  before update on public.users
  for each row execute procedure public.enforce_role_immutability();

-- 2. TASKS TABLE
create table public.tasks (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  type text not null default 'PowerPoint',
  deadline date,
  assigned_to uuid[] default '{}',
  level text,
  status text not null default 'pending',
  comment text,
  notes text,
  session_type text[] default '{}',
  extra_type text,
  sheet_number text,
  upsolving_recorded boolean default false,
  excuses jsonb default '[]',
  created_by uuid references public.users(id),
  completed_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Enable RLS
alter table public.tasks enable row level security;

-- All authenticated users can read all tasks
create policy "Authenticated users can read tasks" on public.tasks
  for select using (auth.uid() is not null);

-- Admins can insert tasks
create policy "Admins can insert tasks" on public.tasks
  for insert with check (
    exists (select 1 from public.users where id = auth.uid() and role = 'admin')
  );

-- Admins can update any task, coaches can update tasks assigned to them
create policy "Users can update tasks" on public.tasks
  for update using (
    exists (select 1 from public.users where id = auth.uid() and role = 'admin')
    or auth.uid() = any(assigned_to)
  );

-- Admins can delete tasks
create policy "Admins can delete tasks" on public.tasks
  for delete using (
    exists (select 1 from public.users where id = auth.uid() and role = 'admin')
  );

-- 3. NOTIFICATIONS TABLE
create table public.notifications (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.users(id) on delete cascade not null,
  type text not null default 'general',
  title text not null,
  message text not null,
  data jsonb default '{}',
  read boolean default false,
  read_at timestamptz,
  created_at timestamptz default now()
);

-- Enable RLS
alter table public.notifications enable row level security;

-- Users can read their own notifications
create policy "Users can read own notifications" on public.notifications
  for select using (auth.uid() = user_id);

-- Admins can insert notifications for anyone
create policy "Admins can insert notifications" on public.notifications
  for insert with check (
    exists (select 1 from public.users where id = auth.uid() and role = 'admin')
  );

-- Users can update their own notifications (mark as read)
create policy "Users can update own notifications" on public.notifications
  for update using (auth.uid() = user_id);

-- Users can delete their own notifications
create policy "Users can delete own notifications" on public.notifications
  for delete using (auth.uid() = user_id);

-- 4. ENABLE REALTIME
alter publication supabase_realtime add table public.tasks;
alter publication supabase_realtime add table public.notifications;
alter publication supabase_realtime add table public.users;

-- 5. AUTO-CREATE USER PROFILE ON SIGNUP
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.users (id, email, name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'name', 'User'),
    'coach' -- VULNERABILITY FIX: Hardcoded to prevent Poisoned Signup attacks
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 6. SITE CONFIGURATION TABLE
create table public.site_config (
  id integer primary key default 1 check (id = 1), -- Ensure only one row exists
  registration_open boolean default false,
  season text default '2024'
);

-- Insert default row
insert into public.site_config (id, registration_open, season) values (1, false, '2024') on conflict do nothing;

-- Enable RLS
alter table public.site_config enable row level security;

-- Security Policy: Anyone can read the config
create policy "Anyone can read config" on public.site_config
  for select using (true);

-- Security Policy: Only admins can update the config
create policy "Admins can update config" on public.site_config
  for update using (
    exists (select 1 from public.users where id = auth.uid() and role = 'admin')
  );

-- 7. REGISTRATIONS TABLE
create table public.registrations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text not null,
  college text not null,
  year text not null,
  level text not null,
  season text not null,
  status text default 'pending',
  created_at timestamptz default now()
);

-- Enable RLS
alter table public.registrations enable row level security;

-- Security Policy: Anyone can insert (public form)
create policy "Anyone can submit registration" on public.registrations
  for insert with check (true);

-- Security Policy: Only admins can read registrations
create policy "Admins can view registrations" on public.registrations
  for select using (
    exists (select 1 from public.users where id = auth.uid() and role = 'admin')
  );

-- Security Policy: Only admins can update/delete
create policy "Admins can update registrations" on public.registrations
  for update using (
    exists (select 1 from public.users where id = auth.uid() and role = 'admin')
  );
create policy "Admins can delete registrations" on public.registrations
  for delete using (
    exists (select 1 from public.users where id = auth.uid() and role = 'admin')
  );
