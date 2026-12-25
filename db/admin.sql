-- Ruth's admin area. Run once on the live database after coupon-emails.sql, for example by importing
-- this file in phpMyAdmin. It's safe to run again on MariaDB, which Namecheap uses.

ALTER TABLE `booking`
  -- What happened at the appointment: completed or no-show. Empty until Ruth marks it.
  ADD COLUMN IF NOT EXISTS `outcome` varchar(12) NULL,
  -- The rest of the price, paid at the appointment, and how.
  ADD COLUMN IF NOT EXISTS `balancePaidCents` int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `balanceMethod` varchar(20) NULL,
  ADD COLUMN IF NOT EXISTS `balancePaidAt` datetime NULL,
  -- website: booked and paid online. manual: Ruth added it, for a client who booked by message.
  ADD COLUMN IF NOT EXISTS `source` varchar(12) NOT NULL DEFAULT 'website',
  -- How the deposit was paid: card through Stripe, or what Ruth recorded for a manual booking.
  ADD COLUMN IF NOT EXISTS `depositMethod` varchar(20) NOT NULL DEFAULT 'card',
  ADD COLUMN IF NOT EXISTS `depositPaidAt` datetime NULL;

-- When a client collected the products they bought.
ALTER TABLE `shop_order` ADD COLUMN IF NOT EXISTS `pickedUpAt` datetime NULL;

-- Notes for every client, including those who booked without an account. Notes follow the email.
ALTER TABLE `client_note`
  ADD COLUMN IF NOT EXISTS `email` varchar(255) NULL,
  MODIFY `userId` varchar(36) NULL;
UPDATE `client_note` n JOIN `user` u ON u.id = n.userId SET n.email = LOWER(u.email) WHERE n.email IS NULL;
CREATE INDEX IF NOT EXISTS `client_note_email` ON `client_note` (`email`, `createdAt`);
