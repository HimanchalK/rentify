import { notFound } from "next/navigation";
import { ItemForm } from "@/components/items/item-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8">
      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-title font-semibold tracking-tight">Edit listing</CardTitle>
          <CardDescription className="break-words">{item.title}</CardDescription>
        </CardHeader>
        <CardContent>
          <ItemForm action={updateItemAction} categories={categories} item={item} submitLabel="Save changes" />
        </CardContent>
      </Card>
    </main>
  );
}
