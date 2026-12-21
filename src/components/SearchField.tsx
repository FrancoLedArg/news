"use client";

import { Search01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { debounce, useQueryStates } from "nuqs";

import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { listSearchParams } from "@/utils/listSearchParams";

export function SearchField({
  label,
  placeholder,
  className,
}: {
  label: string;
  placeholder: string;
  className?: string;
}) {
  const [{ q }, setParams] = useQueryStates({
    q: listSearchParams.q,
    page: listSearchParams.page,
  });

  return (
    <InputGroup className={className}>
      <InputGroupAddon>
        <HugeiconsIcon icon={Search01Icon} strokeWidth={2} aria-hidden />
      </InputGroupAddon>
      <InputGroupInput
        type="search"
        aria-label={label}
        placeholder={placeholder}
        maxLength={50}
        value={q}
        onChange={(event) =>
          setParams(
            { q: event.target.value, page: null },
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
    </InputGroup>
  );
}
