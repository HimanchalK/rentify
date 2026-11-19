import { beforeEach, describe, expect, it } from "vitest";
import { query, withTransaction } from "@/db";
import { resetDb } from "../helpers/db";

beforeEach(resetDb);

const count = async () => (await query("SELECT 1 FROM categories")).length;

describe("withTransaction (all or nothing)", () => {
  it("commits every statement when the function succeeds", async () => {
    await withTransaction(async (tx) => {
      await tx.query("INSERT INTO categories (name) VALUES ($1)", ["Tools"]);
      await tx.query("INSERT INTO categories (name) VALUES ($1)", ["Cameras"]);
    });
    expect(await count()).toBe(2);
  });

  it("rolls back EVERYTHING when a later step throws", async () => {
    await expect(
      withTransaction(async (tx) => {
        await tx.query("INSERT INTO categories (name) VALUES ($1)", ["Tools"]);
        throw new Error("something went wrong");
      })
    ).rejects.toThrow("something went wrong");
    expect(await count()).toBe(0);
  });

  it("rolls back when the database rejects a statement", async () => {
    await expect(
      withTransaction(async (tx) => {
        await tx.query("INSERT INTO categories (name) VALUES ($1)", ["Tools"]);
        await tx.query("INSERT INTO categories (name) VALUES ($1)", ["Tools"]); // duplicate name
      })
    ).rejects.toMatchObject({ code: "23505" });
    expect(await count()).toBe(0);
  });
});
