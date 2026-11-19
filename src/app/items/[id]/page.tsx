import Link from "next/link";
import { notFound } from "next/navigation";
import { BookingForm } from "@/components/bookings/booking-form";
import { StarRating } from "@/components/reviews/star-rating";
import { Button, buttonVariants } from "@/components/ui/button";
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
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-4 py-8">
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

      <div className="grid gap-8 md:grid-cols-2">
        <div className="min-w-0 space-y-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={item.images[0] ?? "/placeholder.svg"}
            alt={item.title}
            className="aspect-[4/3] w-full rounded-lg bg-muted object-cover"
          />
          {item.images.length > 1 && (
            <div className="grid grid-cols-3 gap-2">
              {item.images.slice(1).map((src) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={src} src={src} alt="" className="aspect-[4/3] w-full rounded-md bg-muted object-cover" />
              ))}
            </div>
          )}
        </div>

        <div className="min-w-0 space-y-6">
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">{item.categoryName} · {item.city}</p>
            <h1 className="font-heading text-title font-semibold tracking-tight break-words">{item.title}</h1>
            <p className="text-sm text-muted-foreground">
              {item.averageRating ? (
                <>
                  <StarRating value={item.averageRating} /> from {item.reviewCount.toLocaleString("en-US")} review
                  {item.reviewCount === 1 ? "" : "s"}
                </>
              ) : (
                "No reviews yet"
              )}
            </p>
          </div>

          {/* Facts as label/value pairs, separated from the header and the booking box by hairlines. */}
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-y py-4 text-sm">
            <dt className="text-muted-foreground">Condition</dt>
            <dd>{CONDITION_LABELS[item.condition]}</dd>
            <dt className="text-muted-foreground">Listed by</dt>
            <dd className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="break-words">{item.ownerName}</span>
              {item.ownerVerified && (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">Verified</span>
              )}
            </dd>
            <dt className="text-muted-foreground">Owner rating</dt>
            <dd>
              {ownerRating.average ? (
                <><StarRating value={ownerRating.average} /> <span className="text-muted-foreground">({ownerRating.count})</span></>
              ) : (
                <span className="text-muted-foreground">Not rated yet</span>
              )}
            </dd>
          </dl>

          {/* One box for the price and whatever the viewer can do next. */}
          <Card className="rounded-lg py-0 ring-border">
            <CardContent className="space-y-4 p-5">
              <div>
                <p><span className="text-2xl font-semibold">{price}</span> <span className="text-muted-foreground">per day</span></p>
                <p className="text-sm text-muted-foreground">Refundable security deposit {deposit}</p>
              </div>

              {isOwner ? (
                <div className="flex flex-wrap gap-2 border-t pt-4">
                  <Link href={`/items/${item.id}/edit`} className={buttonVariants({ variant: "outline" })}>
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
                    <Button type="submit" variant="destructive">Delete</Button>
                  </form>
                </div>
              ) : !item.isActive ? null : !user ? (
                <p className="border-t pt-4 text-sm text-muted-foreground">
                  <Link href="/login" className="font-medium text-foreground underline underline-offset-4">Log in</Link> to request this item.
                </p>
              ) : !user.isVerified ? (
                <p className="border-t pt-4 text-sm text-muted-foreground">
                  <Link href="/profile/verify" className="font-medium text-foreground underline underline-offset-4">Verify your account</Link>{" "}
                  to request this item.
                </p>
              ) : (
                <div className="border-t pt-4">
                  <BookingForm itemId={item.id} pricePerDay={item.pricePerDay} />
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {item.description && (
        <section className="space-y-3 border-t pt-8">
          <h2 className="font-heading text-section font-semibold tracking-tight">Description</h2>
          <p className="max-w-prose whitespace-pre-line break-words text-sm leading-relaxed">{item.description}</p>
        </section>
      )}

      <section className="space-y-3 border-t pt-8">
        <h2 className="font-heading text-section font-semibold tracking-tight">Reviews</h2>
        {reviews.length === 0 ? (
          <EmptyState compact>No reviews yet.</EmptyState>
        ) : (
          <ul className="divide-y">
            {reviews.map((review) => (
              <li key={review.id} className="space-y-1 py-4 text-sm first:pt-0">
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-medium">{review.reviewerName}</span>
                  <span className="text-muted-foreground">
                    {review.createdAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                  </span>
                </p>
                <StarRating value={review.rating} />
                {review.comment && <p className="max-w-prose whitespace-pre-line break-words leading-relaxed">{review.comment}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
