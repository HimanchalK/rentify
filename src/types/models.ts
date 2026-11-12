// Shapes of the data the app works with.
// Note: PostgreSQL bigint columns (all our ids) arrive from the pg driver as strings.

export type UserRole = "user" | "admin";

export type User = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  isVerified: boolean;
  createdAt: Date;
};

// Only used for login checks. Never send this object to a page or component.
export type UserWithPassword = User & { passwordHash: string };
