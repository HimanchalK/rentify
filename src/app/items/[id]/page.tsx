import Link from "next/link";
import { notFound } from "next/navigation";
import { BookingForm } from "@/components/bookings/booking-form";
import { StarRating } from "@/components/reviews/star-rating";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { findItemById } from "@/db/queries/items";
import { listReviewsForItem, userRating } from "@/db/queries/reviews";
import { getCurrentUser } from "@/lib/auth/session";
import { CONDITION_LABELS } from "@/lib/validation/item";
import { idSchema } from "@/lib/validation/verification";
import { deleteItemAction, setActiveAction } from "../actions";
import { EmptyState } from "@/components/layout/empty-state";
import { formatRs } from "@/lib/money";

const ERRORS: Record<string, string> = {
  "has-bookings": "This item has booking history, so it cannot be deleted. Deactivate it instead.",
};

export default async function ItemDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ id }, { error }, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  if (!idSchema.safeParse(id).success) notFound();

  const item = await findItemById(id);
  if (!item) notFound();

  const isOwner = user?.id === item.ownerId;
  // A deactivated listing stays visible to its owner only.
  if (!item.isActive && !isOwner) notFound();

  // BR-14: the item's rating comes from the item_ratings view (item.averageRating);
  // the owner's rating is the average of everything they were rated, on any item.
  const [reviews, ownerRating] = await Promise.all([listReviewsForItem(item.id), userRating(item.ownerId)]);

  const price = formatRs(item.pricePerDay);
  const deposit = formatRs(item.securityDeposit);

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8">
      {error && ERRORS[error] && (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">
          {ERRORS[error]}
        </p>
      )}

      {!item.isActive && (
        <p className="rounded-lg border bg-muted p-3 text-sm">
          This listing is deactivated, so only you can see it.
        </p>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={item.images[0] ?? "/placeholder.svg"}
            alt={item.title}
            className="w-full rounded-lg border object-cover"
          />
          {item.images.length > 1 && (
            <div className="grid grid-cols-3 gap-2">
              {item.images.slice(1).map((src) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={src} src={src} alt="" className="h-20 w-full rounded border object-cover" />
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div>
            <p className="text-sm text-muted-foreground">{item.categoryName} · {item.city}</p>
            <h1 className="font-heading text-title font-semibold tracking-tight">{item.title}</h1>
            <p className="text-sm text-muted-foreground">
              {item.averageRating ? (
                <>
                  <StarRating value={item.averageRating} /> from {item.reviewCount} review
                  {item.reviewCount === 1 ? "" : "s"}
                </>
              ) : (
                "No reviews yet"
              )}
            </p>
          </div>

          <Card>
            <CardContent className="space-y-1 p-4 text-sm">
              <p><span className="text-2xl font-semibold">{price}</span> <span className="text-muted-foreground">per day</span></p>
              <p className="text-muted-foreground">Security deposit: {deposit}</p>
              <p className="text-muted-foreground">Condition: {CONDITION_LABELS[item.condition]}</p>
              <p className="text-muted-foreground">
                Listed by {item.ownerName}{item.ownerVerified ? " (verified)" : ""}
              </p>
              <p className="text-muted-foreground">
                Owner rating:{" "}
                {ownerRating.average ? (
                  <><StarRating value={ownerRating.average} /> ({ownerRating.count})</>
                ) : (
                  "not rated yet"
                )}
              </p>
            </CardContent>
          </Card>

          {isOwner ? (
            <div className="flex flex-wrap gap-2">
              <Link href={`/items/${item.id}/edit`}
                    className="inline-flex h-9 items-center rounded-md border px-4 text-sm hover:bg-accent">
                Edit listing
              </Link>
              <form action={setActiveAction}>
                <input type="hidden" name="itemId" value={item.id} />
                <input type="hidden" name="isActive" value={item.isActive ? "false" : "true"} />
                <Button type="submit" variant="outline">
                  {item.isActive ? "Deactivate" : "Reactivate"}
                </Button>
              </form>
              <form action={deleteItemAction}>
                <input type="hidden" name="itemId" value={item.id} />
                <Button type="submit" variant="outline">Delete</Button>
              </form>
            </div>
          ) : !item.isActive ? null : !user ? (
            <p className="text-sm text-muted-foreground">
              <Link href="/login" className="underline underline-offset-4">Log in</Link> to request this item.
            </p>
          ) : !user.isVerified ? (
            <p className="text-sm text-muted-foreground">
              <Link href="/profile/verify" className="underline underline-offset-4">Verify your account</Link>{" "}
              to request this item.
            </p>
          ) : (
            <BookingForm itemId={item.id} pricePerDay={item.pricePerDay} />
          )}
        </div>
      </div>

      {item.description && (
        <section className="space-y-2">
          <h2 className="font-heading text-section font-semibold tracking-tight">Description</h2>
          <p className="whitespace-pre-line text-sm">{item.description}</p>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="font-heading text-section font-semibold tracking-tight">Reviews</h2>
        {reviews.length === 0 ? (
          <EmptyState compact>No reviews yet.</EmptyState>
        ) : (
          reviews.map((review) => (
            <Card key={review.id}>
              <CardContent className="space-y-1 p-4 text-sm">
                <p>
                  <StarRating value={review.rating} />{" "}
                  <span className="text-muted-foreground">
                    by {review.reviewerName} ·{" "}
                    {review.createdAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                  </span>
                </p>
                {review.comment && <p>{review.comment}</p>}
              </CardContent>
            </Card>
          ))
        )}
      </section>
    </main>
  );
}
