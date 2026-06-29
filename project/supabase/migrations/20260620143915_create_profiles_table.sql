/*
# Create profiles table for YojnaSetu

1. New Tables
- `profiles`: Stores extended user profile information
  - `id` (uuid, primary key, references auth.users)
  - `email` (text, unique)
  - `name` (text)
  - `mobile` (text)
  - `state` (text)
  - `district` (text)
  - `occupation` (text)
  - `age` (integer, nullable)
  - `gender` (text, nullable)
  - `income` (integer, nullable)
  - `education` (text, nullable)
  - `category` (text, nullable)
  - `disability_status` (boolean, default false)
  - `farmer_status` (boolean, default false)
  - `student_status` (boolean, default false)
  - `entrepreneur_status` (boolean, default false)
  - `created_at` (timestamptz, default now())

2. Security
- Enable RLS on `profiles`
- Users can only access their own profile data
- Profile creation is handled via trigger on auth.users
*/

CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  name text NOT NULL,
  mobile text NOT NULL,
  state text NOT NULL,
  district text NOT NULL,
  occupation text NOT NULL,
  age integer,
  gender text,
  income integer,
  education text,
  category text,
  disability_status boolean DEFAULT false,
  farmer_status boolean DEFAULT false,
  student_status boolean DEFAULT false,
  entrepreneur_status boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_profile" ON profiles;
CREATE POLICY "select_own_profile" ON profiles FOR SELECT
  TO authenticated USING (auth.uid() = id);

DROP POLICY IF EXISTS "insert_own_profile" ON profiles;
CREATE POLICY "insert_own_profile" ON profiles FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "update_own_profile" ON profiles;
CREATE POLICY "update_own_profile" ON profiles FOR UPDATE
  TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "delete_own_profile" ON profiles;
CREATE POLICY "delete_own_profile" ON profiles FOR DELETE
  TO authenticated USING (auth.uid() = id);

-- Trigger to create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, name, mobile, state, district, occupation)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', ''),
    COALESCE(NEW.raw_user_meta_data->>'mobile', ''),
    COALESCE(NEW.raw_user_meta_data->>'state', ''),
    COALESCE(NEW.raw_user_meta_data->>'district', ''),
    COALESCE(NEW.raw_user_meta_data->>'occupation', '')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
