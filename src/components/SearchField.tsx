"use client";

import { Search01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useQueryState } from "nuqs";
import { Suspense } from "react";

import { SearchInput } from "@/components/SearchInput";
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
  const [q] = useQueryState("q", listSearchParams.q);

  return (
    <InputGroup className={className}>
      <InputGroupAddon>
        <HugeiconsIcon icon={Search01Icon} strokeWidth={2} aria-hidden />
      </InputGroupAddon>
      <Suspense
        fallback={
          <InputGroupInput
            type="search"
            placeholder={placeholder}
            value={q}
            disabled
            aria-hidden
          />
        }
      >
        <SearchInput label={label} placeholder={placeholder} />
      </Suspense>
    </InputGroup>
  );
}
