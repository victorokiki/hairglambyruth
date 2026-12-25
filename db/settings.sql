-- Ruth's settings and two-step login. Run once on the live database after messages.sql, for example by
-- importing this file in phpMyAdmin. It's safe to run again on MariaDB, which Namecheap uses.

-- One row holding Ruth's business details and booking rules. Anything not saved yet uses the site's defaults.
CREATE TABLE IF NOT EXISTS `site_setting` (
  `id` tinyint NOT NULL PRIMARY KEY,
  `data` text NOT NULL,
  `updatedAt` datetime(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Two-step login (an authenticator app code after the password), used by Better Auth's two-factor plugin.
-- Lower case on purpose: Windows databases lower-case table names, and Better Auth checks the exact name.
ALTER TABLE `user` ADD COLUMN IF NOT EXISTS `twoFactorEnabled` tinyint(1) NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS `two_factor` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  `secret` text NOT NULL,
  `backupCodes` text NOT NULL,
  `userId` varchar(36) NOT NULL,
  `verified` tinyint(1) NOT NULL DEFAULT 1,
  `failedVerificationCount` int NOT NULL DEFAULT 0,
  `lockedUntil` datetime(3) NULL,
  KEY `two_factor_userId` (`userId`),
  CONSTRAINT `two_factor_userId_fk` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
