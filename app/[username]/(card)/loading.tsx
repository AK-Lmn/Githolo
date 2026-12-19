import { HoloCardSkeleton } from "@/components/HoloCard";
import { NewSearchLink } from "@/components/NewSearchLink";
import { Button } from "@/components/ui/button";

export default function Loading() {
  return (
    <div className="flex flex-col items-center gap-6">
      <HoloCardSkeleton />
      <div className="flex gap-2">
        <Button size="lg" className="px-4" disabled>
          Copy link
        </Button>
        <NewSearchLink />
      </div>
    </div>
  );
}
