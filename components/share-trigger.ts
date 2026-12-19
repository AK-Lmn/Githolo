import { buttonVariants } from "@/components/ui/button";

// Shared by the placeholder button and the loaded menu trigger, so swapping
// one for the other does not move anything.
export const SHARE_TRIGGER_CLASS = buttonVariants({
  size: "lg",
  className: "min-w-[7.5rem] justify-between px-4",
});
