import { describe, it, expect } from "vitest";
import { query } from "@/db";

describe("database connection", () => {
  it("is connected to the test database, not the real one", async () => {
    const rows = await query<{ db: string }>("SELECT current_database() AS db");
    expect(rows[0].db).toBe("rentify_test");
  });
});