-- What the super admin has set for this salon: open or paused, a note for the owner, and which features
-- are on. Import once. Until it's imported, the site is open with every feature on. Safe to run again.
CREATE TABLE IF NOT EXISTS `platform_state` (
  `id` tinyint NOT NULL PRIMARY KEY,
  -- active or suspended.
  `status` varchar(10) NOT NULL DEFAULT 'active',
  -- Shown to the owner in their admin while paused. Never shown to clients.
  `note` varchar(500) NOT NULL DEFAULT '',
  -- Only the features turned off are listed, so a new feature starts turned on.
  `featuresOff` varchar(500) NOT NULL DEFAULT '[]',
  `updatedAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `platform_state` (`id`) VALUES (1);
