CREATE TABLE newt_agent_turn (
  id TEXT PRIMARY KEY,
  version INTEGER NOT NULL,
  agent TEXT NOT NULL,
  key TEXT NOT NULL,
  state TEXT NOT NULL,
  input JSON NOT NULL,
  output JSON,
  failure TEXT,
  usage JSON,
  calls JSON NOT NULL,
  ended_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX newt_agent_turn_key ON newt_agent_turn (agent, key, state);
