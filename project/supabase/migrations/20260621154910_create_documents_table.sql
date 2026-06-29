/*
# Create documents table for document analysis

1. New Tables
- `documents`
  - `id` (uuid, primary key)
  - `user_id` (uuid, references auth.users)
  - `name` (text, document name)
  - `type` (text, document type: aadhaar, pan, income, community, photo, other)
  - `status` (text: valid, invalid, expired, needs_renewal, pending)
  - `expiry_date` (date, when document expires)
  - `issue_date` (date, when document was issued)
  - `renewal_date` (date, when document was last renewed)
  - `police_case_status` (text: none, pending, resolved, under_investigation)
  - `police_case_details` (text, details about any police case)
  - `verification_source` (text, source of verification data)
  - `issues` (text[], array of issues found)
  - `score` (integer, approval readiness score 0-100)
  - `file_url` (text, uploaded file URL)
  - `created_at` (timestamp)
  - `updated_at` (timestamp)

2. Security
- Enable RLS on `documents`.
- Owner-scoped CRUD: each authenticated user can only access their own documents.
*/

CREATE TABLE IF NOT EXISTS documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  type text NOT NULL DEFAULT 'other',
  status text NOT NULL DEFAULT 'pending',
  expiry_date date,
  issue_date date,
  renewal_date date,
  police_case_status text DEFAULT 'none',
  police_case_details text,
  verification_source text,
  issues text[] DEFAULT '{}',
  score integer DEFAULT 0,
  file_url text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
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
