import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HireExpertModal } from "./HireExpertModal";

const openEnquiryDraft = vi.hoisted(() => vi.fn());

vi.mock("./enquiryMailto", async () => {
  const actual = await vi.importActual<typeof import("./enquiryMailto")>("./enquiryMailto");
  return { ...actual, openEnquiryDraft };
});

vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ user: null }),
}));

vi.mock("./PhoneField", () => ({
  PhoneField: ({
    id,
    value,
    onChange,
  }: {
    id?: string;
    value: string;
    onChange: (value: string) => void;
  }) => (
    <input id={id} value={value} onChange={(event) => onChange(event.target.value)} />
  ),
}));

vi.mock("@/components/ui/select", () => ({
  Select: ({
    value,
    onValueChange,
    children,
  }: {
    value?: string;
    onValueChange?: (value: string) => void;
    children: ReactNode;
  }) => (
    <select aria-label="choice" value={value ?? ""} onChange={(event) => onValueChange?.(event.target.value)}>
      <option value="">Select</option>
      {children}
    </select>
  ),
  SelectTrigger: ({ children }: { children: ReactNode }) => <>{children}</>,
  SelectValue: () => null,
  SelectContent: ({ children }: { children: ReactNode }) => <>{children}</>,
  SelectItem: ({ value, children }: { value: string; children: ReactNode }) => (
    <option value={value}>{children}</option>
  ),
}));

describe("HireExpertModal", () => {
  beforeEach(() => {
    openEnquiryDraft.mockClear();
  });

  it("opens a mailto draft to hello@ringya.ai", () => {
    render(<HireExpertModal open onOpenChange={vi.fn()} source="sidebar" onOpenEnterprise={vi.fn()} />);

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Grace Hopper" } });
    fireEvent.change(screen.getByLabelText("Company name"), { target: { value: "Compilers Inc" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "grace@compilers.example" } });
    fireEvent.change(screen.getByLabelText("Job title"), { target: { value: "Admiral" } });
    fireEvent.change(screen.getByLabelText("What do you want the voice agent to do?"), {
      target: { value: "Book appointments" },
    });
    fireEvent.change(screen.getByLabelText("Phone"), { target: { value: "+14155550199" } });
    fireEvent.change(screen.getByLabelText("choice"), { target: { value: "0-5k" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    expect(openEnquiryDraft).toHaveBeenCalledTimes(1);
    const mailto = openEnquiryDraft.mock.calls[0][0] as string;
    const parsed = new URL(mailto);
    expect(parsed.pathname).toBe("hello@ringya.ai");
    expect(parsed.searchParams.get("subject")).toBe("Hire an Expert");
    expect(parsed.searchParams.get("body")).toContain("Name: Grace Hopper");
    expect(parsed.searchParams.get("body")).toContain("Company: Compilers Inc");
    expect(parsed.searchParams.get("body")).toContain("Job Title: Admiral");
    expect(parsed.searchParams.get("body")).toContain("Email: grace@compilers.example");
    expect(parsed.searchParams.get("body")).toContain("Phone: +14155550199");
    expect(parsed.searchParams.get("body")).toContain("Monthly Call Volume: 0–5k");
    expect(parsed.searchParams.get("body")).toContain("Agent Goal: Book appointments");
    expect(mailto).not.toMatch(/dograh/i);
    expect(screen.getByRole("link", { name: "hello@ringya.ai" }).getAttribute("href")).toBe(
      "mailto:hello@ringya.ai",
    );
  });
});
