import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EnterpriseModal } from "./EnterpriseModal";

const openEnquiryDraft = vi.hoisted(() => vi.fn());

vi.mock("./enquiryMailto", async () => {
  const actual = await vi.importActual<typeof import("./enquiryMailto")>("./enquiryMailto");
  return { ...actual, openEnquiryDraft };
});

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

function fillEnterpriseForm() {
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Ada Lovelace" } });
  fireEvent.change(screen.getByLabelText("Company name"), { target: { value: "Analytical Engines" } });
  fireEvent.change(screen.getByLabelText("Job title"), { target: { value: "Engineer" } });
  fireEvent.change(screen.getByLabelText("Work email"), { target: { value: "ada@analytical.example" } });
  fireEvent.change(screen.getByLabelText("Phone"), { target: { value: "+14155550100" } });
  const [volume, deployment] = screen.getAllByLabelText("choice");
  fireEvent.change(volume, { target: { value: "5k-100k" } });
  fireEvent.change(deployment, { target: { value: "yes" } });
  fireEvent.change(screen.getByLabelText(/What do you want the voice agent to do/), {
    target: { value: "Qualify inbound calls" },
  });
}

describe("EnterpriseModal", () => {
  beforeEach(() => {
    openEnquiryDraft.mockClear();
    vi.spyOn(globalThis, "fetch");
  });

  it("opens a mailto draft and confirms inside the modal", () => {
    render(<EnterpriseModal open onOpenChange={vi.fn()} source="auth_page" />);
    fillEnterpriseForm();
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    expect(openEnquiryDraft).toHaveBeenCalledTimes(1);
    const mailto = openEnquiryDraft.mock.calls[0][0] as string;
    const parsed = new URL(mailto);
    expect(parsed.protocol).toBe("mailto:");
    expect(parsed.pathname).toBe("hello@ringya.ai");
    expect(parsed.searchParams.get("subject")).toBe("Enterprise Enquiry");
    expect(parsed.searchParams.get("body")).toContain("Name: Ada Lovelace");
    expect(parsed.searchParams.get("body")).toContain("Company: Analytical Engines");
    expect(parsed.searchParams.get("body")).toContain("Job Title: Engineer");
    expect(parsed.searchParams.get("body")).toContain("Work Email: ada@analytical.example");
    expect(parsed.searchParams.get("body")).toContain("Phone: +14155550100");
    expect(parsed.searchParams.get("body")).toContain("Monthly Call Volume: 5k–100k");
    expect(parsed.searchParams.get("body")).toContain("Enterprise Deployment: Yes");
    expect(parsed.searchParams.get("body")).toContain("Agent Goal: Qualify inbound calls");
    expect(mailto).not.toMatch(/dograh/i);
    expect(fetch).not.toHaveBeenCalled();

    expect(screen.getByRole("heading", { name: "Enquiry ready" }).textContent).toBe("Enquiry ready");
    expect(screen.getByRole("link", { name: "hello@ringya.ai" }).getAttribute("href")).toBe(
      "mailto:hello@ringya.ai",
    );
    expect(screen.getByRole("button", { name: "Copy" }).textContent).toContain("Copy");

    fireEvent.click(screen.getByRole("button", { name: "Open the prepared draft again" }));
    expect(openEnquiryDraft).toHaveBeenCalledTimes(2);
    expect(openEnquiryDraft.mock.calls[1][0]).toBe(mailto);
  });

  it("does not open a draft for a personal email", () => {
    render(<EnterpriseModal open onOpenChange={vi.fn()} source="auth_page" />);
    fillEnterpriseForm();
    fireEvent.change(screen.getByLabelText("Work email"), { target: { value: "ada@gmail.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    expect(openEnquiryDraft).not.toHaveBeenCalled();
    expect(screen.getByText("Please use your work email").textContent).toBe("Please use your work email");
  });
});
