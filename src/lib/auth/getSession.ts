import { cache } from "react";
import { headers } from "next/headers";

import { auth } from ".";

// The frame and each page both read the session. One request should ask once.
export const getSession = cache(async () => {
  return auth.api.getSession({ headers: await headers() });
});
