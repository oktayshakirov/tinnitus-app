const SITE_HOSTS = ["tinnitushelp.me", "www.tinnitushelp.me"];

/** Exact match, so `tinnitushelp.me.example.com` is not taken for our site. */
function isSiteUrl(url: URL): boolean {
  return SITE_HOSTS.includes(url.hostname);
}

export function extractSlugFromUrl(url: string): string | null {
  try {
    if (!url?.trim()) return null;
    const urlObj = new URL(url);
    if (!isSiteUrl(urlObj)) return null;
    const path = urlObj.pathname.replace(/\/$/, "");
    const prefix = "/blog/";
    if (!path.startsWith(prefix) || path === "/blog") return null;
    const rest = path.slice(prefix.length);
    return rest || null;
  } catch {
    return null;
  }
}

export function getContentTypeFromUrl(url: string): "posts" | null {
  return isBlogPostDetailUrl(url) ? "posts" : null;
}

/** Single blog article: /blog/{slug} (not the blog index). */
export function isBlogPostDetailUrl(url: string): boolean {
  try {
    if (!url?.trim()) return false;
    const urlObj = new URL(url);
    if (!isSiteUrl(urlObj)) return false;
    const path = urlObj.pathname.replace(/\/$/, "") || "/";
    const parts = path.split("/").filter(Boolean);
    if (parts[0] !== "blog") return false;
    return parts.length >= 2;
  } catch {
    return false;
  }
}
