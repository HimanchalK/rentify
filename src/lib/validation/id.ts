import { z } from "zod";

// Ids are bigint values arriving as digit strings. Checking them first means a
// tampered value gives a clean error instead of a database error.
export const idWithMessage = (message: string) => z.string().regex(/^\d{1,18}$/, message);

export const idSchema = idWithMessage("Invalid id");
