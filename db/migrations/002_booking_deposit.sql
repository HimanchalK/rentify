-- The deposit the renter agreed to, stored at request time like total_price.
ALTER TABLE bookings ADD COLUMN security_deposit numeric(10,2) CHECK (security_deposit >= 0);

-- Older bookings: use the deposit already held, or else the item's current one.
UPDATE bookings b
SET security_deposit = COALESCE(
  (SELECT d.amount FROM deposits d WHERE d.booking_id = b.id),
  i.security_deposit
)
FROM items i
WHERE i.id = b.item_id;

ALTER TABLE bookings ALTER COLUMN security_deposit SET NOT NULL;
