"use client";

import { NewSearchLink } from "@/components/NewSearchLink";
import { Button } from "@/components/ui/button";

export default function CardError({ reset }: { reset: () => void }) {
  return (
    <div className="flex w-full max-w-[480px] flex-col items-center gap-4 text-center">
      <h1 className="text-title font-semibold">Could not reach GitHub</h1>
      <p className="text-sm text-muted-foreground">Try again in a minute.</p>
      <div className="mt-2 flex gap-2">
        <Button size="lg" className="px-4" onClick={reset}>
          Try again
        </Button>
        <NewSearchLink />
      </div>
    </div>
  );
}
