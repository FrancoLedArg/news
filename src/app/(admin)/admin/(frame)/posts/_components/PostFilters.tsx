"use client";

import { useQueryState, useQueryStates } from "nuqs";

import { FilterChecklist } from "@/components/FilterChecklist";
import { FilterChoice } from "@/components/FilterChoice";
import { FiltersMenu } from "@/components/FiltersMenu";
import { listSearchParams } from "@/utils/listSearchParams";

import { postFilters } from "../_utils/searchParams";

type Option = { value: number; label: string };

export function PostFilters({
  categories,
  authors,
}: {
  categories: Option[];
  authors: Option[];
}) {
  const [filters, setFilters] = useQueryStates(postFilters);
  const [, setPage] = useQueryState("page", listSearchParams.page);
  // Only an Administrador has authors to pick from.
  const { author, ...withoutAuthor } = filters;
  const count = Object.values(authors.length > 0 ? filters : withoutAuthor)
    .flat()
    .filter((value) => value !== null).length;

  function pick(picked: Partial<typeof filters> | null) {
    void setFilters(picked);
    void setPage(null);
  }

  return (
    <FiltersMenu count={count} onClear={() => pick(null)}>
      <FilterChoice
        label="Estado"
        allLabel="Todas"
        options={[
          { value: "draft", label: "Borradores" },
          { value: "published", label: "Publicadas" },
          { value: "changes", label: "Con cambios" },
        ]}
        value={filters.state}
        onValueChange={(state) => pick({ state })}
      />
      <FilterChecklist
        label="Categorías"
        options={categories}
        value={filters.category}
        onValueChange={(category) => pick({ category })}
        searchLabel="Buscar una categoría"
        className="sm:w-96"
      />
      {authors.length > 0 ? (
        <FilterChecklist
          label="Autor"
          options={authors}
          value={author}
          onValueChange={(picked) => pick({ author: picked })}
          className="sm:w-52"
        />
      ) : null}
    </FiltersMenu>
  );
}
