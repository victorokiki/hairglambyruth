-- Undo for every action, and deleting coupons. Run once on the live database after coupons.sql, for
-- example by importing this file in phpMyAdmin. It's safe to run again on MariaDB, which Namecheap uses.

-- What each action changed, so the Undo button in the message after it can put it back. Kept for an hour.
CREATE TABLE IF NOT EXISTS `undo_action` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  `kind` varchar(40) NOT NULL,
  -- admin: only an admin can undo it. Otherwise the booking or account it belongs to.
  `owner` varchar(64) NOT NULL,
  `payload` text NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `usedAt` datetime(3) NULL,
  KEY `undo_action_createdAt` (`createdAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Deleted coupons and notes are hidden rather than removed, so Undo can bring them back.
ALTER TABLE `coupon` ADD COLUMN IF NOT EXISTS `deletedAt` datetime NULL;
ALTER TABLE `client_note` ADD COLUMN IF NOT EXISTS `deletedAt` datetime NULL;
