CREATE TABLE newt_agent_turn (
  id TEXT COLLATE "C" PRIMARY KEY,
  version INTEGER NOT NULL,
  agent TEXT COLLATE "C" NOT NULL,
  key TEXT COLLATE "C" NOT NULL,
  state TEXT COLLATE "C" NOT NULL,
  input JSONB NOT NULL,
  output JSONB,
  failure TEXT COLLATE "C",
  usage JSONB,
  calls JSONB NOT NULL,
  ended_at TEXT COLLATE "C",
  created_at TEXT COLLATE "C" NOT NULL,
  updated_at TEXT COLLATE "C" NOT NULL
);
CREATE INDEX newt_agent_turn_key ON newt_agent_turn (agent, key, state);
