import { notFound } from "next/navigation";
import { ItemForm } from "@/components/items/item-form";
import { Page, PageHeader } from "@/components/layout/page";
import { Card, CardContent } from "@/components/ui/card";
import { findItemById, listCategories } from "@/db/queries/items";
import { requireUser } from "@/lib/auth/guards";
import { idSchema } from "@/lib/validation/verification";
import { updateItemAction } from "../../actions";

export const metadata = { title: "Edit listing | Rentify" };

export default async function EditItemPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();

  const item = await findItemById(id);
  // Someone else's item is a 404, not a "forbidden": no reason to confirm it exists.
  if (!item || item.ownerId !== user.id) notFound();

  const categories = await listCategories();

  return (
    <Page width="form">
      <PageHeader
        back={{ href: `/items/${item.id}`, label: "Back to listing" }}
        title="Edit listing"
        description={item.title}
      />
      <Card>
        <CardContent>
          <ItemForm action={updateItemAction} categories={categories} item={item} submitLabel="Save changes" />
        </CardContent>
      </Card>
    </Page>
  );
}
