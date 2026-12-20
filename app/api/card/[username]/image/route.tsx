import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { toSegments } from "@/components/LanguageBar";
import { getCardData } from "@/lib/cache";
import { cardCacheControl } from "@/lib/cache-control";
import { compactCount, nameFontSize } from "@/lib/card-image-layout";
import { GithubError } from "@/lib/github";
import type { CardData } from "@/lib/types";
import { siteUrl } from "@/lib/site-url";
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

// The card's foil as linear gradients: the image renderer has no conic
// gradients or blur. The rainbow lives in the frame and avatar ring: a full-card
// colour wash made the PNG over 300 KB, too heavy for WhatsApp and Bluesky.
const RAINBOW =
  "linear-gradient(120deg, #ff6ec7, #ffd36e 28%, #6effa8 52%, #6ec8ff 76%, #b06eff)";
const FOIL =
  "linear-gradient(115deg, transparent 24%, rgba(255,255,255,0.09) 42%, transparent 60%)";
const GLOW =
  "radial-gradient(circle at 15% 10%, rgba(176,110,255,0.22), transparent 45%), radial-gradient(circle at 88% 92%, rgba(110,200,255,0.18), transparent 45%)";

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

function Stat({
  label,
  value,
  first,
}: {
  label: string;
  value: string;
  first: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        flex: 1,
        minWidth: 0,
        padding: "0 12px",
        borderLeft: first ? "none" : `1px solid ${C.border}`,
      }}
    >
      <div style={{ fontFamily: "Geist Mono", fontSize: 60, lineHeight: 1.2 }}>
        {value}
      </div>
      <div style={{ fontSize: 24, color: C.muted, marginTop: 2 }}>{label}</div>
    </div>
  );
}

function CardImage({
  data,
  avatar,
  host,
}: {
  data: CardData;
  avatar: string | null;
  host: string;
}) {
  const displayName = data.name ?? data.login;
  const segments =
    data.topLanguages.length > 0 ? toSegments(data.topLanguages) : [];
  const stats: [string, string][] = [
    ["Public repos", compactCount(data.publicRepos)],
  ];
  if (data.mergedPrs !== null) {
    stats.push(["Merged PRs", compactCount(data.mergedPrs)]);
  }
  stats.push(["Followers", compactCount(data.followers)]);
  if (data.contributionStreak !== null) {
    stats.push(["Streak", `${compactCount(data.contributionStreak)}d`]);
  }

  // Everything is centred, so a square crop (some chat apps) keeps the
  // identity. Key content sits well inside the 1200x630 edges.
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
          width: 1152,
          height: 582,
          display: "flex",
          padding: 7,
          borderRadius: 40,
          backgroundImage: RAINBOW,
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "0 56px",
            borderRadius: 33,
            backgroundColor: C.card,
            backgroundImage: FOIL,
          }}
        >
          <div
            style={{
              display: "flex",
              padding: 5,
              borderRadius: 999,
              backgroundImage: RAINBOW,
            }}
          >
            {avatar ? (
              // eslint-disable-next-line @next/next/no-img-element -- rendered by next/og, not the browser
              <img
                src={avatar}
                alt=""
                width={104}
                height={104}
                style={{ borderRadius: 999, backgroundColor: C.secondary }}
              />
            ) : (
              <div
                style={{
                  width: 104,
                  height: 104,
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
          </div>

          <div
            style={{
              display: "flex",
              maxWidth: 1040,
              marginTop: 10,
              fontSize: nameFontSize(displayName),
              fontWeight: 600,
              letterSpacing: "-0.03em",
              lineHeight: 1.1,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {displayName}
          </div>
          <div style={{ fontSize: 30, color: C.muted, marginTop: 2 }}>
            {`@${data.login}${data.isOrg ? " · Organization" : ""}`}
          </div>

          <div style={{ display: "flex", width: "100%", marginTop: 22 }}>
            {stats.map(([label, value], i) => (
              <Stat key={label} label={label} value={value} first={i === 0} />
            ))}
          </div>

          {segments.length === 0 ? (
            <div style={{ fontSize: 26, color: C.muted, marginTop: 22 }}>
              No public languages yet
            </div>
          ) : (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                width: "100%",
                marginTop: 22,
              }}
            >
              <div
                style={{
                  display: "flex",
                  width: "100%",
                  height: 20,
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
                  justifyContent: "center",
                  columnGap: 28,
                  marginTop: 12,
                }}
              >
                {segments.slice(0, 4).map((segment) => (
                  <div
                    key={segment.name}
                    style={{ display: "flex", alignItems: "center", gap: 10 }}
                  >
                    <div
                      style={{
                        width: 16,
                        height: 16,
                        borderRadius: 999,
                        backgroundColor: segment.color,
                      }}
                    />
                    <div style={{ fontSize: 26 }}>{segment.name}</div>
                    <div
                      style={{
                        fontFamily: "Geist Mono",
                        fontSize: 26,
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

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              marginTop: 22,
              fontSize: 28,
            }}
          >
            <div style={{ fontWeight: 600 }}>githolo</div>
            <div style={{ color: C.muted }}>{host}</div>
          </div>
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

  return new ImageResponse(
    <CardImage data={data} avatar={avatar} host={new URL(siteUrl()).host} />,
    {
      width: WIDTH,
      height: HEIGHT,
      headers,
      fonts: [
        { name: "Geist", data: font.regular, weight: 400, style: "normal" },
        { name: "Geist", data: font.semibold, weight: 600, style: "normal" },
        { name: "Geist Mono", data: font.mono, weight: 500, style: "normal" },
      ],
    },
  );
}
