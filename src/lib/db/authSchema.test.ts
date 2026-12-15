import { is } from "drizzle-orm";
import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";

import * as authSchema from "./authSchema";

const tables = (Object.values(authSchema) as unknown[]).filter(
  (value): value is PgTable => is(value, PgTable),
);

describe("Better Auth's tables, as its CLI writes them", () => {
  it("are the four the login needs", () => {
    expect(tables.map((table) => getTableConfig(table).name).sort()).toEqual([
      "account",
      "session",
      "user",
      "verification",
    ]);
  });

  it.each(tables.map((table) => [getTableConfig(table).name, table] as const))(
    "%s names its columns in snake_case",
    (_name, table) => {
      for (const column of getTableConfig(table).columns) {
        expect(column.name).toMatch(/^[a-z]+(_[a-z]+)*$/);
      }
    },
  );
});
