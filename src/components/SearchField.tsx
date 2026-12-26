"use client";

import { Search01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { debounce, useQueryStates } from "nuqs";
import { useSyncExternalStore } from "react";

import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { listSearchParams } from "@/utils/listSearchParams";

const neverChanges = () => () => {};

export function SearchField({
  label,
  placeholder,
  className,
}: {
  label: string;
  placeholder: string;
  className?: string;
}) {
  const [{ q, page }, setParams] = useQueryStates({
    q: listSearchParams.q,
    page: listSearchParams.page,
  });
  // React never hears what is typed before hydration.
  const isHydrated = useSyncExternalStore(
    neverChanges,
    () => true,
    () => false,
  );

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
        disabled={!isHydrated}
        onChange={(event) => {
          // Debounced too, the old page could still be in the address when the search arrives.
          if (page !== 1) void setParams({ page: null });
          void setParams(
            { q: event.target.value },
            {
              limitUrlUpdates:
                event.target.value === "" ? undefined : debounce(300),
            },
          );
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            void setParams({ q: event.currentTarget.value, page: null });
          }
        }}
      />
    </InputGroup>
  );
}
