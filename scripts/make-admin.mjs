// Gives an existing, confirmed account access to /admin/.
// Usage: node --env-file=.env.local scripts/make-admin.mjs ruth@example.com
import mysql from 'mysql2/promise';

const email = process.argv[2]?.trim().toLowerCase();
if (!email || !process.env.DATABASE_URL) {
  console.error('Usage: node --env-file=.env.local scripts/make-admin.mjs <email>');
  process.exit(1);
}

const connection = await mysql.createConnection(process.env.DATABASE_URL);
const [matches] = await connection.execute(
  'SELECT `id` FROM `user` WHERE `email` = ? AND `emailVerified` = 1',
  [email],
);
if (matches.length === 0) {
  await connection.end();
  console.error('No confirmed account has that email. Sign up and confirm the email first.');
  process.exit(1);
}
await connection.execute("UPDATE `user` SET `role` = 'admin' WHERE `id` = ?", [matches[0].id]);
await connection.end();
console.log(`${email} is now an admin.`);
