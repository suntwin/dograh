import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import SuperadminPage from "./page";

const mocks = vi.hoisted(() => ({
    getAccessToken: vi.fn(),
    impersonate: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
    useAuth: () => ({ user: { id: "admin" }, getAccessToken: mocks.getAccessToken }),
}));

vi.mock("@/client/sdk.gen", () => ({
    impersonateApiV1SuperuserImpersonatePost: mocks.impersonate,
}));

describe("superadmin deployment selection", () => {
    let tab: { opener: unknown; location: { href: string }; close: ReturnType<typeof vi.fn> };

    beforeEach(() => {
        vi.clearAllMocks();
        vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://app.dograh.com");
        mocks.getAccessToken.mockResolvedValue("admin-access-token");
        mocks.impersonate.mockResolvedValue({ data: { refresh_token: "user-refresh-token" } });
        tab = { opener: window, location: { href: "" }, close: vi.fn() };
        vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
        Element.prototype.scrollIntoView = vi.fn();
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllEnvs();
    });

    it.each(["https://app.dograh.com", "https://staging.dograh.com", ""])(
        "preserves the default destination with NEXT_PUBLIC_APP_URL=%s",
        async (appUrl) => {
            vi.stubEnv("NEXT_PUBLIC_APP_URL", appUrl);
            render(<SuperadminPage />);
            fireEvent.change(screen.getByLabelText("Provider User ID"), { target: { value: "provider-user" } });
            fireEvent.click(screen.getByRole("button", { name: "Impersonate by Provider ID" }));

            await waitFor(() => expect(tab.location.href).not.toBe(""));
            expect(new URL(tab.location.href).origin).toBe(appUrl || window.location.origin);
        },
    );
});
