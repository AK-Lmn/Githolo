"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

type Status = "idle" | "copied" | "failed";

const RESET_MS = 2000;

const LABEL: Record<Status, string> = {
  idle: "Copy link",
  copied: "Copied",
  failed: "Copy failed",
};

const ANNOUNCEMENT: Record<Status, string> = {
  idle: "",
  copied: "Link copied to the clipboard",
  failed: "Could not copy the link",
};

export function EmbedButton({ url }: { url: string }) {
  const [status, setStatus] = useState<Status>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimeout(timer.current);
    };
  }, []);

  async function copy() {
    let next: Status = "copied";
    try {
      const absolute = new URL(url, window.location.origin).toString();
      await navigator.clipboard.writeText(absolute);
    } catch {
      next = "failed";
    }
    if (!mounted.current) return;
    clearTimeout(timer.current);
    setStatus(next);
    timer.current = setTimeout(() => setStatus("idle"), RESET_MS);
  }

  return (
    <>
      <Button size="lg" className="px-4" onClick={copy}>
        {LABEL[status]}
      </Button>
      <span role="status" aria-live="polite" className="sr-only">
        {ANNOUNCEMENT[status]}
      </span>
    </>
  );
}
