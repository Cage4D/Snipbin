import { describe, expect, it } from "vitest";
import { readerAddress } from "../lib/reader-address";

describe("readerAddress", () => {
  it("believes nobody when there is no proxy", () => {
    expect(readerAddress("203.0.113.7", {})).toBeUndefined();
  });
  it.each([{ VERCEL: "1" }, { TRUST_PROXY: "1" }])("uses the address the proxy added, with %j", (values) => {
    expect(readerAddress("203.0.113.7", values)).toBe("203.0.113.7");
    expect(readerAddress("198.51.100.1, 203.0.113.7", values)).toBe("203.0.113.7");
    expect(readerAddress(null, values)).toBeUndefined();
  });
});
