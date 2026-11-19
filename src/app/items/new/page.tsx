import { ItemForm } from "@/components/items/item-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { listCategories } from "@/db/queries/items";
import { requireVerified } from "@/lib/auth/guards";
import { createItemAction } from "../actions";

export const metadata = { title: "List an item | Rentify" };

export default async function NewItemPage() {
  await requireVerified(); // unverified users are sent to /profile/verify?required=1
  const categories = await listCategories();

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8">
      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-title font-semibold tracking-tight">List an item</CardTitle>
          <CardDescription>Tell renters what it is, what it costs and where it is.</CardDescription>
        </CardHeader>
        <CardContent>
          <ItemForm action={createItemAction} categories={categories} submitLabel="Publish listing" />
        </CardContent>
      </Card>
    </main>
  );
}
