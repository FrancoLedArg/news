import { createAccessControl } from "better-auth/plugins/access";

// Better Auth's own staff actions, without impersonate and set-password.
const statement = {
  user: [
    "create",
    "list",
    "set-role",
    "ban",
    "delete",
    "set-email",
    "set-phone",
    "get",
    "update",
  ],
} as const;

export const ac = createAccessControl(statement);

export const admin = ac.newRole({ user: [...statement.user] });

export const guest = ac.newRole({ user: [] });
