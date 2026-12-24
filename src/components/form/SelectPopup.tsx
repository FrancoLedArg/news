import { Search01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ReactNode } from "react";

import {
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { InputGroupAddon } from "@/components/ui/input-group";

export type SelectOption = { value: number; label: string };

// The popup of a field that picks among options: a search, then the ones it matches.
export function SelectPopup({
  searchLabel,
  className,
  children,
}: {
  searchLabel: string;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <ComboboxContent className={className}>
      <ComboboxInput
        showTrigger={false}
        aria-label={searchLabel}
        placeholder={searchLabel}
      >
        <InputGroupAddon>
          <HugeiconsIcon icon={Search01Icon} strokeWidth={2} aria-hidden />
        </InputGroupAddon>
      </ComboboxInput>
      <ComboboxEmpty>Ninguna coincide.</ComboboxEmpty>
      <ComboboxList>
        {(option: SelectOption) => (
          <ComboboxItem key={option.value} value={option}>
            {option.label}
          </ComboboxItem>
        )}
      </ComboboxList>
      {children}
    </ComboboxContent>
  );
}
