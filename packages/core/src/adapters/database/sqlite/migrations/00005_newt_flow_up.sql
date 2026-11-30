CREATE TABLE newt_flow (
  id TEXT PRIMARY KEY,
  version INTEGER NOT NULL,
  name TEXT NOT NULL,
  key TEXT,
  state TEXT NOT NULL,
  input JSON NOT NULL,
  scopes JSON NOT NULL,
  steps JSON NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX newt_flow_key ON newt_flow (name, key, state);
CREATE INDEX newt_flow_ended ON newt_flow (state, updated_at);
