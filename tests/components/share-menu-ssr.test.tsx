// Runs in the node environment: no window, like a server render.
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ShareMenu } from "@/components/ShareMenu";

describe("ShareMenu on the server", () => {
  it("renders the trigger without touching window", () => {
    const html = renderToString(<ShareMenu login="octocat" />);
    expect(html).toContain("Share");
  });
});
