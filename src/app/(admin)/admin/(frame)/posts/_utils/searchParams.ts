import {
  createLoader,
  createParser,
  parseAsNativeArrayOf,
  parseAsStringLiteral,
} from "nuqs/server";
import * as z from "zod";

import { listSearchParams } from "@/utils/listSearchParams";

const idSchema = z.coerce.number().pipe(z.int32().positive());

const parseAsId = createParser({
  parse: (value) => idSchema.safeParse(value).data ?? null,
  serialize: String,
});

export const postFilters = {
  state: parseAsStringLiteral(["draft", "published", "changes"]),
  category: parseAsNativeArrayOf(parseAsId),
  author: parseAsNativeArrayOf(parseAsId),
};

export const loadPostsSearchParams = createLoader({
  ...listSearchParams,
  ...postFilters,
});
