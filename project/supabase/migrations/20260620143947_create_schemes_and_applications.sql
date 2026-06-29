/*
# Create schemes, applications, and related tables for YojnaSetu

1. New Tables
- `schemes`: Stores government scheme information
  - `id` (uuid, primary key)
  - `name` (text, not null)
  - `description` (text)
  - `department` (text)
  - `category` (text)
  - `state` (text)
  - `eligibility_criteria` (jsonb)
  - `benefits` (jsonb array)
  - `required_documents` (jsonb array)
  - `last_date` (text)
  - `application_link` (text)
  - `approval_probability` (integer)
  - `created_at` (timestamptz)

- `applications`: Tracks user applications for schemes
  - `id` (uuid, primary key)
  - `user_id` (uuid, references auth.users)
  - `scheme_id` (uuid, references schemes)
  - `scheme_name` (text)
  - `status` (text enum)
  - `progress` (integer)
  - `submitted_at` (timestamptz)
  - `updated_at` (timestamptz)

- `saved_schemes`: User bookmarked schemes
  - `id` (uuid, primary key)
  - `user_id` (uuid, references auth.users)
  - `scheme_id` (uuid, references schemes)
  - `created_at` (timestamptz)

- `documents`: User uploaded documents
  - `id` (uuid, primary key)
  - `user_id` (uuid, references auth.users)
  - `name` (text)
  - `type` (text)
  - `url` (text)
  - `status` (text)
  - `issues` (jsonb array)
  - `score` (integer)
  - `uploaded_at` (timestamptz)

- `notifications`: User notifications
  - `id` (uuid, primary key)
  - `user_id` (uuid, references auth.users)
  - `title` (text)
  - `message` (text)
  - `type` (text)
  - `read` (boolean)
  - `created_at` (timestamptz)

2. Security
- Enable RLS on all tables
- Users can only access their own data
*/

-- Schemes table
CREATE TABLE IF NOT EXISTS schemes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  department text,
  category text,
  state text,
  eligibility_criteria jsonb DEFAULT '{}',
  benefits jsonb DEFAULT '[]',
  required_documents jsonb DEFAULT '[]',
  last_date text,
  application_link text,
  approval_probability integer,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE schemes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_schemes" ON schemes;
CREATE POLICY "select_schemes" ON schemes FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "insert_schemes" ON schemes;
CREATE POLICY "insert_schemes" ON schemes FOR INSERT
  TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "update_schemes" ON schemes;
CREATE POLICY "update_schemes" ON schemes FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "delete_schemes" ON schemes;
CREATE POLICY "delete_schemes" ON schemes FOR DELETE
  TO authenticated USING (true);

-- Applications table
CREATE TABLE IF NOT EXISTS applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  scheme_id uuid REFERENCES schemes(id) ON DELETE SET NULL,
  scheme_name text,
  status text DEFAULT 'submitted',
  progress integer DEFAULT 0,
  submitted_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_applications" ON applications;
CREATE POLICY "select_own_applications" ON applications FOR SELECT
  TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_applications" ON applications;
CREATE POLICY "insert_own_applications" ON applications FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_applications" ON applications;
CREATE POLICY "update_own_applications" ON applications FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_applications" ON applications;
CREATE POLICY "delete_own_applications" ON applications FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

-- Saved schemes table
CREATE TABLE IF NOT EXISTS saved_schemes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  scheme_id uuid REFERENCES schemes(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, scheme_id)
);

ALTER TABLE saved_schemes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_saved" ON saved_schemes;
CREATE POLICY "select_own_saved" ON saved_schemes FOR SELECT
  TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_saved" ON saved_schemes;
CREATE POLICY "insert_own_saved" ON saved_schemes FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_saved" ON saved_schemes;
CREATE POLICY "delete_own_saved" ON saved_schemes FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

-- Documents table
CREATE TABLE IF NOT EXISTS documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text,
  type text,
  url text,
  status text DEFAULT 'pending',
  issues jsonb DEFAULT '[]',
  score integer,
  uploaded_at timestamptz DEFAULT now()
);

ALTER TABLE documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_documents" ON documents;
CREATE POLICY "select_own_documents" ON documents FOR SELECT
  TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_documents" ON documents;
CREATE POLICY "insert_own_documents" ON documents FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_documents" ON documents;
CREATE POLICY "update_own_documents" ON documents FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_documents" ON documents;
CREATE POLICY "delete_own_documents" ON documents FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

-- Notifications table
CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title text,
  message text,
  type text DEFAULT 'update',
  read boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "select_own_notifications" ON notifications;
CREATE POLICY "select_own_notifications" ON notifications FOR SELECT
  TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_notifications" ON notifications;
CREATE POLICY "insert_own_notifications" ON notifications FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_notifications" ON notifications;
CREATE POLICY "update_own_notifications" ON notifications FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_notifications" ON notifications;
CREATE POLICY "delete_own_notifications" ON notifications FOR DELETE
  TO authenticated USING (auth.uid() = user_id);
