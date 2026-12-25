-- Ruth's inbox: messages from the Contact page and her replies. Run once on the live database after
-- admin.sql, for example by importing this file in phpMyAdmin. It's safe to run again.

CREATE TABLE IF NOT EXISTS `contact_message` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  `name` varchar(170) NOT NULL,
  `email` varchar(255) NOT NULL,
  `phone` varchar(30) NULL,
  `body` text NOT NULL,
  `createdAt` datetime(3) NOT NULL,
  `readAt` datetime NULL,
  -- Hidden rather than removed, so Undo can bring it back.
  `deletedAt` datetime NULL,
  KEY `contact_message_createdAt` (`createdAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `message_reply` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  `messageId` varchar(36) NOT NULL,
  `body` text NOT NULL,
  `sentAt` datetime(3) NOT NULL,
  KEY `message_reply_messageId` (`messageId`, `sentAt`),
  CONSTRAINT `message_reply_message_fk` FOREIGN KEY (`messageId`) REFERENCES `contact_message` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
