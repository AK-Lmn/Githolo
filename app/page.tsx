import Link from "next/link";
import { SearchForm } from "@/components/SearchForm";

export default function Home() {
  return (
    <div className="flex w-full max-w-[560px] flex-col gap-4 text-center">
      <h1 className="text-display font-semibold">Your GitHub, as a card</h1>
      <p className="text-sm text-muted-foreground">
        Paste a username. Get a shareable card with repos, merged PRs, streak
        and top languages.
      </p>
      <div className="mt-2">
        <SearchForm />
      </div>
      <p className="font-mono text-2xs text-muted-foreground">
        Try{" "}
        <Link
          href="/AK-Lmn"
          className="underline underline-offset-2 hover:text-foreground"
        >
          AK-Lmn
        </Link>
      </p>
    </div>
  );
}
