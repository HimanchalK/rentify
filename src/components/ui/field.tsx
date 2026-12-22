import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

// A label, the field itself (children) and its first error, in the order every form uses.
export function Field({ id, label, error, className, children }: {
  id: string;
  label: React.ReactNode;
  error?: string[];
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("space-y-2", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && <p className="text-sm text-destructive">{error[0]}</p>}
    </div>
  );
}
