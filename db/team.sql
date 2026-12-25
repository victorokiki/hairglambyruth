-- Ruth's team: people she adds to help run the admin. Run once after style-change.sql, for example
-- by importing this file in phpMyAdmin. It's safe to run again on MariaDB, which Namecheap uses.
--
-- Team members are ordinary accounts with role 'staff' (Ruth's own is 'admin'), so no new table is
-- needed for them. These columns record who did what on a booking.

ALTER TABLE `booking`
  -- The name of whoever recorded the payment at the appointment, such as "Ruth" or "Amara".
  ADD COLUMN IF NOT EXISTS `balanceRecordedBy` varchar(255) NULL,
  -- The name of whoever booked it from the admin. Empty for bookings clients made online.
  ADD COLUMN IF NOT EXISTS `bookedBy` varchar(255) NULL;
