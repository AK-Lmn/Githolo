import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { toSegments } from "@/components/LanguageBar";
import { getCardData } from "@/lib/cache";
import { cardCacheControl } from "@/lib/cache-control";
import { GithubError } from "@/lib/github";
import type { CardData } from "@/lib/types";
import { isValidUsername, normalizeUsername } from "@/lib/username";

export const runtime = "nodejs";

const WIDTH = 1200;
const HEIGHT = 630;
const AVATAR_HOST = "avatars.githubusercontent.com";
const AVATAR_TIMEOUT_MS = 3000;

// Dark theme tokens from app/globals.css.
const C = {
  background: "#0a0a0a",
  card: "#141414",
  secondary: "#1c1c1c",
  border: "#262626",
  foreground: "#fafafa",
  muted: "#a1a1a1",
};

// The card's foil and sheen, as linear gradients: the image renderer has no
// conic gradients or blur.
const FOIL =
  "linear-gradient(120deg, rgba(255,110,199,0.10), rgba(255,211,110,0.06) 30%, rgba(110,255,168,0.06) 55%, rgba(110,200,255,0.08) 75%, rgba(176,110,255,0.10))";
const GLOW =
  "radial-gradient(circle at 18% 12%, rgba(176,110,255,0.16), transparent 45%), radial-gradient(circle at 85% 90%, rgba(110,200,255,0.12), transparent 45%)";

function fail(status: number, code: string, message: string): Response {
  return Response.json(
    { error: { code, message } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

let fonts: Promise<{ regular: Buffer; semibold: Buffer; mono: Buffer }>;

function loadFonts() {
  const dir = join(process.cwd(), "assets", "fonts");
  fonts ??= Promise.all([
    readFile(join(dir, "Geist-Regular.ttf")),
    readFile(join(dir, "Geist-SemiBold.ttf")),
    readFile(join(dir, "GeistMono-Medium.ttf")),
  ]).then(([regular, semibold, mono]) => ({ regular, semibold, mono }));
  return fonts;
}

// GitHub's avatar CDN only, so card data cannot point the server at any other
// address. A slow or failed avatar falls back to an initial.
async function loadAvatar(avatarUrl: string): Promise<string | null> {
  let url: URL;
  try {
    url = new URL(avatarUrl);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.hostname !== AVATAR_HOST) return null;

  try {
    const res = await fetch(url.toString(), {
      signal: AbortSignal.timeout(AVATAR_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const type = res.headers.get("Content-Type") ?? "image/png";
    if (!type.startsWith("image/")) return null;
    const body = Buffer.from(await res.arrayBuffer());
    return `data:${type};base64,${body.toString("base64")}`;
  } catch {
    return null;
  }
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        flex: 1,
        minWidth: 0,
        padding: "18px 24px",
        borderLeft: `1px solid ${C.border}`,
        marginLeft: -1,
      }}
    >
      <div style={{ fontFamily: "Geist Mono", fontSize: 34, lineHeight: 1.25 }}>
        {value}
      </div>
      <div style={{ fontSize: 22, color: C.muted, marginTop: 4 }}>{label}</div>
    </div>
  );
}

function CardImage({
  data,
  avatar,
}: {
  data: CardData;
  avatar: string | null;
}) {
  const displayName = data.name ?? data.login;
  const segments =
    data.topLanguages.length > 0 ? toSegments(data.topLanguages) : [];
  const stats: [string, string][] = [
    ["Public repos", data.publicRepos.toLocaleString("en-US")],
  ];
  if (data.mergedPrs !== null) {
    stats.push(["Merged PRs", data.mergedPrs.toLocaleString("en-US")]);
  }
  stats.push(["Followers", data.followers.toLocaleString("en-US")]);
  if (data.contributionStreak !== null) {
    stats.push([
      "Streak",
      `${data.contributionStreak.toLocaleString("en-US")}d`,
    ]);
  }

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: C.background,
        backgroundImage: GLOW,
        fontFamily: "Geist",
        color: C.foreground,
      }}
    >
      <div
        style={{
          width: 1056,
          display: "flex",
          flexDirection: "column",
          gap: 36,
          padding: 52,
          borderRadius: 40,
          border: `1px solid ${C.border}`,
          backgroundColor: C.card,
          backgroundImage: FOIL,
          boxShadow: "0 24px 64px rgba(0,0,0,0.55)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          {avatar ? (
            // eslint-disable-next-line @next/next/no-img-element -- rendered by next/og, not the browser
            <img
              src={avatar}
              alt=""
              width={112}
              height={112}
              style={{ borderRadius: 999, backgroundColor: C.secondary }}
            />
          ) : (
            <div
              style={{
                width: 112,
                height: 112,
                borderRadius: 999,
                backgroundColor: C.secondary,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 48,
                fontWeight: 600,
                color: C.muted,
              }}
            >
              {data.login.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              minWidth: 0,
            }}
          >
            <div
              style={{
                fontSize: 52,
                fontWeight: 600,
                letterSpacing: "-0.02em",
                lineHeight: 1.15,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {displayName}
            </div>
            <div style={{ fontSize: 28, color: C.muted, marginTop: 6 }}>
              {`@${data.login}${data.isOrg ? " · Organization" : ""}`}
            </div>
          </div>
          <div
            style={{
              alignSelf: "flex-start",
              fontSize: 26,
              fontWeight: 600,
              letterSpacing: "-0.02em",
              color: C.muted,
            }}
          >
            githolo
          </div>
        </div>

        <div
          style={{
            display: "flex",
            border: `1px solid ${C.border}`,
            borderRadius: 24,
            overflow: "hidden",
          }}
        >
          {stats.map(([label, value]) => (
            <Stat key={label} label={label} value={value} />
          ))}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {segments.length === 0 ? (
            <div style={{ fontSize: 24, color: C.muted }}>
              No public languages yet
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <div
                style={{
                  display: "flex",
                  width: "100%",
                  height: 12,
                  gap: 4,
                  borderRadius: 999,
                  overflow: "hidden",
                }}
              >
                {segments.map((segment) => (
                  <div
                    key={segment.name}
                    style={{
                      width: `${segment.percent}%`,
                      height: "100%",
                      backgroundColor: segment.color,
                    }}
                  />
                ))}
              </div>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  columnGap: 28,
                  rowGap: 10,
                }}
              >
                {segments.map((segment) => (
                  <div
                    key={segment.name}
                    style={{ display: "flex", alignItems: "center", gap: 10 }}
                  >
                    <div
                      style={{
                        width: 14,
                        height: 14,
                        borderRadius: 999,
                        backgroundColor: segment.color,
                      }}
                    />
                    <div style={{ fontSize: 24 }}>{segment.name}</div>
                    <div
                      style={{
                        fontFamily: "Geist Mono",
                        fontSize: 24,
                        color: C.muted,
                      }}
                    >
                      {`${segment.percent}%`}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export async function GET(
  req: Request,
  ctx: { params: Promise<{ username: string }> },
): Promise<Response> {
  const { username: raw } = await ctx.params;
  if (!isValidUsername(normalizeUsername(raw))) {
    return fail(400, "invalid_username", "Not a valid GitHub username.");
  }

  let data: CardData;
  try {
    data = await getCardData(raw);
  } catch (err) {
    if (err instanceof GithubError) {
      if (err.kind === "not_found") {
        return fail(404, "user_not_found", "GitHub user not found.");
      }
      console.warn(`card image github ${err.kind}: ${err.message}`);
      return fail(
        502,
        "github_unavailable",
        "GitHub is unavailable right now. Try again later.",
      );
    }
    console.error("card image failed", err);
    return fail(500, "internal_error", "Something went wrong.");
  }

  const [avatar, font] = await Promise.all([
    loadAvatar(data.avatarUrl),
    loadFonts(),
  ]);

  const headers: Record<string, string> = {
    "Cache-Control": cardCacheControl(data.fetchedAt, new Date()),
  };
  if (new URL(req.url).searchParams.get("download") === "1") {
    headers["Content-Disposition"] =
      `attachment; filename="githolo-${data.login}.png"`;
  }

  return new ImageResponse(<CardImage data={data} avatar={avatar} />, {
    width: WIDTH,
    height: HEIGHT,
    headers,
    fonts: [
      { name: "Geist", data: font.regular, weight: 400, style: "normal" },
      { name: "Geist", data: font.semibold, weight: 600, style: "normal" },
      { name: "Geist Mono", data: font.mono, weight: 500, style: "normal" },
    ],
  });
}
