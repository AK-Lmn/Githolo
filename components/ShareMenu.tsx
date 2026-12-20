"use client";

import { ChevronDown } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { SHARE_TRIGGER_CLASS } from "@/components/share-trigger";
import type { RarityLabels } from "@/lib/rarity";

const loadPopup = () => import("@/components/ShareMenuPopup");
const ShareMenuPopup = lazy(loadPopup);

// A plain button stands in for the menu until someone reaches for it. Hover
// or focus starts the download; a click also opens the menu once it loads.
export function ShareMenu({
  login,
  labels,
}: {
  login: string;
  labels?: RarityLabels;
}) {
  const [requested, setRequested] = useState(false);

  const placeholder = (busy: boolean) => (
    <button
      type="button"
      aria-haspopup="menu"
      aria-expanded="false"
      aria-busy={busy || undefined}
      className={SHARE_TRIGGER_CLASS}
      onPointerEnter={loadPopup}
      onFocus={loadPopup}
      onClick={() => setRequested(true)}
    >
      Share
      <ChevronDown aria-hidden="true" className="opacity-70" />
    </button>
  );

  if (!requested) return placeholder(false);

  return (
    <Suspense fallback={placeholder(true)}>
      <ShareMenuPopup login={login} labels={labels} defaultOpen />
    </Suspense>
  );
}
