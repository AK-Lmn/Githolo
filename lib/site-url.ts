type Env = Record<string, string | undefined>;

// An explicit address: "https://githolo.example" or a bare "githolo.example".
// Only the origin is kept. A value that does not parse is ignored, so a typo
// in the variable cannot take every page down.
function fromSiteUrl(raw: string | undefined): URL | null {
  const value = raw?.trim();
  if (!value) return null;
  const withScheme = /^[a-z][a-z\d+.-]*:\/\//i.test(value)
    ? value
    : `https://${value}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return new URL(url.origin);
  } catch {
    return null;
  }
}

// Absolute base for link-preview, canonical and sitemap URLs. SITE_URL wins,
// so a copy on any host (Flisk, Docker, a custom domain) can name itself.
// Vercel sets the production domain (without a scheme) at build and run time;
// locally the app is on localhost.
export function siteUrl(env: Env = process.env): URL {
  const explicit = fromSiteUrl(env.SITE_URL);
  if (explicit) return explicit;
  const host = env.VERCEL_PROJECT_PRODUCTION_URL;
  if (host) return new URL(`https://${host}`);
  return new URL(`http://localhost:${env.PORT ?? "3000"}`);
}
