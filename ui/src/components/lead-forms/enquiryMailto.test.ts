import { afterEach, describe, expect, it, vi } from "vitest";

import { buildEnquiryMailto, openEnquiryDraft, RINGYA_ENQUIRY_EMAIL } from "./enquiryMailto";

describe("buildEnquiryMailto", () => {
  it("addresses hello@ringya.ai and lists every filled field", () => {
    const mailto = buildEnquiryMailto("Enterprise Enquiry", [
      { label: "Name", value: "Ada Lovelace" },
      { label: "Company", value: "Analytical Engines" },
      { label: "Job Title", value: "Engineer" },
      { label: "Work Email", value: "ada@analytical.example" },
      { label: "Phone", value: "+1 415 555 0100" },
      { label: "Monthly Call Volume", value: "5k–100k" },
      { label: "Enterprise Deployment", value: "Yes" },
      { label: "Agent Goal", value: "Qualify inbound calls" },
    ]);

    const parsed = new URL(mailto);
    expect(parsed.protocol).toBe("mailto:");
    expect(parsed.pathname).toBe(RINGYA_ENQUIRY_EMAIL);
    expect(parsed.searchParams.get("subject")).toBe("Enterprise Enquiry");
    expect(parsed.searchParams.get("body")).toBe(
      [
        "Name: Ada Lovelace",
        "Company: Analytical Engines",
        "Job Title: Engineer",
        "Work Email: ada@analytical.example",
        "Phone: +1 415 555 0100",
        "Monthly Call Volume: 5k–100k",
        "Enterprise Deployment: Yes",
        "Agent Goal: Qualify inbound calls",
      ].join("\r\n"),
    );
    expect(mailto).toContain("subject=Enterprise%20Enquiry");
    expect(mailto).not.toMatch(/dograh/i);
  });

  it("drops blank fields and flattens line breaks inside a value", () => {
    const mailto = buildEnquiryMailto("Hire an Expert", [
      { label: "Name", value: "  Grace\nHopper " },
      { label: "Agent Goal", value: "" },
      { label: "Phone", value: " \n " },
    ]);
    const body = new URL(mailto).searchParams.get("body");
    expect(body).toBe("Name: Grace Hopper");
  });
});

describe("openEnquiryDraft", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("opens the draft with window.location.href", () => {
    const assigned: string[] = [];
    const location = {} as Location;
    Object.defineProperty(location, "href", {
      configurable: true,
      get: () => assigned.at(-1) ?? "",
      set: (value: string) => {
        assigned.push(value);
      },
    });
    vi.stubGlobal("location", location);

    openEnquiryDraft("mailto:hello@ringya.ai?subject=Enterprise%20Enquiry");

    expect(assigned).toEqual(["mailto:hello@ringya.ai?subject=Enterprise%20Enquiry"]);
  });
});
