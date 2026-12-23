import { createLoader, parseAsStringLiteral } from "nuqs/server";

import { listSearchParams } from "@/utils/listSearchParams";

export const categoriesSearchParams = {
  ...listSearchParams,
  order: parseAsStringLiteral(["newest", "oldest", "most-posts"])
    .withDefault("newest")
    .withOptions({ history: "push" }),
};

export const loadCategoriesSearchParams = createLoader(categoriesSearchParams);
