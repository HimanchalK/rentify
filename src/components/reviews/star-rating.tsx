// Shows a rating as stars plus the number, e.g. "★★★★☆ 4.0". Display only.
export function StarRating({ value }: { value: number | string }) {
  const rating = Number(value);
  const full = Math.floor(rating); // 4.5 shows 4 full stars, never more than earned
  return (
    <span className="whitespace-nowrap text-sm" aria-label={`${rating.toFixed(1)} out of 5`}>
      <span className="text-amber-500">{"★".repeat(full)}</span>
      <span className="text-muted-foreground">{"☆".repeat(5 - full)}</span>{" "}
      {rating.toFixed(1)}
    </span>
  );
}
