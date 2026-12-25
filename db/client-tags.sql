-- Ruth's VIP tag on a client, by email, so it works for clients without an account.
-- Run once, for example by importing this file in phpMyAdmin. It's safe to run again on MariaDB.

CREATE TABLE IF NOT EXISTS `client_tag` (
  `email` varchar(255) NOT NULL PRIMARY KEY,
  `vip` tinyint(1) NOT NULL DEFAULT 0,
  `updatedAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
