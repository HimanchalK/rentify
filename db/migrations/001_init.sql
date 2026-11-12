-- =====================================================================
-- Rentify: initial schema (001_init.sql)
-- PostgreSQL. Run with: pnpm migrate
-- Do not add BEGIN / COMMIT here: scripts/migrate.mjs wraps this file
-- in a transaction, so a failure leaves nothing half-applied.
-- =====================================================================

-- Needed so a plain column (item_id) can be used together with a date
-- range inside one exclusion constraint (see bookings_no_overlap).
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ---------------------------------------------------------------------
-- users
-- ---------------------------------------------------------------------
CREATE TABLE users (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  full_name     text        NOT NULL CHECK (length(trim(full_name)) > 0),
  email         text        NOT NULL,
  password_hash text        NOT NULL,
  phone         text,
  role          text        NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  is_verified   boolean     NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- Emails are unique ignoring upper/lower case
CREATE UNIQUE INDEX users_email_lower_key ON users (lower(email));

-- ---------------------------------------------------------------------
-- sessions (login sessions; only a hash of the token is stored)
-- ---------------------------------------------------------------------
CREATE TABLE sessions (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    bigint      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  token_hash text        NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX sessions_user_id_idx ON sessions (user_id);

-- ---------------------------------------------------------------------
-- verification_requests (ID documents reviewed by an admin)
-- ---------------------------------------------------------------------
CREATE TABLE verification_requests (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id       bigint      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  document_type text        NOT NULL
                CHECK (document_type IN ('citizenship', 'passport', 'driving_license', 'national_id')),
  document_path text        NOT NULL,
  status        text        NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_id      bigint      REFERENCES users (id) ON DELETE SET NULL,
  admin_note    text,
  submitted_at  timestamptz NOT NULL DEFAULT now(),
  reviewed_at   timestamptz
);

CREATE INDEX verification_requests_user_id_idx ON verification_requests (user_id);
CREATE INDEX verification_requests_status_idx  ON verification_requests (status);

-- A user may have only one pending request at a time (VER-1)
CREATE UNIQUE INDEX verification_one_pending_per_user
  ON verification_requests (user_id) WHERE status = 'pending';

-- ---------------------------------------------------------------------
-- categories
-- ---------------------------------------------------------------------
CREATE TABLE categories (
  id   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL UNIQUE CHECK (length(trim(name)) > 0)
);

-- ---------------------------------------------------------------------
-- items
-- ---------------------------------------------------------------------
CREATE TABLE items (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id         bigint        NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  category_id      bigint        NOT NULL REFERENCES categories (id) ON DELETE RESTRICT,
  title            text          NOT NULL CHECK (length(trim(title)) > 0),
  description      text          NOT NULL DEFAULT '',
  price_per_day    numeric(10,2) NOT NULL CHECK (price_per_day > 0),
  security_deposit numeric(10,2) NOT NULL DEFAULT 0 CHECK (security_deposit >= 0),
  condition        text          NOT NULL CHECK (condition IN ('new', 'like_new', 'good', 'fair')),
  city             text          NOT NULL CHECK (length(trim(city)) > 0),
  is_active        boolean       NOT NULL DEFAULT true,
  created_at       timestamptz   NOT NULL DEFAULT now()
);

CREATE INDEX items_owner_id_idx      ON items (owner_id);
CREATE INDEX items_category_id_idx   ON items (category_id);
CREATE INDEX items_city_idx          ON items (city);
CREATE INDEX items_price_per_day_idx ON items (price_per_day);

-- ---------------------------------------------------------------------
-- item_images
-- ---------------------------------------------------------------------
CREATE TABLE item_images (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  item_id    bigint   NOT NULL REFERENCES items (id) ON DELETE CASCADE,
  image_path text     NOT NULL,
  position   smallint NOT NULL DEFAULT 0 CHECK (position >= 0),
  UNIQUE (item_id, position)
);

-- ---------------------------------------------------------------------
-- bookings
-- ---------------------------------------------------------------------
CREATE TABLE bookings (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  item_id         bigint        NOT NULL REFERENCES items (id) ON DELETE RESTRICT,
  renter_id       bigint        NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  start_date      date          NOT NULL,
  end_date        date          NOT NULL,
  -- Price at the time of the request. Stored on purpose: later changes to the
  -- item's price must not change old bookings.
  total_price     numeric(10,2) NOT NULL CHECK (total_price >= 0),
  status          text          NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled', 'active', 'completed')),
  created_at      timestamptz   NOT NULL DEFAULT now(),
  decided_at      timestamptz,
  handed_over_at  timestamptz,
  returned_at     timestamptz,
  return_note     text,

  CONSTRAINT bookings_dates_valid CHECK (end_date >= start_date),

  -- BR-6: two approved/active bookings of the same item may not overlap.
  -- Both dates are inclusive, hence '[]'.
  CONSTRAINT bookings_no_overlap EXCLUDE USING gist (
    item_id WITH =,
    daterange(start_date, end_date, '[]') WITH &&
  ) WHERE (status IN ('approved', 'active'))
);

CREATE INDEX bookings_item_status_idx ON bookings (item_id, status);
CREATE INDEX bookings_renter_id_idx   ON bookings (renter_id);

-- ---------------------------------------------------------------------
-- deposits (one per booking, created when the booking is approved)
-- ---------------------------------------------------------------------
CREATE TABLE deposits (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  booking_id      bigint        NOT NULL UNIQUE REFERENCES bookings (id) ON DELETE CASCADE,
  amount          numeric(10,2) NOT NULL CHECK (amount >= 0),
  status          text          NOT NULL DEFAULT 'held'
                  CHECK (status IN ('held', 'refunded', 'partially_refunded', 'forfeited')),
  refunded_amount numeric(10,2) NOT NULL DEFAULT 0,
  reason          text,
  created_at      timestamptz   NOT NULL DEFAULT now(),
  settled_at      timestamptz,

  CONSTRAINT deposits_refund_in_range CHECK (refunded_amount >= 0 AND refunded_amount <= amount),

  -- The status must agree with the amounts and the settled time (BR-10, BR-12)
  CONSTRAINT deposits_status_matches_amounts CHECK (
    (status = 'held'               AND refunded_amount = 0 AND settled_at IS NULL) OR
    (status = 'refunded'           AND refunded_amount = amount AND settled_at IS NOT NULL) OR
    (status = 'forfeited'          AND refunded_amount = 0 AND settled_at IS NOT NULL) OR
    (status = 'partially_refunded' AND refunded_amount > 0 AND refunded_amount < amount
                                   AND settled_at IS NOT NULL)
  ),

  -- A reason is required whenever the owner keeps part or all of the deposit
  CONSTRAINT deposits_reason_required CHECK (
    status NOT IN ('partially_refunded', 'forfeited')
    OR (reason IS NOT NULL AND length(trim(reason)) > 0)
  )
);

-- ---------------------------------------------------------------------
-- reviews
-- ---------------------------------------------------------------------
CREATE TABLE reviews (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  booking_id  bigint      NOT NULL REFERENCES bookings (id) ON DELETE CASCADE,
  reviewer_id bigint      NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  reviewee_id bigint      NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  rating      smallint    NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment     text,
  created_at  timestamptz NOT NULL DEFAULT now(),

  UNIQUE (booking_id, reviewer_id),                  -- one review per person per booking
  CONSTRAINT reviews_not_self CHECK (reviewer_id <> reviewee_id)
);

CREATE INDEX reviews_reviewee_id_idx ON reviews (reviewee_id);

-- ---------------------------------------------------------------------
-- Views
-- ---------------------------------------------------------------------

-- BR-14: an item's rating = ratings that renters gave to the item's owner
-- on bookings of that item.
CREATE VIEW item_ratings AS
SELECT b.item_id,
       round(avg(r.rating), 2) AS average_rating,
       count(*)                AS review_count
FROM reviews r
JOIN bookings b ON b.id = r.booking_id
JOIN items i    ON i.id = b.item_id
WHERE r.reviewee_id = i.owner_id
GROUP BY b.item_id;

-- Active items with the details the browse page needs
CREATE VIEW available_items AS
SELECT i.*,
       c.name                        AS category_name,
       u.full_name                   AS owner_name,
       ir.average_rating,
       COALESCE(ir.review_count, 0)  AS review_count
FROM items i
JOIN categories c ON c.id = i.category_id
JOIN users u      ON u.id = i.owner_id
LEFT JOIN item_ratings ir ON ir.item_id = i.id
WHERE i.is_active;