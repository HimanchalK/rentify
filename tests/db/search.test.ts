import { beforeEach, describe, expect, it } from "vitest";
import { query } from "@/db";
import { createItem, listCategoriesWithItems, listCities, PAGE_SIZE, searchItems, setItemActive } from "@/db/queries/items";
import { daysFromToday, todayISO } from "@/lib/dates";
import type { ItemInput } from "@/lib/validation/item";
import { resetDb } from "../helpers/db";
import { createBooking, createCategory, createUser } from "../helpers/factories";

beforeEach(resetDb);

const base = (categoryId: string, over: Partial<ItemInput> = {}): ItemInput => ({
  title: "Item", description: "", categoryId, pricePerDay: 100,
  securityDeposit: 0, condition: "good", city: "Kathmandu", ...over,
});

async function world() {
  const ownerId = await createUser();
  const renterId = await createUser();
  const tools = await createCategory("Tools");
  const cameras = await createCategory("Cameras");

  const drill = await createItem(ownerId, base(tools, { title: "Bosch Drill", description: "Cordless drill", pricePerDay: 300 }));
  const camera = await createItem(ownerId, base(cameras, { title: "Canon Camera", description: "DSLR with lens", pricePerDay: 1500, city: "Pokhara" }));
  const tent = await createItem(ownerId, base(tools, { title: "Camping Tent", description: "Waterproof", pricePerDay: 500, city: "Pokhara" }));
  return { ownerId, renterId, tools, cameras, drill: drill.id, camera: camera.id, tent: tent.id };
}

const titles = async (filters: Parameters<typeof searchItems>[0]) =>
  (await searchItems(filters)).items.map((i) => i.title).sort();

describe("search filters", () => {
  it("returns every active item when no filter is given", async () => {
    await world();
    const result = await searchItems({});
    expect(result.total).toBe(3);
    expect(result.page).toBe(1);
  });

  it("hides deactivated items", async () => {
    const { ownerId, drill } = await world();
    await setItemActive(drill, ownerId, false);
    expect(await titles({})).toEqual(["Camping Tent", "Canon Camera"]);
  });

  it("matches the keyword against the title and the description, ignoring case", async () => {
    await world();
    expect(await titles({ q: "drill" })).toEqual(["Bosch Drill"]);   // title
    expect(await titles({ q: "WATERPROOF" })).toEqual(["Camping Tent"]); // description
    expect(await titles({ q: "nothing here" })).toEqual([]);
  });

  it("treats SQL characters in the keyword as ordinary text", async () => {
    await world();
    // Parameters: if the value were pasted into the SQL, this would break the query
    expect(await titles({ q: "'; DROP TABLE items; --" })).toEqual([]);
    expect((await searchItems({})).total).toBe(3); // the table is still there
    // LIKE wildcards: % and _ must match themselves, not everything
    expect(await titles({ q: "%" })).toEqual([]);
    expect(await titles({ q: "_" })).toEqual([]);
    expect(await titles({ q: "Bosch_Drill" })).toEqual([]); // _ is not "any character"
  });

  it("filters by category and by city", async () => {
    const { tools } = await world();
    expect(await titles({ category: tools })).toEqual(["Bosch Drill", "Camping Tent"]);
    expect(await titles({ city: "pokhara" })).toEqual(["Camping Tent", "Canon Camera"]);
  });

  it("filters by price range, inclusive at both ends", async () => {
    await world();
    expect(await titles({ minPrice: 500 })).toEqual(["Camping Tent", "Canon Camera"]);
    expect(await titles({ maxPrice: 500 })).toEqual(["Bosch Drill", "Camping Tent"]);
    expect(await titles({ minPrice: 400, maxPrice: 600 })).toEqual(["Camping Tent"]);
  });

  it("combines several filters", async () => {
    const { tools } = await world();
    expect(await titles({ category: tools, city: "Pokhara", maxPrice: 600 })).toEqual(["Camping Tent"]);
  });
});

describe("date availability filter", () => {
  it("hides an item whose approved booking overlaps the chosen dates", async () => {
    const { drill, renterId } = await world();
    await createBooking(drill, renterId, "2030-03-10", "2030-03-15", "approved");
    expect(await titles({ from: "2030-03-14", to: "2030-03-20" })).toEqual(["Camping Tent", "Canon Camera"]);
  });

  it("still shows it for dates that do not overlap", async () => {
    const { drill, renterId } = await world();
    await createBooking(drill, renterId, "2030-03-10", "2030-03-15", "approved");
    expect(await titles({ from: "2030-03-16", to: "2030-03-20" })).toHaveLength(3);
  });

  it("hides a late item for any dates until it is returned", async () => {
    const { drill, renterId } = await world();
    const booking = await createBooking(drill, renterId, daysFromToday(-5), daysFromToday(-1), "active");
    const nextWeek = { from: daysFromToday(7), to: daysFromToday(9) };
    expect(await titles(nextWeek)).toEqual(["Camping Tent", "Canon Camera"]);

    await query(`UPDATE bookings SET status = 'completed' WHERE id = $1`, [booking]);
    expect(await titles(nextWeek)).toHaveLength(3);
  });

  it("does not call an item late on its last booked day", async () => {
    const { drill, renterId } = await world();
    await createBooking(drill, renterId, daysFromToday(-5), todayISO(), "active");
    expect(await titles({ from: daysFromToday(7), to: daysFromToday(9) })).toHaveLength(3);
  });

  it("ignores pending, rejected and cancelled bookings", async () => {
    const { drill, renterId } = await world();
    await createBooking(drill, renterId, "2030-03-10", "2030-03-15", "pending");
    await createBooking(drill, renterId, "2030-03-10", "2030-03-15", "rejected");
    expect(await titles({ from: "2030-03-10", to: "2030-03-15" })).toHaveLength(3);
  });

  it("needs both dates: one alone does not filter", async () => {
    const { drill, renterId } = await world();
    await createBooking(drill, renterId, "2030-03-10", "2030-03-15", "approved");
    expect(await titles({ from: "2030-03-12" })).toHaveLength(3);
  });
});

describe("pagination", () => {
  it("splits results into pages and reports the count", async () => {
    const ownerId = await createUser();
    const categoryId = await createCategory("Tools");
    for (let i = 0; i < PAGE_SIZE + 2; i++) {
      await createItem(ownerId, base(categoryId, { title: `Item ${i}` }));
    }
    const first = await searchItems({});
    expect(first.items).toHaveLength(PAGE_SIZE);
    expect(first.total).toBe(PAGE_SIZE + 2);
    expect(first.pageCount).toBe(2);

    const second = await searchItems({ page: 2 });
    expect(second.items).toHaveLength(2);
    expect(second.page).toBe(2);

    const ids = new Set([...first.items, ...second.items].map((i) => i.id));
    expect(ids.size).toBe(PAGE_SIZE + 2); // no item appears on both pages
  });

  it("returns an empty page past the end, without crashing", async () => {
    await world();
    const result = await searchItems({ page: 50 });
    expect(result.items).toEqual([]);
    expect(result.total).toBe(0);
  });
});

describe("listCities", () => {
  it("lists each city of an active item once, in alphabetical order", async () => {
    const { ownerId, tools } = await world(); // Kathmandu, Pokhara, Pokhara
    const hidden = await createItem(ownerId, base(tools, { city: "Biratnagar" }));
    await setItemActive(hidden.id, ownerId, false);
    expect(await listCities()).toEqual(["Kathmandu", "Pokhara"]);
  });
});

describe("categories for the home page tiles", () => {
  it("gives each category its lowest price per day", async () => {
    const { cameras, tools } = await world(); // tools: 300 and 500, cameras: 1500
    expect(await listCategoriesWithItems()).toEqual([
      { id: cameras, name: "Cameras", minPrice: "1500.00" },
      { id: tools, name: "Tools", minPrice: "300.00" },
    ]);
  });

  it("leaves out deactivated items, and categories with nothing to rent", async () => {
    const { ownerId, drill, camera, tools } = await world();
    await createCategory("Empty");
    await setItemActive(drill, ownerId, false);
    await setItemActive(camera, ownerId, false);
    expect(await listCategoriesWithItems()).toEqual([{ id: tools, name: "Tools", minPrice: "500.00" }]);
  });
});
