import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export function NewSearchLink() {
  return (
    <Link
      href="/"
      className={buttonVariants({
        variant: "secondary",
        size: "lg",
        className: "px-4",
      })}
    >
      New search
    </Link>
  );
}
