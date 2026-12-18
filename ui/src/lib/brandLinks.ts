/** True when following the URL would send a person to Dograh's site or repos. */
export function isBlockedBrandLink(url: string | null | undefined): boolean {
    if (!url) return false;
    try {
        const parsed = new URL(url, "https://voice.ringya.ai");
        const host = parsed.hostname.toLowerCase();
        if (host === "dograh.com" || host.endsWith(".dograh.com")) return true;
        if (host === "github.com" && parsed.pathname.toLowerCase().includes("/dograh-hq")) return true;
        if (host === "join.slack.com" && parsed.pathname.toLowerCase().includes("dograh")) return true;
    } catch {
        return /dograh\.com|github\.com\/dograh-hq/i.test(url);
    }
    return false;
}

/** Drops links that would leave Ringya Voice for Dograh. Other URLs pass through. */
export function visibleHref(url: string | null | undefined): string | undefined {
    if (!url || isBlockedBrandLink(url)) return undefined;
    return url;
}
