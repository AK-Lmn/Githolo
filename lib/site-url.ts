type Env = Record<string, string | undefined>;

// Absolute base for link-preview URLs. Vercel sets the production domain
// (without a scheme) at build and run time; locally the app is on localhost.
export function siteUrl(env: Env = process.env): URL {
  const host = env.VERCEL_PROJECT_PRODUCTION_URL;
  if (host) return new URL(`https://${host}`);
  return new URL(`http://localhost:${env.PORT ?? "3000"}`);
}
