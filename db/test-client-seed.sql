-- LOCAL TESTING ONLY. Never import this on the live database.
-- Gives the test client (tasha.client@example.test, see TEST-ACCOUNT.local.md) one booking of each kind,
-- so every part of the client dashboard and the reschedule page can be tried. Safe to run again.
SET @user = (SELECT id FROM `user` WHERE email = 'tasha.client@example.test');

DELETE FROM booking WHERE id LIKE 'eeee0000-%';
DELETE FROM shop_order WHERE id LIKE 'eeee0000-%';

INSERT INTO booking (id, startsAt, endsAt, status, typeId, styleLabel, addOns, totalCents, depositCents,
  clientName, clientEmail, clientPhone, notes, userId, rescheduleCount) VALUES
-- Can be moved: more than a week away.
('eeee0000-0000-4000-8000-000000000001', '2026-11-18 09:00:00', '2026-11-18 10:00:00', 'confirmed', 'knotless',
  'Knotless braids, Mid-back, Medium', '["Hair wash","Beads"]', 31000, 9300, 'Tasha Client', 'tasha.client@example.test', '+1 250 555 0142', NULL, @user, 0),
-- Too close to move: less than a week away (tomorrow). Also due for its reminder email.
('eeee0000-0000-4000-8000-000000000002', '2026-11-07 15:00:00', '2026-11-07 16:00:00', 'confirmed', 'cornrows',
  'Stitch cornrows, Small', '[]', 12000, 3600, 'Tasha Client', 'tasha.client@example.test', '+1 250 555 0142', NULL, @user, 0),
-- Already moved once, so the client has to contact Ruth.
('eeee0000-0000-4000-8000-000000000003', '2026-11-20 15:00:00', '2026-11-20 16:00:00', 'confirmed', 'locs',
  'Reloc service', '[]', 15000, 4500, 'Tasha Client', 'tasha.client@example.test', '+1 250 555 0142', NULL, @user, 1),
-- A past visit.
('eeee0000-0000-4000-8000-000000000004', '2026-10-15 09:00:00', '2026-10-15 10:00:00', 'confirmed', 'twists',
  'Passion twists, Shoulder, Medium', '["Blow dry"]', 22000, 6600, 'Tasha Client', 'tasha.client@example.test', '+1 250 555 0142', NULL, @user, 0);

UPDATE booking SET reminderSentAt = NULL WHERE id LIKE 'eeee0000-%';

INSERT INTO shop_order (id, status, clientName, clientEmail, clientPhone, notes, products, bookingIds, productsCents, depositCents, userId, createdAt) VALUES
('eeee0000-0000-4000-8000-000000000101', 'paid', 'Tasha Client', 'tasha.client@example.test', '+1 250 555 0142', NULL,
  '[{"id":"sample-braiding-hair","name":"Pre-stretched braiding hair (3 packs)","quantity":2,"priceCents":2500}]', '[]', 5000, 0, @user, '2026-10-15 11:00:00');
