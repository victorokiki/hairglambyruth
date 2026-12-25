-- Ruth's prices and gallery photos, edited in her admin. Run once on the live database after settings.sql,
-- for example by importing this file in phpMyAdmin. It's safe to run again.

-- Only prices Ruth has changed. Every other price stays as written in the site's code.
-- itemKey: the style's ID, or addon: and the extra's name.
CREATE TABLE IF NOT EXISTS `price_override` (
  `itemKey` varchar(80) NOT NULL PRIMARY KEY,
  `price` int NOT NULL,
  `updatedAt` datetime(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Photos Ruth uploads for "A few looks". The files are in the upload folder (UPLOAD_DIR), not here.
CREATE TABLE IF NOT EXISTS `gallery_photo` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  `caption` varchar(80) NOT NULL,
  `width` int NOT NULL,
  `height` int NOT NULL,
  `position` int NOT NULL DEFAULT 0,
  `createdAt` datetime(3) NOT NULL,
  -- Hidden rather than removed, so Undo can bring it back.
  `deletedAt` datetime NULL,
  KEY `gallery_photo_position` (`position`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
