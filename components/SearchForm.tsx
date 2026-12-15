"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { isValidUsername } from "@/lib/username";

export function SearchForm() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const errorId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = value.trim();
    if (!trimmed || !isValidUsername(trimmed)) {
      setError(
        trimmed
          ? "That is not a valid GitHub username."
          : "Enter a GitHub username.",
      );
      inputRef.current?.focus();
    } else {
      setError(null);
      router.push("/" + encodeURIComponent(trimmed));
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input
          ref={inputRef}
          type="text"
          name="username"
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setError(null);
          }}
          placeholder="GitHub username"
          aria-label="GitHub username"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          className="h-9 min-w-0 flex-1 rounded-lg border bg-card px-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive"
        />
        <Button type="submit" size="lg" className="px-4">
          Generate
        </Button>
      </div>
      {error && (
        <p
          id={errorId}
          role="alert"
          className="text-left text-sm text-destructive"
        >
          {error}
        </p>
      )}
    </form>
  );
}
