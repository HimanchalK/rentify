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
export type DocumentType = "citizenship" | "passport" | "driving_license" | "national_id";
export type VerificationStatus = "pending" | "approved" | "rejected";

export type VerificationRequest = {
  id: string;
  userId: string;
  documentType: DocumentType;
  documentPath: string; // file name inside storage/verification
  status: VerificationStatus;
  adminNote: string | null;
  submittedAt: Date;
};

export type PendingVerification = VerificationRequest & {
  userFullName: string;
  userEmail: string;
};

export type Condition = "new" | "like_new" | "good" | "fair";

export type Category = { id: string; name: string };

export type CategoryWithPrice = Category & { minPrice: string }; // lowest price per day

export type ItemSummary = {
  id: string;
  title: string;
  pricePerDay: string;      // numeric columns arrive as strings
  securityDeposit: string;
  city: string;
  condition: Condition;
  categoryName: string;
  ownerName: string;
  averageRating: string | null;
  reviewCount: number;
  image: string | null;
};

export type ItemDetail = {
  id: string;
  ownerId: string;
  categoryId: string;
  title: string;
  description: string;
  pricePerDay: string;
  securityDeposit: string;
  condition: Condition;
  city: string;
  isActive: boolean;
  createdAt: Date;
  categoryName: string;
  ownerName: string;
  ownerVerified: boolean;
  averageRating: string | null;
  reviewCount: number;
  images: string[];
};

export type OwnerItem = {
  id: string;
  title: string;
  pricePerDay: string;
  city: string;
  isActive: boolean;
  createdAt: Date;
  categoryName: string;
  image: string | null;
  bookingCount: number;
  pendingCount: number;
};

export type BookingStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "cancelled"
  | "active"
  | "completed";

export type DepositStatus = "held" | "refunded" | "partially_refunded" | "forfeited";

export type Booking = {
  id: string;
  itemId: string;
  renterId: string;
  startDate: string;        // "YYYY-MM-DD"
  endDate: string;
  totalPrice: string;
  securityDeposit: string;  // agreed when requesting (BR-5)
  status: BookingStatus;
  createdAt: Date;
  decidedAt: Date | null;
  handedOverAt: Date | null;
  returnedAt: Date | null;
  returnNote: string | null;
};

// A booking with the bits of the item, owner and renter the pages need.
export type BookingDetail = Booking & {
  itemTitle: string;
  itemImage: string | null;
  ownerId: string;
  ownerName: string;
  renterName: string;
  depositAmount: string | null;
  depositStatus: DepositStatus | null;
  depositRefunded: string | null;
  depositReason: string | null;
  depositSettledAt: Date | null;
};

// The booking page also shows how to reach the other person. Null unless approved or active.
export type BookingWithContacts = BookingDetail & {
  ownerEmail: string | null;
  ownerPhone: string | null;
  renterEmail: string | null;
  renterPhone: string | null;
};
