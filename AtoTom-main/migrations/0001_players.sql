CREATE TABLE IF NOT EXISTS atotom_players (
  player TEXT PRIMARY KEY, last_seen INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS browser_players (
  game TEXT NOT NULL, browser_key TEXT NOT NULL, last_seen INTEGER NOT NULL,
  PRIMARY KEY (game, browser_key)
);
