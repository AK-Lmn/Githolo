"use client";

import { Menu } from "@base-ui/react/menu";
import { ArrowUpRight, ChevronDown, Download } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { SHARE_TRIGGER_CLASS } from "@/components/share-trigger";
import type { RarityLabels } from "@/lib/rarity";
import {
  cardImagePath,
  linkedinShareUrl,
  shareText,
  xShareUrl,
} from "@/lib/share";

type Status = "idle" | "copied" | "failed";

const RESET_MS = 2000;

const LABEL: Record<Status, string> = {
  idle: "Share",
  copied: "Link copied",
  failed: "Copy failed",
};

const ANNOUNCEMENT: Record<Status, string> = {
  idle: "",
  copied: "Link copied to the clipboard",
  failed: "Could not copy the link",
};

const ITEM =
  "flex h-8 cursor-default items-center justify-between gap-6 rounded-md px-2.5 text-sm outline-none select-none data-[highlighted]:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_8%)] [&_svg]:size-3.5 [&_svg]:text-muted-foreground";

const noSubscribe = () => () => {};

function useNativeShare() {
  return useSyncExternalStore(
    noSubscribe,
    () => typeof navigator.share === "function",
    () => false,
  );
}

// Empty on the server; the menu's links only render on the client anyway.
function useOrigin() {
  return useSyncExternalStore(
    noSubscribe,
    () => window.location.origin,
    () => "",
  );
}

// Loaded on demand by ShareMenu, so Base UI's menu code stays out of the
// card page's first load. defaultOpen opens it for the click that loaded it.
export default function ShareMenuPopup({
  login,
  labels,
  defaultOpen = false,
}: {
  login: string;
  labels?: RarityLabels;
  defaultOpen?: boolean;
}) {
  const [status, setStatus] = useState<Status>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const nativeShare = useNativeShare();
  const origin = useOrigin();
  const url = origin ? new URL(`/${login}`, origin).toString() : `/${login}`;

  useEffect(() => () => clearTimeout(timer.current), []);

  function show(next: Status) {
    clearTimeout(timer.current);
    setStatus(next);
    timer.current = setTimeout(() => setStatus("idle"), RESET_MS);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      show("copied");
    } catch {
      show("failed");
    }
  }

  async function shareNatively() {
    const text = shareText(login, labels);
    try {
      await navigator.share({ title: text, text, url });
    } catch {
      // Dismissing the sheet rejects too; there is nothing to report.
    }
  }

  return (
    <>
      <Menu.Root defaultOpen={defaultOpen}>
        <Menu.Trigger className={SHARE_TRIGGER_CLASS}>
          {LABEL[status]}
          <ChevronDown aria-hidden="true" className="opacity-70" />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner sideOffset={8} align="start" className="z-50">
            <Menu.Popup className="min-w-52 origin-[var(--transform-origin)] outline-none rounded-panel border bg-popover p-1 text-popover-foreground shadow-[0_8px_24px_rgba(0,0,0,0.45)] transition-[opacity,scale] duration-150 ease-out data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0 motion-reduce:transition-none">
              {nativeShare && (
                <Menu.Item className={ITEM} onClick={shareNatively}>
                  Share via…
                </Menu.Item>
              )}
              <Menu.Item className={ITEM} onClick={copy}>
                Copy link
              </Menu.Item>
              <Menu.Separator className="mx-1 my-1 h-px bg-border" />
              <Menu.LinkItem
                className={ITEM}
                href={xShareUrl(url, login, labels)}
                target="_blank"
                rel="noopener noreferrer"
                closeOnClick
              >
                Post on X
                <ArrowUpRight aria-hidden="true" />
              </Menu.LinkItem>
              <Menu.LinkItem
                className={ITEM}
                href={linkedinShareUrl(url)}
                target="_blank"
                rel="noopener noreferrer"
                closeOnClick
              >
                Post on LinkedIn
                <ArrowUpRight aria-hidden="true" />
              </Menu.LinkItem>
              <Menu.Separator className="mx-1 my-1 h-px bg-border" />
              <Menu.LinkItem
                className={ITEM}
                href={cardImagePath(login, { download: true })}
                download={`githolo-${login}.png`}
                closeOnClick
              >
                Download image
                <Download aria-hidden="true" />
              </Menu.LinkItem>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      <span role="status" aria-live="polite" className="sr-only">
        {ANNOUNCEMENT[status]}
      </span>
    </>
  );
}
