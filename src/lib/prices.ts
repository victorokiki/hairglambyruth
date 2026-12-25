import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { applyCatalog, type Catalog, type CustomGroup, type CustomStyle } from '@/data/services';
import { db } from '@/lib/db';

// Server only. Ruth's changes to the price list: prices, hidden styles and styles she added. Without a
// database, such as while the site builds, it's empty and the starting prices in the code are used.

const EMPTY: Catalog = { prices: {}, hidden: [], custom: [] };

export async function getCatalog(): Promise<Catalog> {
  try {
    const [[prices], [hidden], [custom]] = await Promise.all([
      db().query<RowDataPacket[]>('SELECT itemKey, price FROM price_override'),
      db().query<RowDataPacket[]>('SELECT itemKey FROM hidden_style'),
      db().query<RowDataPacket[]>('SELECT id, name, groupKey, price, note FROM custom_style WHERE deletedAt IS NULL ORDER BY id'),
    ]);
    return {
      prices: Object.fromEntries(prices.map((row) => [row.itemKey as string, Number(row.price)])),
      hidden: hidden.map((row) => row.itemKey as string),
      custom: custom.map((row) => ({
        id: Number(row.id),
        name: row.name as string,
        group: row.groupKey as CustomGroup,
        price: Number(row.price),
        note: (row.note as string | null) ?? null,
      })) as CustomStyle[],
    };
  } catch {
    return EMPTY;
  }
}

// Call before reading any price on the server, so pages and checkout use Ruth's list. Read on every
// request, so a change she saves shows everywhere at once. The tables are tiny.
export async function loadPrices(_fresh = true) {
  const catalog = await getCatalog();
  applyCatalog(catalog);
  return catalog;
}

// Saves the prices that differ from the starting price, and which items are hidden, in one go.
export async function savePrices(changed: Record<string, number>, hidden: string[]) {
  const connection = await db().getConnection();
  try {
    await connection.beginTransaction();
    await connection.query('DELETE FROM price_override');
    for (const [key, price] of Object.entries(changed)) {
      await connection.query('INSERT INTO price_override (itemKey, price, updatedAt) VALUES (?, ?, ?)', [key, price, new Date()]);
    }
    await connection.query('DELETE FROM hidden_style');
    for (const key of hidden) await connection.query('INSERT INTO hidden_style (itemKey, hiddenAt) VALUES (?, ?)', [key, new Date()]);
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function addCustomStyle(style: Omit<CustomStyle, 'id'>) {
  const [result] = await db().query<ResultSetHeader>('INSERT INTO custom_style (name, groupKey, price, note, createdAt) VALUES (?, ?, ?, ?, ?)', [
    style.name,
    style.group,
    style.price,
    style.note,
    new Date(),
  ]);
  return result.insertId;
}

// Hidden rather than removed, so Undo can bring it back and old bookings keep their name.
export async function setCustomDeleted(id: number, deleted: boolean) {
  await db().query('UPDATE custom_style SET deletedAt = ? WHERE id = ?', [deleted ? new Date() : null, id]);
}
