-- Ruth's own booking calendar. Run once on the live database after schema.sql, for example by
-- importing this file in phpMyAdmin. It's safe to run again.

-- Times are saved as Kamloops wall-clock time, because the business is only ever in one place.
CREATE TABLE IF NOT EXISTS `booking` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  `startsAt` datetime NOT NULL,
  `endsAt` datetime NOT NULL,
  -- held: waiting for payment. confirmed: deposit paid. cancelled: released or cancelled.
  `status` varchar(20) NOT NULL,
  `holdExpiresAt` datetime(3) NULL,
  `typeId` varchar(20) NOT NULL,
  `styleLabel` varchar(255) NOT NULL,
  `addOns` text NOT NULL,
  `totalCents` int NOT NULL,
  `depositCents` int NOT NULL,
  `clientName` varchar(170) NOT NULL,
  `clientEmail` varchar(255) NOT NULL,
  `clientPhone` varchar(30) NOT NULL,
  `notes` text NULL,
  `userId` varchar(36) NULL,
  `stripeSessionId` varchar(255) NULL UNIQUE,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY `booking_status_startsAt` (`status`, `startsAt`),
  KEY `booking_clientEmail` (`clientEmail`),
  KEY `booking_userId` (`userId`),
  CONSTRAINT `booking_userId_fk` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Ruth's regular week. weekday: 0 is Sunday, 6 is Saturday. startTimes: when appointments start that day,
-- such as 09:00,15:00. Each start time takes one client.
CREATE TABLE IF NOT EXISTS `working_hours` (
  `weekday` tinyint NOT NULL PRIMARY KEY,
  `isOpen` tinyint(1) NOT NULL,
  `startTimes` varchar(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `working_hours` (`weekday`, `isOpen`, `startTimes`) VALUES
  (0, 0, '09:00,15:00'),
  (1, 1, '09:00,15:00'),
  (2, 1, '09:00,15:00'),
  (3, 1, '09:00,15:00'),
  (4, 1, '09:00,15:00'),
  (5, 1, '09:00,15:00'),
  (6, 1, '09:00,15:00');

-- Time off, appointments taken outside the site, and anything else that closes the calendar.
CREATE TABLE IF NOT EXISTS `blocked_time` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  `startsAt` datetime NOT NULL,
  `endsAt` datetime NOT NULL,
  `note` varchar(255) NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY `blocked_time_startsAt` (`startsAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One row that every booking change locks first, so two clients can never take the same time.
CREATE TABLE IF NOT EXISTS `schedule_lock` (
  `id` tinyint NOT NULL PRIMARY KEY
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `schedule_lock` (`id`) VALUES (1);
