import mysql, { type Pool } from 'mysql2/promise';

// Server only. Created on first use so the site can still build without a database.
let pool: Pool | undefined;

export function db(): Pool {
  const uri = process.env.DATABASE_URL;
  if (!uri) throw new Error('DATABASE_URL is not set.');
  // A small pool, because shared hosting limits how many connections each account can open.
  pool ??= mysql.createPool({ uri, connectionLimit: 5, timezone: 'Z', charset: 'utf8mb4' });
  return pool;
}
