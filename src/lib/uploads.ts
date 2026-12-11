import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { getPageById, updatePageAvatar } from './db';
import { getEnv } from './env';
import type { Page } from './types';

export const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const SAFE_FILENAME_RE = /^[a-zA-Z0-9_-]+\.(jpg|png|webp)$/;

export class UploadError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'UploadError';
    this.status = status;
  }
}

export function getUploadsDir(): string {
  return path.join(getEnv().dataDir, 'uploads');
}

export function detectImageFormat(
  buf: Buffer,
): { ext: 'jpg' | 'png' | 'webp'; mime: string } | null {
  if (buf.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }

  return null;
}

function getMimeFromFilename(filename: string): string | null {
  if (!SAFE_FILENAME_RE.test(filename)) return null;
  if (filename.endsWith('.jpg')) return 'image/jpeg';
  if (filename.endsWith('.png')) return 'image/png';
  if (filename.endsWith('.webp')) return 'image/webp';
  return null;
}

export async function deleteAvatarFileFromDisk(
  filename: string | null | undefined,
): Promise<void> {
  if (!filename || !SAFE_FILENAME_RE.test(filename)) {
    return;
  }

  const uploadsDir = path.resolve(getUploadsDir());
  const targetPath = path.resolve(uploadsDir, filename);
  if (!targetPath.startsWith(uploadsDir + path.sep)) {
    return;
  }

  try {
    await fs.unlink(targetPath);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== 'ENOENT') {
      throw error;
    }
  }
}

export async function savePageAvatarFile(
  pageId: number,
  file: File,
): Promise<{ page: Page; filename: string; previousFilename: string | null }> {
  const existingPage = getPageById(pageId);
  if (!existingPage) {
    throw new UploadError('Page not found.', 404);
  }

  if (!file || file.size === 0) {
    throw new UploadError('Please select an image file to upload.', 400);
  }

  if (file.size > MAX_AVATAR_BYTES) {
    throw new UploadError('Profile image must be 5 MB or smaller.', 413);
  }

  if (file.type && !ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    throw new UploadError('Only JPG, PNG, and WebP images are supported.', 400);
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.length === 0) {
    throw new UploadError('Uploaded file is empty.', 400);
  }
  if (bytes.length > MAX_AVATAR_BYTES) {
    throw new UploadError('Profile image must be 5 MB or smaller.', 413);
  }

  const detected = detectImageFormat(bytes);
  if (!detected) {
    throw new UploadError(
      'Invalid image content. Only valid JPG, PNG, and WebP files are allowed.',
      400,
    );
  }

  const uploadsDir = path.resolve(getUploadsDir());
  await fs.mkdir(uploadsDir, { recursive: true });

  const newFilename = `pfp-${crypto.randomUUID()}.${detected.ext}`;
  const destinationPath = path.resolve(uploadsDir, newFilename);

  await fs.writeFile(destinationPath, bytes);

  const previousFilename = getPageById(pageId)?.avatarFilename ?? null;
  let updatedPage: Page | null = null;
  try {
    updatedPage = updatePageAvatar(pageId, newFilename);
    if (!updatedPage) {
      throw new UploadError('Page not found.', 404);
    }
  } catch (error) {
    await deleteAvatarFileFromDisk(newFilename);
    throw error;
  }

  if (previousFilename && previousFilename !== newFilename) {
    await deleteAvatarFileFromDisk(previousFilename);
  }

  return { page: updatedPage, filename: newFilename, previousFilename };
}

export async function removePageAvatarFile(pageId: number): Promise<Page | null> {
  const existing = getPageById(pageId);
  if (!existing) {
    return null;
  }

  const previousFilename = existing.avatarFilename;
  const updated = updatePageAvatar(pageId, null);
  if (previousFilename) {
    await deleteAvatarFileFromDisk(previousFilename);
  }
  return updated;
}

export async function readAvatarFile(
  filename: string,
): Promise<{ data: Buffer; contentType: string } | null> {
  const contentType = getMimeFromFilename(filename);
  if (!contentType) {
    return null;
  }

  const uploadsDir = path.resolve(getUploadsDir());
  const filePath = path.resolve(uploadsDir, filename);
  if (!filePath.startsWith(uploadsDir + path.sep)) {
    return null;
  }

  try {
    const data = await fs.readFile(filePath);
    return { data, contentType };
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') {
      return null;
    }
    throw error;
  }
}
