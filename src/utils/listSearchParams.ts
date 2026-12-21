import { createParser, parseAsString, parseAsStringLiteral } from "nuqs/server";
import * as z from "zod";

const pageSchema = z.coerce.number().pipe(z.int().positive());
const searchSchema = z.string().max(50);

export const listSearchParams = {
  q: createParser({
    parse: (value) => searchSchema.safeParse(value).data ?? null,
    serialize: parseAsString.serialize,
  }).withDefault(""),
  order: parseAsStringLiteral(["newest", "oldest"])
    .withDefault("newest")
    .withOptions({ history: "push" }),
  page: createParser({
    parse: (value) => pageSchema.safeParse(value).data ?? null,
    serialize: String,
  }).withDefault(1),
};
