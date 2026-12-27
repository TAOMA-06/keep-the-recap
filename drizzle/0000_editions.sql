CREATE TABLE IF NOT EXISTS editions (
  id TEXT PRIMARY KEY NOT NULL,
  revision INTEGER NOT NULL,
  variant TEXT NOT NULL,
  wide TEXT NOT NULL,
  narrow TEXT NOT NULL,
  decision TEXT NOT NULL,
  touched INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS editions_touched ON editions(touched);

