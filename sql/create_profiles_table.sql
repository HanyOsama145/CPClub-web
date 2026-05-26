-- Create a unified profiles table for all users (students, coaches, admins)
-- This is the single source of truth for profile photos
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  photo_url TEXT DEFAULT '',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Allow users to read any profile (needed for leaderboard, team views, etc.)
CREATE POLICY "Anyone can view profiles"
  ON profiles FOR SELECT
  USING (true);

-- Allow users to update only their own profile
CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id);

-- Allow users to insert their own profile
CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

-- Allow service role full access (for admin operations)
CREATE POLICY "Service role full access"
  ON profiles FOR ALL
  USING (auth.role() = 'service_role');

-- Migrate existing photos from students table
INSERT INTO profiles (id, photo_url, updated_at)
SELECT id, photo_url, NOW()
FROM students
WHERE photo_url IS NOT NULL AND photo_url != ''
ON CONFLICT (id) DO UPDATE SET photo_url = EXCLUDED.photo_url;

-- Migrate existing photos from users table (coaches/admins)
INSERT INTO profiles (id, photo_url, updated_at)
SELECT id, photo_url, NOW()
FROM users
WHERE photo_url IS NOT NULL AND photo_url != ''
ON CONFLICT (id) DO UPDATE SET photo_url = EXCLUDED.photo_url;
