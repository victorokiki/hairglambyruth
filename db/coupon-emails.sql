-- Emailing coupons to clients. Run once on the live database after undo.sql, for example by importing
-- this file in phpMyAdmin. It's safe to run again.

-- People who used the unsubscribe link in an offer email. They never get offers again unless they
-- resubscribe themselves. Emails are saved in lower case.
CREATE TABLE IF NOT EXISTS `email_optout` (
  `email` varchar(255) NOT NULL PRIMARY KEY,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Who has been emailed about which coupon, so Ruth can see it and nobody gets the same offer twice by mistake.
CREATE TABLE IF NOT EXISTS `coupon_email` (
  `couponId` varchar(36) NOT NULL,
  `email` varchar(255) NOT NULL,
  `sentAt` datetime(3) NOT NULL,
  PRIMARY KEY (`couponId`, `email`),
  CONSTRAINT `coupon_email_coupon_fk` FOREIGN KEY (`couponId`) REFERENCES `coupon` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
