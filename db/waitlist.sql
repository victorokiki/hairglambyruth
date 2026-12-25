-- The waitlist: clients waiting for a time on a full day, and the times offered to them.
-- Run once, for example by importing this file in phpMyAdmin. It's safe to run again on MariaDB.

CREATE TABLE IF NOT EXISTS `waitlist` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  -- The day they want, and which part of it: any, morning, afternoon or evening.
  `day` date NOT NULL,
  `part` varchar(10) NOT NULL DEFAULT 'any',
  -- What was in their cart, so claiming a time puts the same styles back.
  `styleLabel` varchar(500) NOT NULL,
  `cart` text NOT NULL,
  `clientName` varchar(200) NOT NULL,
  `clientEmail` varchar(255) NOT NULL,
  `clientPhone` varchar(40) NOT NULL DEFAULT '',
  `userId` varchar(36) NULL,
  -- waiting, offered, booked or removed.
  `status` varchar(10) NOT NULL DEFAULT 'waiting',
  -- The time held for them while an offer is open, and the link that claims it.
  `offeredStart` datetime NULL,
  `offerExpiresAt` datetime(3) NULL,
  `offerToken` varchar(64) NULL,
  -- A time they were offered and let go, so it isn't offered to them again.
  `skippedStart` datetime NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `removedAt` datetime(3) NULL,
  KEY `waitlist_day` (`day`, `status`),
  KEY `waitlist_email` (`clientEmail`),
  UNIQUE KEY `waitlist_token` (`offerToken`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
