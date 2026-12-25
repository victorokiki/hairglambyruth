-- The shop and cart. Run once on the live database after schedule.sql, for example by importing this
-- file in phpMyAdmin. It's safe to run again.

-- One checkout: any products, plus the appointments listed in bookingIds.
CREATE TABLE IF NOT EXISTS `shop_order` (
  `id` varchar(36) NOT NULL PRIMARY KEY,
  -- pending: waiting for payment. paid: money received. cancelled: released without paying.
  `status` varchar(20) NOT NULL,
  `clientName` varchar(170) NOT NULL,
  `clientEmail` varchar(255) NOT NULL,
  `clientPhone` varchar(30) NOT NULL,
  `notes` text NULL,
  `products` text NOT NULL,
  `bookingIds` text NOT NULL,
  `productsCents` int NOT NULL,
  `depositCents` int NOT NULL,
  `userId` varchar(36) NULL,
  `stripeSessionId` varchar(255) NULL UNIQUE,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY `shop_order_status_createdAt` (`status`, `createdAt`),
  KEY `shop_order_clientEmail` (`clientEmail`),
  CONSTRAINT `shop_order_userId_fk` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
