import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

/** SQLite lives in a single file; LINGOCAT_DB lets tests point at a throwaway database. */
export const DB_PATH = resolve(process.env.LINGOCAT_DB ?? 'lingocat.db')

export type ProfileRow = { id: string; name: string; createdAt: string; updatedAt: string }
export type CardRow = {
  id: string
  profileId: string
  polish: string
  english: string
  emoji: string
  category: string
  image?: string | null
  studySet?: string | null
  level: number
  dueAt: string
}
export type SnapshotRow = { id: string; profileId: string; takenAt: string; data: string }

mkdirSync(dirname(DB_PATH), { recursive: true })
export const db = new DatabaseSync(DB_PATH)

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS profiles (
    id        TEXT PRIMARY KEY,
    name      TEXT NOT NULL UNIQUE,
    createdAt TEXT NOT NULL,
    updatedAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS cards (
    id        TEXT NOT NULL,
    profileId TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    polish    TEXT NOT NULL,
    english   TEXT NOT NULL,
    emoji     TEXT NOT NULL DEFAULT '',
    category  TEXT NOT NULL DEFAULT '',
    image     TEXT,
    studySet  TEXT,
    level     INTEGER NOT NULL DEFAULT 0,
    dueAt     TEXT NOT NULL,
    PRIMARY KEY (profileId, id)
  );

  CREATE TABLE IF NOT EXISTS progress (
    profileId TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
    data      TEXT NOT NULL,
    updatedAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS snapshots (
    id        TEXT PRIMARY KEY,
    profileId TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    takenAt   TEXT NOT NULL,
    data      TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS cards_by_profile ON cards(profileId);
  CREATE INDEX IF NOT EXISTS snapshots_by_profile ON snapshots(profileId, takenAt DESC);
`)

export const now = () => new Date().toISOString()

export function newId(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`
}
