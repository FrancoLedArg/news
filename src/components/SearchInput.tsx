"use client";

import { debounce, useQueryStates } from "nuqs";
import { use } from "react";
import { browser } from "react-dom";

import { InputGroupInput } from "@/components/ui/input-group";
import { listSearchParams } from "@/utils/listSearchParams";

export function SearchInput({
  label,
  placeholder,
}: {
  label: string;
  placeholder: string;
}) {
  use(browser("React never hears what is typed before hydration."));

  const [{ q }, setParams] = useQueryStates({
    q: listSearchParams.q,
    page: listSearchParams.page,
  });

  return (
    <InputGroupInput
      type="search"
      aria-label={label}
      placeholder={placeholder}
      maxLength={50}
      value={q}
      onChange={(event) =>
        setParams(
          // Each param waits on its own timer, so the old page leaves before the new search arrives.
          { page: null, q: event.target.value },
          {
            limitUrlUpdates:
              event.target.value === "" ? undefined : debounce(300),
          },
        )
      }
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          void setParams({ q: event.currentTarget.value, page: null });
        }
      }}
    />
  );
}
