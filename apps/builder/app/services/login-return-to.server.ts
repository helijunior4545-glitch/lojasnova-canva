// Login redirects stay on the dashboard origin. Project-domain OAuth redirects
// are validated separately by oauth.ws.authorize, never by this helper.
export const safeLoginReturnTo = (
  value: unknown,
  origin: string
): string | null => {
  if (typeof value !== "string" || value.length === 0 || value.length > 8192) {
    return null;
  }
  if (value.trim() !== value || /[\\\u0000-\u001f\u007f]/.test(value) || value.startsWith("//")) {
    return null;
  }
  if (!value.startsWith("/") && !/^https?:\/\//i.test(value)) {
    return null;
  }
  try {
    const base = new URL(origin);
    const url = new URL(value, base.origin);
    if (
      !["http:", "https:"].includes(base.protocol) ||
      url.origin !== base.origin || url.username || url.password
    ) {
      return null;
    }
    // Absolute canonical URL avoids interpreting a path beginning with // as a host.
    return url.href;
  } catch {
    return null;
  }
};
