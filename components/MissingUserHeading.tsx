"use client";

import { usePathname } from "next/navigation";

// not-found.tsx does not receive params, so read the name from the URL.
export function MissingUserHeading() {
  const pathname = usePathname() ?? "";
  let name = pathname.split("/").filter(Boolean)[0] ?? "";
  try {
    name = decodeURIComponent(name);
  } catch {
    // Keep the raw segment if it is not valid percent-encoding.
  }

  return (
    <h1 className="text-title font-semibold break-words">
      {name ? `No GitHub user named @${name}` : "No GitHub user with that name"}
    </h1>
  );
}
