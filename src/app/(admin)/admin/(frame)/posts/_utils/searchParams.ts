import {
  createLoader,
  createParser,
  parseAsNativeArrayOf,
  parseAsStringLiteral,
} from "nuqs/server";

import { idSchema } from "@/lib/validation/id";
import { listSearchParams } from "@/utils/listSearchParams";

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
