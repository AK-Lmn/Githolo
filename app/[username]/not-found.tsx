import { MissingUserHeading } from "@/components/MissingUserHeading";
import { SearchForm } from "@/components/SearchForm";

export default function NotFound() {
  return (
    <div className="flex w-full max-w-[480px] flex-col gap-4 text-center">
      <p className="font-mono text-xs font-medium text-muted-foreground">404</p>
      <MissingUserHeading />
      <p className="text-sm text-muted-foreground">
        Check the spelling, or look up someone else.
      </p>
      <div className="mt-2">
        <SearchForm />
      </div>
    </div>
  );
}
