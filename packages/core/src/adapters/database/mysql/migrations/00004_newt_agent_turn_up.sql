CREATE TABLE newt_agent_turn (
  id VARCHAR(64) COLLATE utf8mb4_0900_bin PRIMARY KEY,
  version INTEGER NOT NULL,
  agent VARCHAR(255) COLLATE utf8mb4_0900_bin NOT NULL,
  `key` VARCHAR(255) COLLATE utf8mb4_0900_bin NOT NULL,
  state VARCHAR(16) COLLATE utf8mb4_0900_bin NOT NULL,
  input JSON NOT NULL,
  output JSON,
  failure VARCHAR(255) COLLATE utf8mb4_0900_bin,
  `usage` JSON,
  calls JSON NOT NULL,
  ended_at VARCHAR(32) COLLATE utf8mb4_0900_bin,
  created_at VARCHAR(32) COLLATE utf8mb4_0900_bin NOT NULL,
  updated_at VARCHAR(32) COLLATE utf8mb4_0900_bin NOT NULL
) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_bin;
CREATE INDEX newt_agent_turn_key ON newt_agent_turn (agent, `key`, state);
