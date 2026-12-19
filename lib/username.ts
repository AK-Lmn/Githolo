// GitHub login: 1-39 chars, alphanumeric or single hyphens, no leading/trailing hyphen.
const USERNAME_RE = /^(?=.{1,39}$)[a-z\d]+(?:-[a-z\d]+)*$/i;

export function isValidUsername(input: string): boolean {
  return USERNAME_RE.test(input);
}

export function normalizeUsername(input: string): string {
  return input.trim().toLowerCase();
}

// Next.js passes the route segment still percent-encoded.
export function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}
