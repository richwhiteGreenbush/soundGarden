-- Sound Library schema (plan §6c, first draft).
-- TODO (plan §6c "Step 0"): align names and patterns with Edusim's worlds / Stages databases before launch.
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- One row per shared garden. The garden recipe (garden_json) is stored, never audio.
CREATE TABLE IF NOT EXISTS sounds (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  share_code     TEXT    NOT NULL UNIQUE,                 -- kid-friendly code, e.g. neon-tulip-42
  edit_key_hash  TEXT    NOT NULL,                        -- password_hash() of the edit key kept in the maker's browser
  title          TEXT    NOT NULL,                        -- word-filtered
  blurb          TEXT    NOT NULL DEFAULT '',             -- optional one-line description (curated songs)
  maker_name     TEXT    NOT NULL,                        -- random maker name ("Brave Otter 42"), never a real name
  garden_json    TEXT    NOT NULL,                        -- the full garden file (plan §6)
  gardener       TEXT    NOT NULL,                        -- one of the 10 gardener ids
  tempo          INTEGER NOT NULL,
  scale          TEXT    NOT NULL DEFAULT 'major_pentatonic',
  length_beats   INTEGER NOT NULL DEFAULT 8,              -- songs written for 16 steps of 8th notes = 8 beats (grid is now 22 steps = 11 beats)
  tags           TEXT    NOT NULL DEFAULT '',             -- space-separated mood/style tags: happy calm spooky funky dreamy bouncy
  plant_mix      TEXT    NOT NULL DEFAULT '{}',           -- JSON counts per family, e.g. {"flower":6,"mushroom":4}
  has_drums      INTEGER NOT NULL DEFAULT 0,
  has_melody     INTEGER NOT NULL DEFAULT 0,
  thumbnail_path TEXT,                                    -- small snapshot taken in the browser when sharing
  visibility     TEXT    NOT NULL DEFAULT 'unlisted' CHECK (visibility IN ('unlisted', 'public')),
  status         TEXT    NOT NULL DEFAULT 'pending'  CHECK (status IN ('pending', 'approved', 'hidden')),
  featured       INTEGER NOT NULL DEFAULT 0,              -- pinned to the Featured row (0 = no, higher = earlier)
  curated        INTEGER NOT NULL DEFAULT 0,              -- made by the Inventorium Labs team
  remix_of       TEXT REFERENCES sounds(share_code) ON DELETE SET NULL,
  remix_count    INTEGER NOT NULL DEFAULT 0,
  play_count     INTEGER NOT NULL DEFAULT 0,
  heart_count    INTEGER NOT NULL DEFAULT 0,
  created_at     TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at     TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS sounds_library ON sounds (visibility, status, created_at DESC);
CREATE INDEX IF NOT EXISTS sounds_featured ON sounds (featured DESC) WHERE featured > 0;
CREATE INDEX IF NOT EXISTS sounds_remix_of ON sounds (remix_of);

-- Full-text search on title, maker name and tags (kept in sync by triggers).
CREATE VIRTUAL TABLE IF NOT EXISTS sounds_fts USING fts5(
  title, maker_name, tags,
  content = 'sounds', content_rowid = 'id',
  tokenize = 'unicode61 remove_diacritics 2'
);

CREATE TRIGGER IF NOT EXISTS sounds_ai AFTER INSERT ON sounds BEGIN
  INSERT INTO sounds_fts (rowid, title, maker_name, tags) VALUES (new.id, new.title, new.maker_name, new.tags);
END;
CREATE TRIGGER IF NOT EXISTS sounds_ad AFTER DELETE ON sounds BEGIN
  INSERT INTO sounds_fts (sounds_fts, rowid, title, maker_name, tags) VALUES ('delete', old.id, old.title, old.maker_name, old.tags);
END;
CREATE TRIGGER IF NOT EXISTS sounds_au AFTER UPDATE OF title, maker_name, tags ON sounds BEGIN
  INSERT INTO sounds_fts (sounds_fts, rowid, title, maker_name, tags) VALUES ('delete', old.id, old.title, old.maker_name, old.tags);
  INSERT INTO sounds_fts (rowid, title, maker_name, tags) VALUES (new.id, new.title, new.maker_name, new.tags);
END;

-- "Report this" button.
CREATE TABLE IF NOT EXISTS reports (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  sound_id   INTEGER NOT NULL REFERENCES sounds(id) ON DELETE CASCADE,
  reason     TEXT    NOT NULL,
  created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  resolved   INTEGER NOT NULL DEFAULT 0
);

-- Simple rate limiting for plays and hearts (hashed IP + day, no raw IPs stored).
CREATE TABLE IF NOT EXISTS counters (
  sound_id  INTEGER NOT NULL REFERENCES sounds(id) ON DELETE CASCADE,
  kind      TEXT    NOT NULL CHECK (kind IN ('play', 'heart')),
  visitor   TEXT    NOT NULL,
  day       TEXT    NOT NULL,
  PRIMARY KEY (sound_id, kind, visitor, day)
);
