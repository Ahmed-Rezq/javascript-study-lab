CREATE TABLE students (id TEXT PRIMARY KEY, name TEXT NOT NULL, code TEXT NOT NULL UNIQUE, created TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE sessions (token TEXT PRIMARY KEY, student TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX sessions_expiry ON sessions(expires);
--> statement-breakpoint
CREATE TABLE progress (student TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE, lesson INTEGER NOT NULL, seconds INTEGER NOT NULL DEFAULT 0, watched INTEGER NOT NULL DEFAULT 0, updated TEXT NOT NULL, PRIMARY KEY(student,lesson));
--> statement-breakpoint
CREATE TABLE quiz_attempts (id TEXT PRIMARY KEY, student TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE, lesson INTEGER NOT NULL, selected INTEGER NOT NULL, score INTEGER NOT NULL, attempted TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX quiz_attempts_student ON quiz_attempts(student, attempted);
--> statement-breakpoint
CREATE TABLE limits (bucket TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL);
