-- Brand Wrapped schema. Tokens are stored only as AES-256-GCM ciphertext.
CREATE TABLE IF NOT EXISTS oauth_states (
  state TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  used_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS connections (
  id TEXT PRIMARY KEY,
  meta_user_id TEXT NOT NULL,
  client_business_id TEXT,
  token_enc TEXT NOT NULL,
  token_type TEXT NOT NULL DEFAULT 'bearer',
  expires_at TIMESTAMPTZ,
  scopes TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS connections_meta_user_idx ON connections (meta_user_id);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  connection_id TEXT NOT NULL REFERENCES connections(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS wraps (
  id TEXT PRIMARY KEY,
  connection_id TEXT REFERENCES connections(id) ON DELETE CASCADE,
  year INT NOT NULL,
  selection JSONB NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'queued',
  progress TEXT,
  error TEXT,
  dataset JSONB,
  digest JSONB,
  recap JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  synced_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS wraps_connection_idx ON wraps (connection_id);

CREATE TABLE IF NOT EXISTS shares (
  slug TEXT PRIMARY KEY,
  wrap_id TEXT REFERENCES wraps(id) ON DELETE CASCADE,
  demo_brand TEXT,
  snapshot JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  views INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS ai_runs (
  id BIGSERIAL PRIMARY KEY,
  subject TEXT NOT NULL,
  ip_hash TEXT,
  mode TEXT NOT NULL,
  input_hash TEXT NOT NULL,
  output JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ai_runs_created_idx ON ai_runs (created_at);
CREATE INDEX IF NOT EXISTS ai_runs_input_idx ON ai_runs (input_hash);

CREATE TABLE IF NOT EXISTS deletion_requests (
  code TEXT PRIMARY KEY,
  meta_user_id TEXT,
  source TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);
