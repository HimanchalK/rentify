-- BR-18: a renter may not have two waiting requests for the same item on overlapping dates.

-- Duplicates made before this rule: keep the first one, reject the later ones.
UPDATE bookings later
SET status = 'rejected', decided_at = now()
WHERE later.status = 'pending'
  AND EXISTS (
    SELECT 1 FROM bookings earlier
    WHERE earlier.item_id = later.item_id
      AND earlier.renter_id = later.renter_id
      AND earlier.status = 'pending'
      AND earlier.id < later.id
      AND daterange(earlier.start_date, earlier.end_date, '[]')
          && daterange(later.start_date, later.end_date, '[]')
  );

-- The same idea as bookings_no_overlap, but per renter and for pending requests.
ALTER TABLE bookings ADD CONSTRAINT bookings_no_duplicate_request EXCLUDE USING gist (
  item_id WITH =,
  renter_id WITH =,
  daterange(start_date, end_date, '[]') WITH &&
) WHERE (status = 'pending');
