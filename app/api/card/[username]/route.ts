import { getCardData } from "@/lib/cache";
import { cardCacheControl } from "@/lib/cache-control";
import { GithubError } from "@/lib/github";
import { isValidUsername, normalizeUsername } from "@/lib/username";

function fail(
  status: number,
  code: string,
  message: string,
  username: string,
): Response {
  return Response.json(
    { error: { code, message, details: { username } } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ username: string }> },
): Promise<Response> {
  const { username: raw } = await ctx.params;

  if (!isValidUsername(normalizeUsername(raw))) {
    return fail(400, "invalid_username", "Not a valid GitHub username.", raw);
  }

  try {
    const data = await getCardData(raw);
    return Response.json(
      { data },
      {
        headers: {
          "Cache-Control": cardCacheControl(data.fetchedAt, new Date()),
        },
      },
    );
  } catch (err) {
    if (err instanceof GithubError) {
      if (err.kind === "not_found") {
        return fail(404, "user_not_found", "GitHub user not found.", raw);
      }
      console.warn(`card route github ${err.kind}: ${err.message}`);
      return fail(
        502,
        "github_unavailable",
        "GitHub is unavailable right now. Try again later.",
        raw,
      );
    }
    console.error("card route failed", err);
    return fail(500, "internal_error", "Something went wrong.", raw);
  }
}
