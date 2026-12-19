import { notFound } from "next/navigation";
import { assertUserExists } from "@/lib/cache";
import { GithubError } from "@/lib/github";
import { requestGithub } from "@/lib/request-github";
import { decodeSegment } from "@/lib/username";

type Props = {
  children: React.ReactNode;
  params: Promise<{ username: string }>;
};

// This layout sits outside loading.tsx's Suspense boundary, so it runs
// before any HTML is sent. Calling notFound() here gives a real 404 status;
// from the page it would come after the skeleton had already sent a 200.
export default async function CardLayout({ children, params }: Props) {
  const username = decodeSegment((await params).username);
  try {
    await assertUserExists(username, { github: requestGithub });
  } catch (err) {
    if (err instanceof GithubError && err.kind === "not_found") notFound();
    throw err;
  }
  return children;
}
