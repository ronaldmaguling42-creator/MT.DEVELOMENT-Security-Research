CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE communities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 200),
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TYPE record_status AS ENUM ('draft', 'published', 'archived');
CREATE TYPE record_sensitivity AS ENUM ('public', 'community', 'restricted');
CREATE TYPE consent_status AS ENUM ('pending', 'granted', 'revoked');

CREATE TABLE knowledge_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id UUID NOT NULL REFERENCES communities(id) ON DELETE RESTRICT,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 300),
  description TEXT,
  language TEXT,
  cultural_protocol TEXT,
  origin_note TEXT,
  source_record_id TEXT,
  sensitivity record_sensitivity NOT NULL DEFAULT 'restricted',
  consent_status consent_status NOT NULL DEFAULT 'pending',
  status record_status NOT NULL DEFAULT 'draft',
  steward_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX knowledge_records_community_idx ON knowledge_records (community_id);
CREATE INDEX knowledge_records_visibility_idx
  ON knowledge_records (status, consent_status, sensitivity);

CREATE TABLE record_contributions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id UUID NOT NULL REFERENCES knowledge_records(id) ON DELETE CASCADE,
  contributor_name TEXT NOT NULL,
  role TEXT,
  attribution TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE access_grants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id UUID NOT NULL REFERENCES knowledge_records(id) ON DELETE CASCADE,
  principal_id TEXT NOT NULL,
  granted_by TEXT NOT NULL,
  purpose TEXT,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  record_id UUID REFERENCES knowledge_records(id) ON DELETE SET NULL,
  community_id UUID REFERENCES communities(id) ON DELETE SET NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
