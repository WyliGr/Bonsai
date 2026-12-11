import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { getEnv } from './env';
import type { LinkItem, Page, PageSummary } from './types';

export class ReorderValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ReorderValidationError';
  }
}

export class DuplicateSlugError extends Error {
  constructor(slug: string) {
    super(`A page with slug "/${slug}" already exists.`);
    this.name = 'DuplicateSlugError';
  }
}

export class PageDeletionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PageDeletionError';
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

function getExistingTables(db: DatabaseSync): Set<string> {
  const rows = db
    .prepare(`SELECT name FROM sqlite_master WHERE type = 'table'`)
    .all() as Record<string, unknown>[];
  return new Set(rows.map((row) => String(row.name)));
}

function migrateLegacySchema(db: DatabaseSync, hasLinksTable: boolean): void {
  db.exec('PRAGMA foreign_keys = OFF;');
  try {
    withTransaction(db, () => {
      db.exec(`
        CREATE TABLE pages (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          slug TEXT NOT NULL UNIQUE,
          name TEXT NOT NULL,
          bio TEXT NOT NULL DEFAULT '',
          avatar_filename TEXT,
          is_default INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE UNIQUE INDEX idx_pages_single_default
          ON pages(is_default)
          WHERE is_default = 1;
      `);

      const legacyProfile = db
        .prepare(
          'SELECT name, bio, avatar_filename, updated_at FROM profile WHERE id = 1',
        )
        .get() as Record<string, unknown> | undefined;

      const name =
        typeof legacyProfile?.name === 'string' && legacyProfile.name.trim()
          ? legacyProfile.name
          : 'Bonsai';
      const bio =
        typeof legacyProfile?.bio === 'string'
          ? legacyProfile.bio
          : 'Curated links & projects.';
      const avatarFilename =
        typeof legacyProfile?.avatar_filename === 'string' &&
        legacyProfile.avatar_filename.length > 0
          ? legacyProfile.avatar_filename
          : null;
      const updatedAt =
        typeof legacyProfile?.updated_at === 'string' &&
        legacyProfile.updated_at.length > 0
          ? legacyProfile.updated_at
          : null;

      if (updatedAt) {
        db.prepare(
          `INSERT INTO pages (id, slug, name, bio, avatar_filename, is_default, created_at, updated_at)
           VALUES (1, 'home', ?, ?, ?, 1, ?, ?)`,
        ).run(name, bio, avatarFilename, updatedAt, updatedAt);
      } else {
        db.prepare(
          `INSERT INTO pages (id, slug, name, bio, avatar_filename, is_default)
           VALUES (1, 'home', ?, ?, ?, 1)`,
        ).run(name, bio, avatarFilename);
      }

      if (hasLinksTable) {
        db.exec(`
          CREATE TABLE links_new (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            page_id INTEGER NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            url TEXT NOT NULL,
            icon TEXT NOT NULL DEFAULT 'link',
            position INTEGER NOT NULL DEFAULT 0,
            clicks INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
          );

          INSERT INTO links_new (id, page_id, title, url, icon, position, clicks, created_at, updated_at)
          SELECT id, 1, title, url, icon, position, clicks, created_at, updated_at
          FROM links;

          DROP TABLE links;
          ALTER TABLE links_new RENAME TO links;

          CREATE INDEX idx_links_page_position ON links(page_id, position ASC, id ASC);
        `);
      }

      db.exec('DROP TABLE profile;');
    });
  } finally {
    db.exec('PRAGMA foreign_keys = ON;');
  }
}

function initializeDatabase(dbPath: string): DatabaseSync {
  const dir = path.dirname(dbPath);
  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync(path.join(dir, 'uploads'), { recursive: true });

  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
  `);

  const tables = getExistingTables(db);
  if (tables.has('profile') && !tables.has('pages')) {
    migrateLegacySchema(db, tables.has('links'));
  }

  db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS pages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      bio TEXT NOT NULL DEFAULT '',
      avatar_filename TEXT,
      is_default INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_pages_single_default
      ON pages(is_default)
      WHERE is_default = 1;

    CREATE TABLE IF NOT EXISTS links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      page_id INTEGER NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      url TEXT NOT NULL,
      icon TEXT NOT NULL DEFAULT 'link',
      position INTEGER NOT NULL DEFAULT 0,
      clicks INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_links_page_position
      ON links(page_id, position ASC, id ASC);
  `);

  ensureSeededDefaultPage(db);
  return db;
}

function ensureSeededDefaultPage(db: DatabaseSync): void {
  const countRow = db
    .prepare('SELECT COUNT(*) AS count FROM pages')
    .get() as Record<string, unknown>;
  if (Number(countRow.count ?? 0) === 0) {
    db.prepare(
      `INSERT INTO pages (slug, name, bio, avatar_filename, is_default)
       VALUES ('home', 'Bonsai', 'Curated links & projects.', NULL, 1)`,
    ).run();
    return;
  }

  const defaultRow = db
    .prepare('SELECT id FROM pages WHERE is_default = 1 LIMIT 1')
    .get() as Record<string, unknown> | undefined;
  if (!defaultRow) {
    const firstRow = db
      .prepare('SELECT id FROM pages ORDER BY created_at ASC, id ASC LIMIT 1')
      .get() as Record<string, unknown> | undefined;
    if (firstRow) {
      db.prepare('UPDATE pages SET is_default = 1 WHERE id = ?').run(
        Number(firstRow.id),
      );
    }
  }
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

function mapPage(row: Record<string, unknown>): Page {
  return {
    id: Number(row.id),
    slug: String(row.slug ?? ''),
    name: String(row.name ?? ''),
    bio: String(row.bio ?? ''),
    avatarFilename:
      typeof row.avatar_filename === 'string' && row.avatar_filename.length > 0
        ? row.avatar_filename
        : null,
    isDefault: Number(row.is_default ?? 0) === 1,
    createdAt: String(row.created_at ?? ''),
    updatedAt: String(row.updated_at ?? ''),
  };
}

function mapPageSummary(row: Record<string, unknown>): PageSummary {
  return {
    ...mapPage(row),
    linkCount: Number(row.link_count ?? 0),
    totalClicks: Number(row.total_clicks ?? 0),
  };
}

function mapLink(row: Record<string, unknown>): LinkItem {
  return {
    id: Number(row.id),
    pageId: Number(row.page_id),
    title: String(row.title ?? ''),
    url: String(row.url ?? ''),
    icon: String(row.icon ?? 'link'),
    position: Number(row.position ?? 0),
    clicks: Number(row.clicks ?? 0),
    createdAt: String(row.created_at ?? ''),
    updatedAt: String(row.updated_at ?? ''),
  };
}

const PAGE_SELECT_COLUMNS =
  'id, slug, name, bio, avatar_filename, is_default, created_at, updated_at';

export function listPages(): PageSummary[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT
         p.id,
         p.slug,
         p.name,
         p.bio,
         p.avatar_filename,
         p.is_default,
         p.created_at,
         p.updated_at,
         COUNT(l.id) AS link_count,
         COALESCE(SUM(l.clicks), 0) AS total_clicks
       FROM pages p
       LEFT JOIN links l ON l.page_id = p.id
       GROUP BY p.id
       ORDER BY p.is_default DESC, p.created_at ASC, p.id ASC`,
    )
    .all() as Record<string, unknown>[];
  return rows.map(mapPageSummary);
}

export function getPageById(id: number): Page | null {
  const db = getDb();
  const row = db
    .prepare(`SELECT ${PAGE_SELECT_COLUMNS} FROM pages WHERE id = ?`)
    .get(id) as Record<string, unknown> | undefined;
  return row ? mapPage(row) : null;
}

export function getPageBySlug(slug: string): Page | null {
  const db = getDb();
  const normalized = slug.trim().toLowerCase();
  if (!normalized) return null;
  const row = db
    .prepare(`SELECT ${PAGE_SELECT_COLUMNS} FROM pages WHERE slug = ?`)
    .get(normalized) as Record<string, unknown> | undefined;
  return row ? mapPage(row) : null;
}

export function getDefaultPage(): Page {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT ${PAGE_SELECT_COLUMNS} FROM pages WHERE is_default = 1 LIMIT 1`,
    )
    .get() as Record<string, unknown> | undefined;
  if (row) {
    return mapPage(row);
  }

  ensureSeededDefaultPage(db);
  const healed = db
    .prepare(
      `SELECT ${PAGE_SELECT_COLUMNS} FROM pages WHERE is_default = 1 LIMIT 1`,
    )
    .get() as Record<string, unknown>;
  return mapPage(healed);
}

export function createPage(input: {
  slug: string;
  name: string;
  bio: string;
}): Page {
  const db = getDb();
  const slug = input.slug.trim().toLowerCase();

  const newId = withTransaction(db, () => {
    const existing = db
      .prepare('SELECT id FROM pages WHERE slug = ?')
      .get(slug) as Record<string, unknown> | undefined;
    if (existing) {
      throw new DuplicateSlugError(slug);
    }

    const countRow = db
      .prepare('SELECT COUNT(*) AS count FROM pages')
      .get() as Record<string, unknown>;
    const isDefault = Number(countRow.count ?? 0) === 0 ? 1 : 0;

    const res = db
      .prepare(
        `INSERT INTO pages (slug, name, bio, avatar_filename, is_default)
         VALUES (?, ?, ?, NULL, ?)`,
      )
      .run(slug, input.name, input.bio, isDefault);

    return Number(res.lastInsertRowid);
  });

  const created = getPageById(newId);
  if (!created) {
    throw new Error('Failed to retrieve newly created page.');
  }
  return created;
}

export function updatePage(
  id: number,
  input: { slug: string; name: string; bio: string },
): Page | null {
  const db = getDb();
  const slug = input.slug.trim().toLowerCase();

  const updated = withTransaction(db, () => {
    const current = db
      .prepare('SELECT id FROM pages WHERE id = ?')
      .get(id) as Record<string, unknown> | undefined;
    if (!current) {
      return false;
    }

    const conflict = db
      .prepare('SELECT id FROM pages WHERE slug = ? AND id != ?')
      .get(slug, id) as Record<string, unknown> | undefined;
    if (conflict) {
      throw new DuplicateSlugError(slug);
    }

    db.prepare(
      `UPDATE pages
       SET slug = ?, name = ?, bio = ?, updated_at = datetime('now')
       WHERE id = ?`,
    ).run(slug, input.name, input.bio, id);

    return true;
  });

  return updated ? getPageById(id) : null;
}

export function setDefaultPage(id: number): Page | null {
  const db = getDb();
  const ok = withTransaction(db, () => {
    const target = db
      .prepare('SELECT id FROM pages WHERE id = ?')
      .get(id) as Record<string, unknown> | undefined;
    if (!target) {
      return false;
    }

    db.prepare('UPDATE pages SET is_default = 0 WHERE is_default = 1').run();
    db.prepare(
      `UPDATE pages
       SET is_default = 1, updated_at = datetime('now')
       WHERE id = ?`,
    ).run(id);
    return true;
  });

  return ok ? getPageById(id) : null;
}

export function updatePageAvatar(
  pageId: number,
  filename: string | null,
): Page | null {
  const db = getDb();
  const res = db
    .prepare(
      `UPDATE pages
       SET avatar_filename = ?, updated_at = datetime('now')
       WHERE id = ?`,
    )
    .run(filename, pageId);

  if (Number(res.changes) === 0) {
    return null;
  }
  return getPageById(pageId);
}

export function deletePage(id: number): {
  deleted: boolean;
  avatarFilename: string | null;
} {
  const db = getDb();
  return withTransaction(db, () => {
    const target = db
      .prepare('SELECT id, avatar_filename, is_default FROM pages WHERE id = ?')
      .get(id) as Record<string, unknown> | undefined;
    if (!target) {
      return { deleted: false, avatarFilename: null };
    }

    const countRow = db
      .prepare('SELECT COUNT(*) AS count FROM pages')
      .get() as Record<string, unknown>;
    if (Number(countRow.count ?? 0) <= 1) {
      throw new PageDeletionError('Cannot delete the only remaining page.');
    }

    const avatarFilename =
      typeof target.avatar_filename === 'string' &&
      target.avatar_filename.length > 0
        ? target.avatar_filename
        : null;
    const wasDefault = Number(target.is_default ?? 0) === 1;

    db.prepare('DELETE FROM pages WHERE id = ?').run(id);

    if (wasDefault) {
      const replacement = db
        .prepare('SELECT id FROM pages ORDER BY created_at ASC, id ASC LIMIT 1')
        .get() as Record<string, unknown> | undefined;
      if (replacement) {
        db.prepare('UPDATE pages SET is_default = 1 WHERE id = ?').run(
          Number(replacement.id),
        );
      }
    }

    return { deleted: true, avatarFilename };
  });
}

export function listLinksByPage(pageId: number): LinkItem[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, page_id, title, url, icon, position, clicks, created_at, updated_at
       FROM links
       WHERE page_id = ?
       ORDER BY position ASC, id ASC`,
    )
    .all(pageId) as Record<string, unknown>[];
  return rows.map(mapLink);
}

export function getLinkById(id: number): LinkItem | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT id, page_id, title, url, icon, position, clicks, created_at, updated_at
       FROM links
       WHERE id = ?`,
    )
    .get(id) as Record<string, unknown> | undefined;
  return row ? mapLink(row) : null;
}

export function createLink(
  pageId: number,
  input: { title: string; url: string; icon: string },
): LinkItem | null {
  const db = getDb();
  const newId = withTransaction(db, () => {
    const pageExists = db
      .prepare('SELECT id FROM pages WHERE id = ?')
      .get(pageId) as Record<string, unknown> | undefined;
    if (!pageExists) {
      return null;
    }

    const posRow = db
      .prepare(
        'SELECT COALESCE(MAX(position), -1) + 1 AS next_pos FROM links WHERE page_id = ?',
      )
      .get(pageId) as Record<string, unknown>;
    const nextPos = Number(posRow.next_pos ?? 0);

    const res = db
      .prepare(
        `INSERT INTO links (page_id, title, url, icon, position)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(pageId, input.title, input.url, input.icon, nextPos);

    return Number(res.lastInsertRowid);
  });

  if (newId === null) {
    return null;
  }

  const created = getLinkById(newId);
  if (!created) {
    throw new Error('Failed to retrieve newly created link');
  }
  return created;
}

export function updateLink(
  id: number,
  input: { title: string; url: string; icon: string },
  pageId?: number,
): LinkItem | null {
  const db = getDb();
  const res =
    pageId !== undefined
      ? db
          .prepare(
            `UPDATE links
             SET title = ?, url = ?, icon = ?, updated_at = datetime('now')
             WHERE id = ? AND page_id = ?`,
          )
          .run(input.title, input.url, input.icon, id, pageId)
      : db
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

export function deleteLink(id: number, pageId?: number): boolean {
  const db = getDb();
  return withTransaction(db, () => {
    const existing = db
      .prepare('SELECT id, page_id FROM links WHERE id = ?')
      .get(id) as Record<string, unknown> | undefined;
    if (!existing) {
      return false;
    }

    const ownerPageId = Number(existing.page_id);
    if (pageId !== undefined && ownerPageId !== pageId) {
      return false;
    }

    const res = db.prepare('DELETE FROM links WHERE id = ?').run(id);
    if (Number(res.changes) === 0) {
      return false;
    }

    const remaining = db
      .prepare(
        'SELECT id FROM links WHERE page_id = ? ORDER BY position ASC, id ASC',
      )
      .all(ownerPageId) as Record<string, unknown>[];

    const updateStmt = db.prepare(
      'UPDATE links SET position = ? WHERE id = ? AND page_id = ?',
    );
    remaining.forEach((row, index) => {
      updateStmt.run(index, Number(row.id), ownerPageId);
    });

    return true;
  });
}

export function reorderLinks(
  pageId: number,
  orderedIds: number[],
): LinkItem[] | null {
  const db = getDb();
  return withTransaction(db, () => {
    const pageExists = db
      .prepare('SELECT id FROM pages WHERE id = ?')
      .get(pageId) as Record<string, unknown> | undefined;
    if (!pageExists) {
      return null;
    }

    const existingRows = db
      .prepare(
        'SELECT id FROM links WHERE page_id = ? ORDER BY position ASC, id ASC',
      )
      .all(pageId) as Record<string, unknown>[];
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
        throw new ReorderValidationError(
          'Ordered IDs do not match existing links for this page.',
        );
      }
      seen.add(id);
    }

    const updateStmt = db.prepare(
      `UPDATE links
       SET position = ?, updated_at = datetime('now')
       WHERE id = ? AND page_id = ?`,
    );
    orderedIds.forEach((id, index) => {
      updateStmt.run(index, id, pageId);
    });

    const updatedRows = db
      .prepare(
        `SELECT id, page_id, title, url, icon, position, clicks, created_at, updated_at
         FROM links
         WHERE page_id = ?
         ORDER BY position ASC, id ASC`,
      )
      .all(pageId) as Record<string, unknown>[];
    return updatedRows.map(mapLink);
  });
}

export function incrementLinkClicks(id: number): void {
  const db = getDb();
  db.prepare('UPDATE links SET clicks = clicks + 1 WHERE id = ?').run(id);
}
