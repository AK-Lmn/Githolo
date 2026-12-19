import { cache } from "react";
import { getCardData } from "@/lib/cache";
import { requestGithub } from "@/lib/request-github";

// One card lookup per request, shared by generateMetadata and the page.
export const requestCardData = cache((username: string) =>
  getCardData(username, { github: requestGithub }),
);
