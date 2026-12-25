-- Reschedule requests and day-before reminders. Run once on the live database after shop.sql, for example
-- by importing this file in phpMyAdmin. It's safe to run again on MariaDB, which Namecheap uses.

-- requestedStart: the time a client has asked to move to, waiting for Ruth to approve or decline.
-- rescheduleCount: how many of their requests Ruth has approved. reminderSentAt: when the reminder went out.
ALTER TABLE `booking`
  ADD COLUMN IF NOT EXISTS `rescheduleCount` tinyint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `reminderSentAt` datetime NULL,
  ADD COLUMN IF NOT EXISTS `requestedStart` datetime NULL;
