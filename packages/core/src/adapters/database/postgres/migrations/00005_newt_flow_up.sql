CREATE TABLE newt_flow (
  id TEXT COLLATE "C" PRIMARY KEY,
  version INTEGER NOT NULL,
  name TEXT COLLATE "C" NOT NULL,
  key TEXT COLLATE "C",
  state TEXT COLLATE "C" NOT NULL,
  input JSONB NOT NULL,
  scopes JSONB NOT NULL,
  steps JSONB NOT NULL,
  created_at TEXT COLLATE "C" NOT NULL,
  updated_at TEXT COLLATE "C" NOT NULL
);
CREATE INDEX newt_flow_key ON newt_flow (name, key, state);
CREATE INDEX newt_flow_ended ON newt_flow (state, updated_at);
