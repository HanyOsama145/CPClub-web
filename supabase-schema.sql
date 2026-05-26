-- ==========================================
-- CPClub Supabase Database Schema
-- Run this in Supabase SQL Editor
-- ==========================================

-- 1. USERS TABLE (coaches & admins)
create table public.users (
  id uuid references auth.users(id) on delete cascade primary key,
  email text not null,
  name text not null default 'User',
  role text not null default 'member' check (role in ('admin', 'coach', 'member')),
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
declare
  requested_role text := coalesce(new.raw_user_meta_data->>'role', 'student');
begin
  if requested_role = 'coach' then
    insert into public.users (id, email, name, role)
    values (
      new.id,
      new.email,
      coalesce(new.raw_user_meta_data->>'name', 'User'),
      'coach' -- VULNERABILITY FIX: Hardcoded to prevent Poisoned Signup attacks assigning admin
    );
  else
    insert into public.students (id, email, name, registration_number)
    values (
      new.id,
      new.email,
      coalesce(new.raw_user_meta_data->>'name', 'User'),
      coalesce(new.raw_user_meta_data->>'registration_number', 'PENDING')
    );
  end if;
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

-- ==========================================
-- STUDENT ARCHITECTURE
-- ==========================================

-- 7. STUDENTS TABLE (Completely separate from users)
create table public.students (
  id uuid references auth.users(id) on delete cascade primary key,
  name text not null,
  email text not null,
  registration_number text not null,
  level text not null default 'Level 0',
  codeforces_handle text,
  atcoder_handle text,
  points integer default 0,
  role text not null default 'student',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.students enable row level security;

-- Students can read their own data
create policy "Students can read own profile" on public.students
  for select using (auth.uid() = id);

-- Students can insert their own profile (for onboarding)
create policy "Students can insert own profile" on public.students
  for insert with check (auth.uid() = id);

-- Admins can read all student profiles
create policy "Admins can read all students" on public.students
  for select using (
    exists (select 1 from public.users where id = auth.uid() and role = 'admin')
  );


-- VULNERABILITY FIX: Prevent students from cheating points, level, or role
create or replace function public.enforce_student_immutability()
returns trigger as $$
begin
  -- Only allow service_role (backend) or actual admins to change these fields
  if auth.jwt()->>'role' != 'service_role' and not exists (select 1 from public.users where id = auth.uid() and role = 'admin') then
    if new.role is distinct from old.role then new.role := old.role; end if;
    if new.points is distinct from old.points then new.points := old.points; end if;
    if new.level is distinct from old.level then new.level := old.level; end if;
    if new.registration_number is distinct from old.registration_number then new.registration_number := old.registration_number; end if;
  end if;
  return new;
end;
$$ language plpgsql security definer;

create trigger prevent_student_protected_update
  before update on public.students
  for each row execute procedure public.enforce_student_immutability();

-- Students can update their own handles (but the trigger protects points/role/level)
create policy "Students can update own profile" on public.students
  for update using (auth.uid() = id)
  with check (auth.uid() = id);

-- Admins can update any student profile
create policy "Admins can update all students" on public.students
  for update using (
    exists (select 1 from public.users where id = auth.uid() and role = 'admin')
  );

-- 8. SESSIONS TABLE
create table public.sessions (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  description text,
  session_date timestamptz not null,
  room_number text,
  level text not null default 'Level 0',
  session_type text not null default 'Lecture',
  created_at timestamptz default now()
);

alter table public.sessions enable row level security;

create policy "Authenticated users can read sessions" on public.sessions
  for select using (auth.uid() is not null);

create policy "Admins can insert sessions" on public.sessions
  for insert with check (
    exists (select 1 from public.users where id = auth.uid() and role = 'admin')
  );

-- Admins can update/delete sessions
create policy "Admins can update sessions" on public.sessions
  for update using (
    exists (select 1 from public.users where id = auth.uid() and role = 'admin')
  );

create policy "Admins can delete sessions" on public.sessions
  for delete using (
    exists (select 1 from public.users where id = auth.uid() and role = 'admin')
  );

-- 9. STUDENT ANNOUNCEMENTS TABLE
create table if not exists public.student_announcements (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  content text not null,
  level text not null default 'All',
  created_at timestamptz default now()
);

alter table public.student_announcements enable row level security;

create policy "Students can read announcements" on public.student_announcements
  for select using (auth.uid() is not null);

create policy "Admins can manage announcements" on public.student_announcements
  for all using (
    exists (select 1 from public.users where id = auth.uid() and role = 'admin')
  );

-- ==========================================
-- STATS AND TRAINING SHEETS
-- ==========================================

-- 10. TRAINING SHEETS TABLE
create table if not exists public.training_sheets (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  topic text not null,
  link text not null,
  total_problems integer not null default 0,
  level text not null default 'Level 0',
  codeforces_contest_id text,
  vjudge_contest_id text,
  deadline timestamptz,
  created_at timestamptz default now()
);

alter table public.training_sheets enable row level security;

create policy "Everyone can read training sheets" on public.training_sheets
  for select using (auth.uid() is not null);

create policy "Admins can manage training sheets" on public.training_sheets
  for all using (
    exists (select 1 from public.users where id = auth.uid() and role = 'admin')
  );

-- 11. STUDENT SHEET PROGRESS
create table if not exists public.student_sheet_progress (
  id uuid default gen_random_uuid() primary key,
  student_id uuid references public.students(id) on delete cascade not null,
  sheet_id uuid references public.training_sheets(id) on delete cascade not null,
  solved_count integer not null default 0,
  updated_at timestamptz default now(),
  unique(student_id, sheet_id)
);

alter table public.student_sheet_progress enable row level security;

create policy "Students can read own progress" on public.student_sheet_progress
  for select using (auth.uid() = student_id);

create policy "Admins can read all progress" on public.student_sheet_progress
  for select using (
    exists (select 1 from public.users where id = auth.uid() and role = 'admin')
  );

-- 12. STUDENT ACTIVITY (Heatmap/Streak)
create table if not exists public.student_activity (
  id uuid default gen_random_uuid() primary key,
  student_id uuid references public.students(id) on delete cascade not null,
  date date not null,
  solved_count integer not null default 0,
  unique(student_id, date)
);

alter table public.student_activity enable row level security;

create policy "Students can read own activity" on public.student_activity
  for select using (auth.uid() = student_id);

create policy "Admins can read all activity" on public.student_activity
  for select using (
    exists (select 1 from public.users where id = auth.uid() and role = 'admin')
  );
