import { ItemForm } from "@/components/items/item-form";
import { Page, PageHeader } from "@/components/layout/page";
import { Card, CardContent } from "@/components/ui/card";
import { listCategories } from "@/db/queries/items";
import { requireVerified } from "@/lib/auth/guards";
import { createItemAction } from "../actions";

export const metadata = { title: "List an item | Rentify" };

export default async function NewItemPage() {
  await requireVerified(); // unverified users are sent to /profile/verify?required=1
  const categories = await listCategories();

  return (
    <Page width="form">
      <PageHeader
        title="List an item"
        description="Tell renters what it is, what it costs and where it is."
      />
      <Card>
        <CardContent>
          <ItemForm action={createItemAction} categories={categories} submitLabel="Publish listing" />
        </CardContent>
      </Card>
    </Page>
  );
}
