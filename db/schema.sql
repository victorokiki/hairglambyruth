-- Run once on the live database, for example by importing this file in phpMyAdmin.
CREATE TABLE IF NOT EXISTS `user` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  `name` text NOT NULL,
  `email` varchar(255) NOT NULL UNIQUE,
  `emailVerified` tinyint(1) NOT NULL DEFAULT 0,
  `image` text NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `firstName` text NOT NULL,
  `lastName` text NOT NULL,
  `phone` text NULL,
  `hairNotes` text NULL,
  `role` varchar(20) NOT NULL DEFAULT 'client',
  KEY `user_role_createdAt` (`role`, `createdAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `session` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  `expiresAt` datetime(3) NOT NULL,
  `token` varchar(255) NOT NULL UNIQUE,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL,
  `ipAddress` text NULL,
  `userAgent` text NULL,
  `userId` varchar(36) NOT NULL,
  KEY `session_userId` (`userId`),
  CONSTRAINT `session_userId_fk` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `account` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  `accountId` text NOT NULL,
  `providerId` text NOT NULL,
  `userId` varchar(36) NOT NULL,
  `accessToken` text NULL,
  `refreshToken` text NULL,
  `idToken` text NULL,
  `accessTokenExpiresAt` datetime(3) NULL,
  `refreshTokenExpiresAt` datetime(3) NULL,
  `scope` text NULL,
  `password` text NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL,
  KEY `account_userId` (`userId`),
  CONSTRAINT `account_userId_fk` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `verification` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  `identifier` varchar(255) NOT NULL,
  `value` text NOT NULL,
  `expiresAt` datetime(3) NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY `verification_identifier` (`identifier`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `rate_limit` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  `key` varchar(255) NOT NULL UNIQUE,
  `count` int NOT NULL,
  `lastRequest` bigint NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Ruth's private notes. Kept apart from `user` so they can never be sent to the client with their account.
CREATE TABLE IF NOT EXISTS `client_note` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  `userId` varchar(36) NOT NULL,
  `body` text NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY `client_note_userId` (`userId`, `createdAt`),
  CONSTRAINT `client_note_userId_fk` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
