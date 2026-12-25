-- Coupon codes. Run once on the live database after client-tools.sql, for example by importing this file
-- in phpMyAdmin. It's safe to run again on MariaDB, which Namecheap uses.

CREATE TABLE IF NOT EXISTS `coupon` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  -- What clients type, always saved in capitals, such as CHRISTMAS15.
  `code` varchar(20) NOT NULL UNIQUE,
  -- percent: value is 1 to 100. amount: value is in cents.
  `kind` varchar(10) NOT NULL,
  `value` int NOT NULL,
  -- 1: anyone can use it. 0: only the emails in coupon_client.
  `forEveryone` tinyint(1) NOT NULL,
  -- Kamloops dates, both included. Empty means no limit.
  `startsOn` date NULL,
  `endsOn` date NULL,
  -- How many paid orders can use it in total. Empty means no limit.
  `maxUses` int NULL,
  `onePerClient` tinyint(1) NOT NULL DEFAULT 1,
  -- Advertise it in the floating offer bar on eligible public pages while it's running.
  `showBanner` tinyint(1) NOT NULL DEFAULT 0,
  `bannerText` varchar(160) NULL,
  `active` tinyint(1) NOT NULL DEFAULT 1,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- The clients Ruth chose for a coupon that isn't for everyone. Emails are saved in lower case.
CREATE TABLE IF NOT EXISTS `coupon_client` (
  `couponId` varchar(36) NOT NULL,
  `email` varchar(255) NOT NULL,
  PRIMARY KEY (`couponId`, `email`),
  CONSTRAINT `coupon_client_coupon_fk` FOREIGN KEY (`couponId`) REFERENCES `coupon` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Which code an order and its booking used, and how much it took off.
ALTER TABLE `shop_order`
  ADD COLUMN IF NOT EXISTS `couponCode` varchar(20) NULL,
  ADD COLUMN IF NOT EXISTS `discountCents` int NOT NULL DEFAULT 0;

ALTER TABLE `booking`
  ADD COLUMN IF NOT EXISTS `couponCode` varchar(20) NULL,
  ADD COLUMN IF NOT EXISTS `discountCents` int NOT NULL DEFAULT 0;
