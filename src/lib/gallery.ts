import path from 'node:path';
import type { RowDataPacket } from 'mysql2/promise';
import { db } from '@/lib/db';

// Server only. Photos Ruth uploads for "A few looks". The image files live in the upload folder,
// outside the site's own files, so a new version of the site never wipes them.

export const uploadDir = () => process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads');
export const SIZES = [1600, 800] as const;
export const fileName = (id: string, size: number) => `${id}-${size}.jpg`;

export type GalleryPhoto = { id: string; caption: string; width: number; height: number };

async function load(): Promise<GalleryPhoto[]> {
  try {
    const [rows] = await db().query<RowDataPacket[]>(
      'SELECT id, caption, width, height FROM gallery_photo WHERE deletedAt IS NULL ORDER BY position, createdAt DESC',
    );
    return rows as unknown as GalleryPhoto[];
  } catch {
    return [];
  }
}

// Read on every request, so a photo Ruth uploads shows at once.
export const getGallery = load;
export const getFreshGallery = load;
const changed = () => undefined;

export async function addPhoto(photo: GalleryPhoto) {
  // New photos go first, so Ruth's latest work leads.
  await db().query('UPDATE gallery_photo SET position = position + 1');
  await db().query('INSERT INTO gallery_photo (id, caption, width, height, position, createdAt) VALUES (?, ?, ?, ?, 0, ?)', [
    photo.id,
    photo.caption,
    photo.width,
    photo.height,
    new Date(),
  ]);
  changed();
}

export async function setPhotoDeleted(id: string, deleted: boolean) {
  await db().query('UPDATE gallery_photo SET deletedAt = ? WHERE id = ?', [deleted ? new Date() : null, id]);
  changed();
}

export async function setCaption(id: string, caption: string) {
  await db().query('UPDATE gallery_photo SET caption = ? WHERE id = ?', [caption, id]);
  changed();
}

// Swaps a photo with its neighbour, earlier (-1) or later (1) in the strip.
export async function movePhoto(id: string, direction: -1 | 1) {
  const list = await load();
  const index = list.findIndex((photo) => photo.id === id);
  const other = list[index + direction];
  if (index < 0 || !other) return;
  const order = list.map((photo) => photo.id);
  [order[index], order[index + direction]] = [order[index + direction], order[index]];
  for (const [position, photoId] of order.entries()) {
    await db().query('UPDATE gallery_photo SET position = ? WHERE id = ?', [position, photoId]);
  }
  changed();
}
