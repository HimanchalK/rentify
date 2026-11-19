import { describe, expect, it } from "vitest";
import { formatRs } from "@/lib/money";

describe("formatRs", () => {
  it("shows whole amounts without decimals, with thousands separators", () => {
    expect(formatRs("1500.00")).toBe("Rs 1,500");
    expect(formatRs("9999999.00")).toBe("Rs 9,999,999");
    expect(formatRs(0)).toBe("Rs 0");
  });

  it("always shows two decimals when there are paisa", () => {
    expect(formatRs("1500.50")).toBe("Rs 1,500.50");
    expect(formatRs("99999999.99")).toBe("Rs 99,999,999.99");
    expect(formatRs("0.5")).toBe("Rs 0.50");
  });

  it("uses the same grouping whatever the machine's locale is", () => {
    // en-US is pinned, so a server set to de-DE still prints 1,500 and not 1.500
    expect(formatRs(1500)).toBe("Rs 1,500");
  });
});
