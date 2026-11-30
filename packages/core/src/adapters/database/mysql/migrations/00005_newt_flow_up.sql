CREATE TABLE newt_flow (
  id VARCHAR(64) COLLATE utf8mb4_0900_bin PRIMARY KEY,
  version INTEGER NOT NULL,
  name VARCHAR(255) COLLATE utf8mb4_0900_bin NOT NULL,
  `key` VARCHAR(255) COLLATE utf8mb4_0900_bin,
  state VARCHAR(16) COLLATE utf8mb4_0900_bin NOT NULL,
  input JSON NOT NULL,
  scopes JSON NOT NULL,
  steps JSON NOT NULL,
  created_at VARCHAR(32) COLLATE utf8mb4_0900_bin NOT NULL,
  updated_at VARCHAR(32) COLLATE utf8mb4_0900_bin NOT NULL
) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_bin;
CREATE INDEX newt_flow_key ON newt_flow (name, `key`, state);
CREATE INDEX newt_flow_ended ON newt_flow (state, updated_at);
