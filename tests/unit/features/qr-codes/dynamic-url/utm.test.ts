import { describe, expect, it } from "vitest";

import { buildDestinationUrl, utmParamsSchema } from "@/features/qr-codes/dynamic-url/lib/utm";

describe("buildDestinationUrl", () => {
  it("returns the base URL byte-for-byte when nothing is configured", () => {
    const base = "https://pelda.hu/akcio?a=b%20c&x=1#szekcio";
    expect(buildDestinationUrl(base, null)).toBe(base);
    expect(buildDestinationUrl(base, { utm_source: "", utm_medium: "  ", utm_term: null })).toBe(
      base,
    );
  });

  it("appends configured parameters to a URL without a query", () => {
    expect(
      buildDestinationUrl("https://pelda.hu/akcio", {
        utm_source: "qr",
        utm_medium: "print",
        utm_campaign: "Tavaszi akció",
        utm_content: "flyer",
      }),
    ).toBe(
      "https://pelda.hu/akcio?utm_source=qr&utm_medium=print&utm_campaign=Tavaszi%20akci%C3%B3&utm_content=flyer",
    );
  });

  it("keeps unrelated parameters (with their encoding) and the fragment", () => {
    expect(
      buildDestinationUrl("https://pelda.hu/p?ref=a+b&q=%C3%A1rv%C3%ADz#top", {
        utm_content: "storefront-budapest",
      }),
    ).toBe("https://pelda.hu/p?ref=a+b&q=%C3%A1rv%C3%ADz&utm_content=storefront-budapest#top");
  });

  it("replaces an existing key that is configured, including duplicates", () => {
    expect(
      buildDestinationUrl("https://pelda.hu/?utm_source=fb&x=1&utm_source=ig", {
        utm_source: "qr",
      }),
    ).toBe("https://pelda.hu/?x=1&utm_source=qr");
  });

  it("leaves existing UTM parameters intact for blank fields", () => {
    expect(
      buildDestinationUrl("https://pelda.hu/?utm_medium=email&utm_campaign=old", {
        utm_campaign: "new",
        utm_medium: "",
      }),
    ).toBe("https://pelda.hu/?utm_medium=email&utm_campaign=new");
  });

  it("matches encoded keys when replacing", () => {
    expect(buildDestinationUrl("https://pelda.hu/?utm%5Fterm=x", { utm_term: "y" })).toBe(
      "https://pelda.hu/?utm_term=y",
    );
  });
});

describe("utmParamsSchema", () => {
  it("trims values and turns blanks into null", () => {
    expect(utmParamsSchema.parse({ utm_source: "  qr ", utm_medium: "" })).toEqual({
      utm_source: "qr",
      utm_medium: null,
    });
  });

  it("rejects control characters and overly long values", () => {
    expect(utmParamsSchema.safeParse({ utm_source: "a\nb" }).success).toBe(false);
    expect(utmParamsSchema.safeParse({ utm_source: "x".repeat(201) }).success).toBe(false);
  });
});
