-- Clients changing the style on an upcoming booking, and paying what's left online.
-- Run once after client-account.sql, for example by importing this file in phpMyAdmin.
-- It's safe to run again on MariaDB, which Namecheap uses.

ALTER TABLE `booking`
  -- Money the client paid online after booking, on top of the deposit. Kept apart from
  -- balancePaidCents, which Ruth records at the appointment, so her entry never wipes it out.
  ADD COLUMN IF NOT EXISTS `onlinePaidCents` int NOT NULL DEFAULT 0,
  -- When the client last changed the style themselves. Empty if they never did.
  ADD COLUMN IF NOT EXISTS `styleChangedAt` datetime(3) NULL;

-- One row per online balance payment. The Stripe session ID makes a repeated webhook harmless.
CREATE TABLE IF NOT EXISTS `booking_payment` (
  `stripeSessionId` varchar(255) NOT NULL PRIMARY KEY,
  `bookingId` varchar(36) NOT NULL,
  `cents` int NOT NULL,
  -- pending while the client is on Stripe's page, then paid.
  `status` varchar(10) NOT NULL DEFAULT 'pending',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `paidAt` datetime(3) NULL,
  KEY `booking_payment_booking` (`bookingId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
