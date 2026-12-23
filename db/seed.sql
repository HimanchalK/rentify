-- =====================================================================
-- Rentify demo data (db/seed.sql). Run with: pnpm seed
--
-- WARNING: this EMPTIES every table first, then loads the demo world.
-- Run it again any time to reset the demo. Never run it on real data.
--
-- All demo accounts use the password:  demo1234
--   admin@rentify.test   (admin)
--   aarav@rentify.test   (verified)   sita@rentify.test   (verified)
--   bikash@rentify.test  (verified)   nisha@rentify.test  (NOT verified, has a pending ID request)
--
-- Dates are relative to today (current_date), so the demo always has a
-- booking that is overdue, one in progress, and some upcoming.
-- =====================================================================

TRUNCATE users, sessions, verification_requests, categories, items,
         item_images, bookings, deposits, reviews, login_attempts RESTART IDENTITY CASCADE;

-- ---------------------------------------------------------------------
-- users  (bcrypt hash of "demo1234")
-- ---------------------------------------------------------------------
INSERT INTO users (id, full_name, email, password_hash, phone, role, is_verified) OVERRIDING SYSTEM VALUE VALUES
  (1, 'Admin',        'admin@rentify.test',  '$2b$10$WehpcSk0ln5pHObGU26ky.ZrshUqop6fmzflzM7YmuYh25DXLxkGS', NULL,         'admin', true),
  (2, 'Aarav Sharma', 'aarav@rentify.test',  '$2b$10$WehpcSk0ln5pHObGU26ky.ZrshUqop6fmzflzM7YmuYh25DXLxkGS', '9800000001', 'user',  true),
  (3, 'Sita Rai',     'sita@rentify.test',   '$2b$10$WehpcSk0ln5pHObGU26ky.ZrshUqop6fmzflzM7YmuYh25DXLxkGS', '9800000002', 'user',  true),
  (4, 'Bikash Limbu', 'bikash@rentify.test', '$2b$10$WehpcSk0ln5pHObGU26ky.ZrshUqop6fmzflzM7YmuYh25DXLxkGS', '9800000003', 'user',  true),
  (5, 'Nisha Thapa',  'nisha@rentify.test',  '$2b$10$WehpcSk0ln5pHObGU26ky.ZrshUqop6fmzflzM7YmuYh25DXLxkGS', '9800000004', 'user',  false);

-- ---------------------------------------------------------------------
-- verification_requests (3 approved by the admin, 1 waiting for review)
-- ---------------------------------------------------------------------
INSERT INTO verification_requests
  (user_id, document_type, document_path, status, admin_id, admin_note, submitted_at, reviewed_at) VALUES
  (2, 'citizenship',     'sample-id.png', 'approved', 1, 'Document is clear.', now() - interval '40 days', now() - interval '39 days'),
  (3, 'passport',        'sample-id.png', 'approved', 1, 'Verified.',          now() - interval '38 days', now() - interval '37 days'),
  (4, 'driving_license', 'sample-id.png', 'approved', 1, 'Verified.',          now() - interval '36 days', now() - interval '35 days'),
  (5, 'citizenship',     'sample-id.png', 'pending',  NULL, NULL,              now() - interval '1 day',   NULL);

-- ---------------------------------------------------------------------
-- categories
-- ---------------------------------------------------------------------
INSERT INTO categories (id, name) OVERRIDING SYSTEM VALUE VALUES
  (1, 'Tools'),
  (2, 'Electronics'),
  (3, 'Camping & Outdoor'),
  (4, 'Cameras'),
  (5, 'Sports & Fitness'),
  (6, 'Musical Instruments'),
  (7, 'Kitchen & Events');

-- ---------------------------------------------------------------------
-- items  (id, owner, category, title, description, price/day, deposit, condition, city, active)
-- ---------------------------------------------------------------------
INSERT INTO items
  (id, owner_id, category_id, title, description, price_per_day, security_deposit, condition, city, is_active)
  OVERRIDING SYSTEM VALUE VALUES
  (1,  2, 1, 'Cordless Drill',           'Cordless drill with two batteries and a set of bits. Good for shelves and furniture.',          300,  2000, 'good',     'Kathmandu',  true),
  (2,  2, 4, 'Canon EOS 200D DSLR',      'DSLR with 18-55mm lens, bag and two batteries. Ideal for events and short trips.',               1500, 15000, 'like_new', 'Kathmandu',  true),
  (3,  3, 3, '4-Person Camping Tent',    'Waterproof dome tent with rain cover and pegs. Easy to set up.',                                  500,  3000, 'good',     'Pokhara',    true),
  (4,  3, 2, 'Portable Projector',       'HD projector with HDMI cable and small tripod. Great for movie nights and presentations.',       1200,  8000, 'good',     'Pokhara',    true),
  (5,  4, 6, 'Acoustic Guitar',          'Full-size acoustic guitar with a soft case and spare strings.',                                    400,  4000, 'fair',     'Biratnagar', true),
  (6,  4, 5, 'Mountain Bike',            '21-speed mountain bike, recently serviced. Helmet included.',                                      800,  6000, 'good',     'Biratnagar', true),
  (7,  2, 1, 'Pressure Washer',          'Electric pressure washer for cars, walls and courtyards.',                                         600,  5000, 'like_new', 'Kathmandu',  true),
  (8,  3, 2, 'Party Speaker',            'Loud Bluetooth party speaker with microphone input and lights.',                                   700,  5000, 'good',     'Pokhara',    true),
  (9,  4, 3, 'Trekking Backpack 65L',    'Comfortable 65 litre backpack with rain cover.',                                                   250,  1500, 'good',     'Birtamod',   true),
  (10, 2, 7, 'Industrial Mixer Grinder', 'Heavy-duty mixer grinder for large events. Currently not available.',                              350,  2500, 'fair',     'Kathmandu',  false);

-- Photos live in db/seed-files/items/ (credits in CREDITS.md there); scripts/seed.mjs
-- copies them into storage/items/, which /media/items/<file> serves.
INSERT INTO item_images (item_id, image_path, position) VALUES
  (1,  '/media/items/seed-drill.jpg',     0),
  (2,  '/media/items/seed-dslr-1.jpg',    0),
  (2,  '/media/items/seed-dslr-2.jpg',    1),
  (3,  '/media/items/seed-tent.jpg',      0),
  (4,  '/media/items/seed-projector.jpg', 0),
  (5,  '/media/items/seed-guitar.jpg',    0),
  (6,  '/media/items/seed-bike.jpg',      0),
  (7,  '/media/items/seed-washer.jpg',    0),
  (8,  '/media/items/seed-speaker.jpg',   0),
  (9,  '/media/items/seed-backpack.jpg',  0),
  (10, '/media/items/seed-mixer.jpg',     0);

-- ---------------------------------------------------------------------
-- bookings  (total_price = days x price per day, both dates inclusive;
--            security_deposit = the item's deposit when it was requested)
-- ---------------------------------------------------------------------
INSERT INTO bookings
  (id, item_id, renter_id, start_date, end_date, total_price, security_deposit, status,
   created_at, decided_at, handed_over_at, returned_at, return_note)
  OVERRIDING SYSTEM VALUE VALUES
  -- Completed rentals (deposits settled below)
  (1, 1, 3, current_date - 30, current_date - 27, 1200,  2000, 'completed',
      now() - interval '33 days', now() - interval '32 days', now() - interval '30 days', now() - interval '27 days', 'Returned clean, all bits present.'),
  (2, 2, 4, current_date - 25, current_date - 22, 6000,  15000, 'completed',
      now() - interval '28 days', now() - interval '27 days', now() - interval '25 days', now() - interval '22 days', 'Lens cap missing and small scratch on the body.'),
  (3, 6, 3, current_date - 20, current_date - 18, 2400,  6000, 'completed',
      now() - interval '23 days', now() - interval '22 days', now() - interval '20 days', now() - interval '18 days', 'Frame cracked, bike not usable.'),
  (4, 3, 2, current_date - 15, current_date - 13, 1500,  3000, 'completed',
      now() - interval '18 days', now() - interval '17 days', now() - interval '15 days', now() - interval '13 days', 'Tent returned clean and complete.'),

  -- Active: one OVERDUE (ended 3 days ago, not returned) and one in progress
  (5, 4, 4, current_date - 8,  current_date - 3,  7200,  8000, 'active',
      now() - interval '11 days', now() - interval '10 days', now() - interval '8 days', NULL, NULL),
  (6, 5, 2, current_date - 1,  current_date + 2,  1600,  4000, 'active',
      now() - interval '4 days',  now() - interval '3 days',  now() - interval '1 day',  NULL, NULL),

  -- Approved, starts soon
  (7, 7, 3, current_date + 3,  current_date + 5,  1800,  5000, 'approved',
      now() - interval '2 days',  now() - interval '1 day',   NULL, NULL, NULL),

  -- Pending requests (waiting for the owner)
  (8, 1, 4, current_date + 5,  current_date + 7,  900,   2000, 'pending',
      now() - interval '1 day',   NULL, NULL, NULL, NULL),
  (9, 8, 2, current_date + 10, current_date + 11, 1400,  5000, 'pending',
      now() - interval '3 hours', NULL, NULL, NULL, NULL),

  -- Rejected and cancelled
  (10, 2, 3, current_date + 2, current_date + 4,  4500,  15000, 'rejected',
      now() - interval '5 days',  now() - interval '4 days',  NULL, NULL, NULL),
  (11, 9, 3, current_date + 4, current_date + 6,  750,   1500, 'cancelled',
      now() - interval '6 days',  now() - interval '5 days',  NULL, NULL, NULL);

-- ---------------------------------------------------------------------
-- deposits  (created when a booking is approved)
-- ---------------------------------------------------------------------
INSERT INTO deposits
  (booking_id, amount, status, refunded_amount, reason, created_at, settled_at) VALUES
  -- Settled: full refund, partial refund, forfeited
  (1,  2000, 'refunded',           2000,  NULL,                                       now() - interval '32 days', now() - interval '27 days'),
  (2, 15000, 'partially_refunded', 12000, 'Lens cap lost and a small scratch.',       now() - interval '27 days', now() - interval '22 days'),
  (3,  6000, 'forfeited',          0,     'Bike frame cracked and unusable.',         now() - interval '22 days', now() - interval '18 days'),
  (4,  3000, 'refunded',           3000,  NULL,                                       now() - interval '17 days', now() - interval '13 days'),
  -- Still held (active and approved bookings)
  (5,  8000, 'held',               0,     NULL,                                       now() - interval '10 days', NULL),
  (6,  4000, 'held',               0,     NULL,                                       now() - interval '3 days',  NULL),
  (7,  5000, 'held',               0,     NULL,                                       now() - interval '1 day',   NULL),
  -- Booking 11 was approved, then cancelled: deposit refunded in full
  (11, 1500, 'refunded',           1500,  NULL,                                       now() - interval '5 days',  now() - interval '4 days');

-- ---------------------------------------------------------------------
-- reviews  (both sides review each completed booking)
-- ---------------------------------------------------------------------
INSERT INTO reviews (booking_id, reviewer_id, reviewee_id, rating, comment) VALUES
  (1, 3, 2, 5, 'Drill worked perfectly and the owner was very helpful.'),
  (1, 2, 3, 5, 'Returned on time and in clean condition.'),
  (2, 4, 2, 4, 'Camera was in good shape. Pickup started a little late.'),
  (2, 2, 4, 3, 'Polite, but the lens cap was lost.'),
  (3, 3, 4, 2, 'The bike chain kept slipping during the ride.'),
  (3, 4, 3, 1, 'The bike came back damaged.'),
  (4, 2, 3, 5, 'Tent was clean and had everything in the bag.'),
  (4, 3, 2, 5, 'Great renter, would lend again.');

-- ---------------------------------------------------------------------
-- Keep the ID counters ahead of the explicit IDs used above
-- ---------------------------------------------------------------------
SELECT setval(pg_get_serial_sequence('users',      'id'), (SELECT max(id) FROM users));
SELECT setval(pg_get_serial_sequence('categories', 'id'), (SELECT max(id) FROM categories));
SELECT setval(pg_get_serial_sequence('items',      'id'), (SELECT max(id) FROM items));
SELECT setval(pg_get_serial_sequence('bookings',   'id'), (SELECT max(id) FROM bookings));