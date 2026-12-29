/**
 * The address the visitor is using, e.g. https://nupalremedies.com (no slash at the end).
 * On our own server the app runs behind Nginx, where req.url says "localhost", so the forwarded address comes first.
 */
export function siteOrigin(req: Request) {
  const first = (name: string) => req.headers.get(name)?.split(",")[0].trim();
  const host = first("x-forwarded-host") || first("host");
  if (!host) return new URL(req.url).origin;
  const local = /^(localhost|127\.0\.0\.1)(:|$)/.test(host);
  return `${first("x-forwarded-proto") || (local ? "http" : "https")}://${host}`;
}
