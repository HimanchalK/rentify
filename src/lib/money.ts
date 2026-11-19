// Money arrives from PostgreSQL `numeric` columns as strings ("1500.50").
// Whole rupees are shown without decimals; anything with paisa always gets two digits,
// so "1500.5" never appears. The locale is pinned so the server's own locale setting
// cannot change the separators.
export function formatRs(amount: string | number): string {
  const n = Number(amount);
  const decimals = Number.isInteger(n) ? 0 : 2;
  return `Rs ${n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
}
