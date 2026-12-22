import Link from "next/link";
import { notFound } from "next/navigation";
import { BookingForm } from "@/components/bookings/booking-form";
import { WholePhoto } from "@/components/photos/whole-photo";
import { StarRating } from "@/components/reviews/star-rating";
import { Page, PageHeader, Section } from "@/components/layout/page";
import { Alert } from "@/components/ui/alert";
import { FlashToast } from "@/components/ui/flash-toast";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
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
    <Page className="gap-6">
      <FlashToast param="error" tone="error" message={error && ERRORS[error]} />
      {!item.isActive && <Alert>This listing is deactivated, so only you can see it.</Alert>}

      <PageHeader
        title={item.title}
        description={
          <span className="flex flex-wrap items-center gap-x-2">
            {item.averageRating ? (
              <span>
                <StarRating value={item.averageRating} /> from {item.reviewCount.toLocaleString("en-US")} review
                {item.reviewCount === 1 ? "" : "s"}
              </span>
            ) : (
              <span>No reviews yet</span>
            )}
            <span aria-hidden>·</span>
            <span>{item.categoryName} · {item.city}</span>
          </span>
        }
      />

      {/* On a phone: photos, then the booking box, then the details. On a wide screen the
          booking box moves to a column on the right and stays in view while scrolling. */}
      <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr]">
        <div className="min-w-0 space-y-2">
          <WholePhoto src={item.images[0] ?? "/placeholder.svg"} alt={item.title} className="rounded-xl" />
          {item.images.length > 1 && (
            <div className="grid grid-cols-3 gap-2">
              {item.images.slice(1).map((src) => (
                <WholePhoto key={src} src={src} alt="" className="rounded-lg" />
              ))}
            </div>
          )}
        </div>

        {/* One box for the price and whatever the viewer can do next. */}
        <aside className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <Card className="py-0 shadow-lg shadow-black/5 lg:sticky lg:top-24">
            <CardContent className="space-y-4 p-5">
              <div>
                <p><span className="text-2xl font-semibold tabular-nums">{price}</span> <span className="text-muted-foreground">per day</span></p>
                <p className="text-sm text-muted-foreground">Refundable security deposit {deposit}</p>
              </div>
              {isOwner ? (
                <div className="grid grid-cols-2 gap-2 border-t pt-4 [&_button]:w-full">
                  <Link href={`/items/${item.id}/edit`} className={buttonVariants({ className: "col-span-2" })}>
                    Edit listing
                  </Link>
                  <form action={setActiveAction}>
                    <input type="hidden" name="itemId" value={item.id} />
                    <input type="hidden" name="isActive" value={item.isActive ? "false" : "true"} />
                    <SubmitButton variant="outline">
                      {item.isActive ? "Deactivate" : "Reactivate"}
                    </SubmitButton>
                  </form>
                  <form action={deleteItemAction}>
                    <input type="hidden" name="itemId" value={item.id} />
                    <SubmitButton variant="destructive">Delete</SubmitButton>
                  </form>
                </div>
              ) : !item.isActive ? null : !user ? (
                <div className="border-t pt-4">
                  <Link href="/login" className={buttonVariants({ className: "w-full" })}>Log in to request this item</Link>
                </div>
              ) : user.role === "admin" ? (
                <p className="border-t pt-4 text-sm text-muted-foreground">Admins manage the site and cannot request items.</p>
              ) : !user.isVerified ? (
                <div className="space-y-2 border-t pt-4">
                  <Link href="/profile/verify" className={buttonVariants({ className: "w-full" })}>Verify your account</Link>
                  <p className="text-xs text-muted-foreground">Only verified users can request items.</p>
                </div>
              ) : (
                <div className="border-t pt-4">
                  <BookingForm itemId={item.id} pricePerDay={item.pricePerDay} />
                </div>
              )}
            </CardContent>
          </Card>
        </aside>

        <div className="min-w-0 space-y-8">
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 border-y py-5 text-sm">
            <dt className="text-muted-foreground">Condition</dt>
            <dd>{CONDITION_LABELS[item.condition]}</dd>
            <dt className="text-muted-foreground">Listed by</dt>
            <dd className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="break-words">{item.ownerName}</span>
              {item.ownerVerified && (
                <Badge tone="brand">Verified</Badge>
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

          {item.description && (
            <Section title="Description">
              <p className="max-w-prose whitespace-pre-line break-words leading-relaxed">{item.description}</p>
            </Section>
          )}

          <Section title="Reviews">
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
          </Section>
        </div>
      </div>
    </Page>
  );
}
