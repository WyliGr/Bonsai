import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { getEnv } from './env';
import type { LinkItem, Profile } from './types';

export class ReorderValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ReorderValidationError';
  }
}

const globalForDb = globalThis as typeof globalThis & {
  __bonsaiDbMap?: Map<string, DatabaseSync>;
};

function getDbRegistry(): Map<string, DatabaseSync> {
  if (!globalForDb.__bonsaiDbMap) {
    globalForDb.__bonsaiDbMap = new Map<string, DatabaseSync>();
  }
  return globalForDb.__bonsaiDbMap;
}

function initializeDatabase(dbPath: string): DatabaseSync {
  const dir = path.dirname(dbPath);
  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync(path.join(dir, 'uploads'), { recursive: true });

  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS profile (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      name TEXT NOT NULL,
      bio TEXT NOT NULL,
      avatar_filename TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    INSERT OR IGNORE INTO profile (id, name, bio, avatar_filename)
    VALUES (1, 'Bonsai', 'Curated links & projects.', NULL);

    CREATE TABLE IF NOT EXISTS links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      url TEXT NOT NULL,
      icon TEXT NOT NULL DEFAULT 'link',
      position INTEGER NOT NULL DEFAULT 0,
      clicks INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_links_position ON links(position ASC, id ASC);
  `);

  return db;
}

export function getDb(): DatabaseSync {
  const { dataDir } = getEnv();
  const dbPath = path.join(dataDir, 'bonsai.db');
  const registry = getDbRegistry();
  const existing = registry.get(dbPath);
  if (existing) {
    return existing;
  }

  const db = initializeDatabase(dbPath);
  registry.set(dbPath, db);
  return db;
}

function withTransaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback errors when connection state already rolled back.
    }
    throw error;
  }
}

function mapProfile(row: Record<string, unknown>): Profile {
  return {
    id: Number(row.id),
    name: String(row.name ?? ''),
    bio: String(row.bio ?? ''),
    avatarFilename:
      typeof row.avatar_filename === 'string' && row.avatar_filename.length > 0
        ? row.avatar_filename
        : null,
    updatedAt: String(row.updated_at ?? ''),
  };
}

function mapLink(row: Record<string, unknown>): LinkItem {
  return {
    id: Number(row.id),
    title: String(row.title ?? ''),
    url: String(row.url ?? ''),
    icon: String(row.icon ?? 'link'),
    position: Number(row.position ?? 0),
    clicks: Number(row.clicks ?? 0),
    createdAt: String(row.created_at ?? ''),
    updatedAt: String(row.updated_at ?? ''),
  };
}

export function getProfile(): Profile {
  const db = getDb();
  const row = db
    .prepare('SELECT id, name, bio, avatar_filename, updated_at FROM profile WHERE id = 1')
    .get() as Record<string, unknown> | undefined;

  if (!row) {
    db.prepare(
      `INSERT OR IGNORE INTO profile (id, name, bio, avatar_filename)
       VALUES (1, 'Bonsai', 'Curated links & projects.', NULL)`,
    ).run();
    const seeded = db
      .prepare('SELECT id, name, bio, avatar_filename, updated_at FROM profile WHERE id = 1')
      .get() as Record<string, unknown>;
    return mapProfile(seeded);
  }

  return mapProfile(row);
}

export function updateProfile(name: string, bio: string): Profile {
  const db = getDb();
  db.prepare(
    `UPDATE profile
     SET name = ?, bio = ?, updated_at = datetime('now')
     WHERE id = 1`,
  ).run(name, bio);
  return getProfile();
}

export function updateProfileAvatar(filename: string | null): Profile {
  const db = getDb();
  db.prepare(
    `UPDATE profile
     SET avatar_filename = ?, updated_at = datetime('now')
     WHERE id = 1`,
  ).run(filename);
  return getProfile();
}

export function listLinks(): LinkItem[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, title, url, icon, position, clicks, created_at, updated_at
       FROM links
       ORDER BY position ASC, id ASC`,
    )
    .all() as Record<string, unknown>[];
  return rows.map(mapLink);
}

export function getLinkById(id: number): LinkItem | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT id, title, url, icon, position, clicks, created_at, updated_at
       FROM links
       WHERE id = ?`,
    )
    .get(id) as Record<string, unknown> | undefined;
  return row ? mapLink(row) : null;
}

export function createLink(input: {
  title: string;
  url: string;
  icon: string;
}): LinkItem {
  const db = getDb();
  const newId = withTransaction(db, () => {
    const posRow = db
      .prepare('SELECT COALESCE(MAX(position), -1) + 1 AS next_pos FROM links')
      .get() as Record<string, unknown>;
    const nextPos = Number(posRow.next_pos ?? 0);

    const res = db
      .prepare(
        `INSERT INTO links (title, url, icon, position)
         VALUES (?, ?, ?, ?)`,
      )
      .run(input.title, input.url, input.icon, nextPos);

    return Number(res.lastInsertRowid);
  });

  const created = getLinkById(newId);
  if (!created) {
    throw new Error('Failed to retrieve newly created link');
  }
  return created;
}

export function updateLink(
  id: number,
  input: { title: string; url: string; icon: string },
): LinkItem | null {
  const db = getDb();
  const res = db
    .prepare(
      `UPDATE links
       SET title = ?, url = ?, icon = ?, updated_at = datetime('now')
       WHERE id = ?`,
    )
    .run(input.title, input.url, input.icon, id);

  if (Number(res.changes) === 0) {
    return null;
  }
  return getLinkById(id);
}

export function deleteLink(id: number): boolean {
  const db = getDb();
  return withTransaction(db, () => {
    const res = db.prepare('DELETE FROM links WHERE id = ?').run(id);
    if (Number(res.changes) === 0) {
      return false;
    }

    const remaining = db
      .prepare('SELECT id FROM links ORDER BY position ASC, id ASC')
      .all() as Record<string, unknown>[];

    const updateStmt = db.prepare('UPDATE links SET position = ? WHERE id = ?');
    remaining.forEach((row, index) => {
      updateStmt.run(index, Number(row.id));
    });

    return true;
  });
}

export function reorderLinks(orderedIds: number[]): LinkItem[] {
  const db = getDb();
  return withTransaction(db, () => {
    const existingRows = db
      .prepare('SELECT id FROM links ORDER BY position ASC, id ASC')
      .all() as Record<string, unknown>[];
    const existingIds = existingRows.map((row) => Number(row.id));

    if (orderedIds.length !== existingIds.length) {
      throw new ReorderValidationError(
        `Expected ${existingIds.length} link IDs, received ${orderedIds.length}.`,
      );
    }

    const existingSet = new Set(existingIds);
    const seen = new Set<number>();
    for (const id of orderedIds) {
      if (!existingSet.has(id) || seen.has(id)) {
        throw new ReorderValidationError('Ordered IDs do not match existing links.');
      }
      seen.add(id);
    }

    const updateStmt = db.prepare(
      `UPDATE links
       SET position = ?, updated_at = datetime('now')
       WHERE id = ?`,
    );
    orderedIds.forEach((id, index) => {
      updateStmt.run(index, id);
    });

    const updatedRows = db
      .prepare(
        `SELECT id, title, url, icon, position, clicks, created_at, updated_at
         FROM links
         ORDER BY position ASC, id ASC`,
      )
      .all() as Record<string, unknown>[];
    return updatedRows.map(mapLink);
  });
}

export function incrementLinkClicks(id: number): void {
  const db = getDb();
  db.prepare('UPDATE links SET clicks = clicks + 1 WHERE id = ?').run(id);
}
