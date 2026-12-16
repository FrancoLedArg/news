import { adminClient, emailOTPClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

import { ac, admin, guest } from "./permissions";

export const authClient = createAuthClient({
  plugins: [emailOTPClient(), adminClient({ ac, roles: { admin, guest } })],
});
