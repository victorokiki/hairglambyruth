-- Agreeing to the Terms and Refund policy. Import after schema.sql and shop.sql.
-- Accounts: ticked when the account was made, and when. Accounts made before this stay as they were.
ALTER TABLE `user` ADD COLUMN IF NOT EXISTS acceptedTerms tinyint(1) NOT NULL DEFAULT 0;
ALTER TABLE `user` ADD COLUMN IF NOT EXISTS termsAcceptedAt datetime(3) NULL;

-- Orders (bookings and products paid at checkout): when the client agreed before paying.
ALTER TABLE shop_order ADD COLUMN IF NOT EXISTS termsAcceptedAt datetime(3) NULL;
