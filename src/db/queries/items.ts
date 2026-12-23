import "server-only";
import { db as defaultDb, query, type Db } from "@/db";
import { todayISO } from "@/lib/dates";
import type { Category, CategoryWithPrice, ItemDetail, ItemSummary, OwnerItem } from "@/types/models";
import type { ItemInput, SearchInput } from "@/lib/validation/item";

export const PAGE_SIZE = 9;

// Turns %, _ and \ into ordinary characters inside a LIKE/ILIKE pattern.
const escapeLike = (value: string) => value.replace(/[\\%_]/g, (char) => `\\${char}`);

export function listCategories(): Promise<Category[]> {
  return query<Category>(`SELECT id, name FROM categories ORDER BY name`);
}

// The categories that have something to rent right now, each with its lowest price per day.
// The inner JOIN is what leaves out categories without an active item.
export function listCategoriesWithItems(): Promise<CategoryWithPrice[]> {
  return query<CategoryWithPrice>(
    `SELECT c.id, c.name, min(i.price_per_day) AS "minPrice"
     FROM categories c
     JOIN items i ON i.category_id = c.id AND i.is_active
     GROUP BY c.id, c.name
     ORDER BY c.name`
  );
}

export async function createItem(
  ownerId: string,
  input: ItemInput,
  db: Db = defaultDb
): Promise<{ id: string }> {
  const rows = await db.query<{ id: string }>(
    `INSERT INTO items (owner_id, category_id, title, description, price_per_day,
                        security_deposit, condition, city)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id`,
    [ownerId, input.categoryId, input.title, input.description, input.pricePerDay,
     input.securityDeposit, input.condition, input.city]
  );
  return rows[0];
}

// The owner check is part of the WHERE clause, so another user's item simply does not
// match and nothing is updated. Returns false in that case.
export async function updateItem(
  itemId: string,
  ownerId: string,
  input: ItemInput,
  db: Db = defaultDb
): Promise<boolean> {
  const rows = await db.query(
    `UPDATE items
     SET category_id = $3, title = $4, description = $5, price_per_day = $6,
         security_deposit = $7, condition = $8, city = $9
     WHERE id = $1 AND owner_id = $2
     RETURNING id`,
    [itemId, ownerId, input.categoryId, input.title, input.description, input.pricePerDay,
     input.securityDeposit, input.condition, input.city]
  );
  return rows.length > 0;
}

export async function setItemActive(itemId: string, ownerId: string, isActive: boolean): Promise<boolean> {
  const rows = await query(
    `UPDATE items SET is_active = $3 WHERE id = $1 AND owner_id = $2 RETURNING id`,
    [itemId, ownerId, isActive]
  );
  return rows.length > 0;
}

// Deleting is only allowed while an item has no bookings at all (BR-15). The foreign key
// (ON DELETE RESTRICT) enforces it: with bookings, this throws and isDeleteBlocked(err)
// is true. There is no separate count first, because a booking could arrive in between.
export async function deleteItem(itemId: string, ownerId: string): Promise<boolean> {
  const rows = await query(
    `DELETE FROM items WHERE id = $1 AND owner_id = $2 RETURNING id`,
    [itemId, ownerId]
  );
  return rows.length > 0;
}

// The first photo of item i, or null. Used wherever a list shows one picture per item.
export const FIRST_IMAGE = `(SELECT im.image_path FROM item_images im
  WHERE im.item_id = i.id ORDER BY im.position, im.id LIMIT 1)`;

const DETAIL_COLUMNS = `i.id, i.owner_id AS "ownerId", i.category_id AS "categoryId",
  i.title, i.description, i.price_per_day AS "pricePerDay",
  i.security_deposit AS "securityDeposit", i.condition, i.city,
  i.is_active AS "isActive", i.created_at AS "createdAt",
  c.name AS "categoryName", u.full_name AS "ownerName", u.is_verified AS "ownerVerified"`;

// One row per item, with its images gathered into an array by the database.
export async function findItemById(itemId: string): Promise<ItemDetail | null> {
  const rows = await query<ItemDetail>(
    `SELECT ${DETAIL_COLUMNS},
            r.average_rating AS "averageRating",
            COALESCE(r.review_count, 0)::int AS "reviewCount",
            COALESCE(
              (SELECT array_agg(im.image_path ORDER BY im.position, im.id)
               FROM item_images im WHERE im.item_id = i.id),
              '{}'
            ) AS images
     FROM items i
     JOIN categories c ON c.id = i.category_id
     JOIN users u      ON u.id = i.owner_id
     LEFT JOIN item_ratings r ON r.item_id = i.id
     WHERE i.id = $1`,
    [itemId]
  );
  return rows[0] ?? null;
}

export function listItemsByOwner(ownerId: string): Promise<OwnerItem[]> {
  return query<OwnerItem>(
    `SELECT i.id, i.title, i.price_per_day AS "pricePerDay", i.city,
            i.is_active AS "isActive", i.created_at AS "createdAt",
            c.name AS "categoryName",
            ${FIRST_IMAGE} AS "image",
            (SELECT count(*) FROM bookings b WHERE b.item_id = i.id)::int AS "bookingCount",
            (SELECT count(*) FROM bookings b
              WHERE b.item_id = i.id AND b.status = 'pending'
                AND b.start_date >= $2::date)::int AS "pendingCount"
     FROM items i
     JOIN categories c ON c.id = i.category_id
     WHERE i.owner_id = $1
     ORDER BY i.created_at DESC, i.id DESC`,
    [ownerId, todayISO()]
  );
}

/**
 * Search is the one place where the SQL text itself changes with the input, because the
 * user picks which filters to apply. The TEXT is built from fixed strings only; every
 * VALUE goes in through a numbered placeholder ($1, $2, ...). Nothing the user types is
 * ever pasted into the statement, so the query cannot be rewritten by what they type.
 */
// The cities that have at least one active item, for the city filter on the browse page.
export async function listCities(): Promise<string[]> {
  const rows = await query<{ city: string }>(
    "SELECT DISTINCT city FROM items WHERE is_active ORDER BY city"
  );
  return rows.map((r) => r.city);
}

export async function searchItems(
  filters: Partial<SearchInput>
): Promise<{ items: ItemSummary[]; total: number; page: number; pageCount: number }> {
  const where: string[] = ["i.is_active"];
  const values: unknown[] = [];
  const placeholder = (value: unknown) => `$${values.push(value)}`;

  if (filters.q) {
    // Two different protections are needed here:
    //  1. the value goes in as a parameter, so it can never change the SQL (injection);
    //  2. % and _ are wildcards INSIDE a LIKE pattern, so they are escaped as well,
    //     otherwise searching for "%" would match every item.
    const like = `%${escapeLike(filters.q)}%`;
    where.push(
      `(i.title ILIKE ${placeholder(like)} ESCAPE '\\' OR i.description ILIKE ${placeholder(like)} ESCAPE '\\')`
    );
  }
  if (filters.category) where.push(`i.category_id = ${placeholder(filters.category)}`);
  if (filters.city) where.push(`i.city ILIKE ${placeholder(filters.city)}`);
  if (filters.minPrice !== undefined) where.push(`i.price_per_day >= ${placeholder(filters.minPrice)}`);
  if (filters.maxPrice !== undefined) where.push(`i.price_per_day <= ${placeholder(filters.maxPrice)}`);

  // Free between two dates: no approved or active booking overlaps that range, and the item
  // is not overdue (BR-16). A late item is still with the renter, so it is hidden for any
  // dates until the owner settles the return.
  if (filters.from && filters.to) {
    where.push(
      `NOT EXISTS (
         SELECT 1 FROM bookings b
         WHERE b.item_id = i.id
           AND b.status IN ('approved', 'active')
           AND (
             daterange(b.start_date, b.end_date, '[]')
               && daterange(${placeholder(filters.from)}::date, ${placeholder(filters.to)}::date, '[]')
             OR (b.status = 'active' AND b.end_date < ${placeholder(todayISO())}::date)
           )
       )`
    );
  }

  const page = filters.page ?? 1;
  const limit = placeholder(PAGE_SIZE);
  const offset = placeholder((page - 1) * PAGE_SIZE);

  const rows = await query<ItemSummary & { total: string }>(
    `SELECT i.id, i.title, i.price_per_day AS "pricePerDay",
            i.security_deposit AS "securityDeposit", i.city, i.condition,
            c.name AS "categoryName",
            u.full_name AS "ownerName",
            r.average_rating AS "averageRating",
            COALESCE(r.review_count, 0)::int AS "reviewCount",
            ${FIRST_IMAGE} AS "image",
            count(*) OVER () AS total
     FROM items i
     JOIN categories c ON c.id = i.category_id
     JOIN users u      ON u.id = i.owner_id
     LEFT JOIN item_ratings r ON r.item_id = i.id
     WHERE ${where.join(" AND ")}
     ORDER BY i.created_at DESC, i.id DESC
     LIMIT ${limit} OFFSET ${offset}`,
    values
  );

  const total = rows.length > 0 ? Number(rows[0].total) : 0;
  return {
    items: rows.map(({ total: _total, ...item }) => item),
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

// Swaps an item's photos for new ones and returns the old paths. Deleting first frees
// positions 0, 1, 2... for the new rows. Call it inside a transaction (pass tx), so a
// failed INSERT cannot leave the item without photos.
export async function replaceItemImages(itemId: string, paths: string[], db: Db): Promise<string[]> {
  const old = await db.query<{ imagePath: string }>(
    `DELETE FROM item_images WHERE item_id = $1 RETURNING image_path AS "imagePath"`,
    [itemId]
  );
  await addItemImages(itemId, paths, db);
  return old.map((row) => row.imagePath);
}

// Numbers photos from position 0, so the item must not have any photos yet.
export async function addItemImages(itemId: string, paths: string[], db: Db = defaultDb): Promise<void> {
  if (paths.length === 0) return;
  // One INSERT with as many value groups as there are images
  const groups = paths.map((_, i) => `($1, $${i * 2 + 2}, $${i * 2 + 3})`).join(", ");
  const values: unknown[] = [itemId];
  paths.forEach((path, i) => values.push(path, i));
  await db.query(`INSERT INTO item_images (item_id, image_path, position) VALUES ${groups}`, values);
}
