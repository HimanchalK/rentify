import "server-only";
import { query } from "@/db";

/**
 * REV-1, BR-13. One INSERT ... SELECT does the whole check: a row is inserted only when
 * the booking is completed and the reviewer is its renter or the item's owner. The
 * reviewee is worked out by the database (the other person in the booking), so it never
 * comes from the form. Returns null when the rules do not allow a review.
 * A second review by the same person hits UNIQUE (booking_id, reviewer_id): error 23505.
 */
export async function createReview(input: {
  bookingId: string;
  reviewerId: string;
  rating: number;
  comment: string;
}): Promise<{ id: string } | null> {
  const rows = await query<{ id: string }>(
    `INSERT INTO reviews (booking_id, reviewer_id, reviewee_id, rating, comment)
     SELECT b.id, $2,
            CASE WHEN b.renter_id = $2 THEN i.owner_id ELSE b.renter_id END,
            $3, $4
     FROM bookings b
     JOIN items i ON i.id = b.item_id
     WHERE b.id = $1
       AND b.status = 'completed'
       AND (b.renter_id = $2 OR i.owner_id = $2)
     RETURNING id`,
    [input.bookingId, input.reviewerId, input.rating, input.comment === "" ? null : input.comment]
  );
  return rows[0] ?? null;
}

// Has this person already reviewed this booking? Used to show the form or their review.
export async function findReviewByReviewer(bookingId: string, reviewerId: string) {
  const rows = await query<{ id: string; revieweeId: string; rating: number; comment: string | null }>(
    `SELECT id, reviewee_id AS "revieweeId", rating, comment
     FROM reviews WHERE booking_id = $1 AND reviewer_id = $2`,
    [bookingId, reviewerId]
  );
  return rows[0] ?? null;
}

export type ItemReview = {
  id: string;
  rating: number;
  comment: string | null;
  reviewerName: string;
  createdAt: Date;
};

// REV-2: the reviews shown on an item page. Same rule as the item_ratings view (BR-14):
// only what renters said about the owner on bookings of THIS item.
export function listReviewsForItem(itemId: string): Promise<ItemReview[]> {
  return query<ItemReview>(
    `SELECT r.id, r.rating, r.comment, u.full_name AS "reviewerName", r.created_at AS "createdAt"
     FROM reviews r
     JOIN bookings b ON b.id = r.booking_id
     JOIN items i    ON i.id = b.item_id
     JOIN users u    ON u.id = r.reviewer_id
     WHERE b.item_id = $1 AND r.reviewee_id = i.owner_id
     ORDER BY r.created_at DESC, r.id DESC`,
    [itemId]
  );
}

// BR-14: a user's rating is the average of every rating they received.
export async function userRating(userId: string): Promise<{ average: string | null; count: number }> {
  const rows = await query<{ average: string | null; count: number }>(
    `SELECT round(avg(rating), 2) AS average, count(*)::int AS count
     FROM reviews WHERE reviewee_id = $1`,
    [userId]
  );
  return rows[0];
}
