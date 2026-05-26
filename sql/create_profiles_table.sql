-- Create a unified profiles table for all users (students, coaches, admins)
-- This is the single source of truth for profile photos

-- 1. Create table
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  photo_url TEXT DEFAULT '',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Enable RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- 3. Drop any existing policies (safe to re-run)
DROP POLICY IF EXISTS "Anyone can view profiles" ON profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;
DROP POLICY IF EXISTS "Service role full access" ON profiles;
DROP POLICY IF EXISTS "profiles_select" ON profiles;
DROP POLICY IF EXISTS "profiles_insert" ON profiles;
DROP POLICY IF EXISTS "profiles_update" ON profiles;

-- 4. Create proper policies for authenticated users
CREATE POLICY "profiles_select"
  ON profiles FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "profiles_insert"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "profiles_update"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- 5. Also allow anon read access (for public leaderboards etc.)
CREATE POLICY "profiles_anon_select"
  ON profiles FOR SELECT
  TO anon
  USING (true);

-- 6. Migrate existing photos from students table
INSERT INTO profiles (id, photo_url, updated_at)
SELECT id, photo_url, NOW()
FROM students
WHERE photo_url IS NOT NULL AND photo_url != ''
ON CONFLICT (id) DO UPDATE SET photo_url = EXCLUDED.photo_url;

-- 7. Migrate existing photos from users table (coaches/admins)
-- This will overwrite student photo if same user exists in both tables
INSERT INTO profiles (id, photo_url, updated_at)
SELECT id, photo_url, NOW()
FROM users
WHERE photo_url IS NOT NULL AND photo_url != ''
ON CONFLICT (id) DO UPDATE SET photo_url = EXCLUDED.photo_url;
