import Link from "next/link";
import { SubmitButton } from "@/components/ui/submit-button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

// The card around the login and register forms. `other` is the link to the other form.
export function AuthCard({ title, description, action, submitLabel, other, children }: {
  title: string;
  description: string;
  action: (formData: FormData) => void;
  submitLabel: string;
  other: { question: string; href: string; label: string };
  children: React.ReactNode; // the fields
}) {
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle className="font-heading text-section font-semibold tracking-tight">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <form action={action}>
        <CardContent className="space-y-4">{children}</CardContent>
        <CardFooter className="mt-2 flex flex-col gap-4">
          <SubmitButton className="w-full">{submitLabel}</SubmitButton>
          <p className="text-sm text-muted-foreground">
            {other.question}{" "}
            <Link href={other.href} className="font-medium text-foreground underline underline-offset-4">{other.label}</Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
