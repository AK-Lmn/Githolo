"use client";

import { useRouter } from "next/navigation";
import { startTransition } from "react";
import { NewSearchLink } from "@/components/NewSearchLink";
import { Button } from "@/components/ui/button";

export default function CardError({ reset }: { reset: () => void }) {
  const router = useRouter();

  // The error came from the server render, so reset() alone would re-render
  // the same failed payload. Refresh fetches a new one.
  function retry() {
    startTransition(() => {
      router.refresh();
      reset();
    });
  }

  return (
    <div className="flex w-full max-w-[480px] flex-col items-center gap-4 text-center">
      <h1 className="text-title font-semibold">Could not load this card</h1>
      <p className="text-sm text-muted-foreground">
        GitHub or the cache did not answer. Try again in a minute.
      </p>
      <div className="mt-2 flex gap-2">
        <Button size="lg" className="px-4" onClick={retry}>
          Try again
        </Button>
        <NewSearchLink />
      </div>
    </div>
  );
}
