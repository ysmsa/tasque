import { describe, expect, it } from "vitest";
import { formatBytes, localeTag } from "./format";

describe("formatBytes", () => {
  it("keeps small values in bytes", () => {
    expect(formatBytes(0, "en-US")).toBe("0 B");
    expect(formatBytes(1023, "en-US")).toBe("1,023 B");
  });

  it("scales to the appropriate unit", () => {
    expect(formatBytes(1024, "en-US")).toBe("1 KB");
    expect(formatBytes(1536, "en-US")).toBe("1.5 KB");
    expect(formatBytes(1024 * 1024 * 3, "en-US")).toBe("3 MB");
  });

  it("guards invalid input", () => {
    expect(formatBytes(-1, "en-US")).toBe("—");
    expect(formatBytes(Number.NaN, "en-US")).toBe("—");
  });
});

describe("localeTag", () => {
  it("maps supported languages to BCP 47 tags", () => {
    expect(localeTag("tr")).toBe("tr-TR");
    expect(localeTag("en")).toBe("en-US");
  });
});
