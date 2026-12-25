-- Hiding styles and adding new ones, from Ruth's admin. Run once on the live database after content.sql,
-- for example by importing this file in phpMyAdmin. It's safe to run again.

-- Styles and add-ons Ruth has hidden. itemKey: the style's ID, or addon: and the add-on's name.
CREATE TABLE IF NOT EXISTS `hidden_style` (
  `itemKey` varchar(80) NOT NULL PRIMARY KEY,
  `hiddenAt` datetime(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Styles Ruth adds. Each joins a list on the site: more, natural-women, natural-men, locs or extras.
-- IDs start at 900000001, well clear of the styles carried over from Acuity.
CREATE TABLE IF NOT EXISTS `custom_style` (
  `id` int NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `name` varchar(80) NOT NULL,
  `groupKey` varchar(20) NOT NULL,
  `price` int NOT NULL,
  `note` varchar(500) NULL,
  `createdAt` datetime(3) NOT NULL,
  -- Hidden rather than removed, so Undo can bring it back and old bookings keep their name.
  `deletedAt` datetime NULL
) ENGINE=InnoDB AUTO_INCREMENT=900000001 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
