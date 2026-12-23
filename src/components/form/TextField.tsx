"use client";

import { useId, type ComponentProps } from "react";
import {
  get,
  useFormContext,
  useFormState,
  type FieldPath,
  type FieldValues,
} from "react-hook-form";

import { CharacterCount } from "@/components/form/CharacterCount";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useFieldError } from "@/hooks/useFieldError";

export function TextField<T extends FieldValues>({
  name,
  label,
  hint,
  disabled,
  maxLength,
  ...input
}: {
  name: FieldPath<T>;
  label: string;
  hint?: string;
} & Pick<
  ComponentProps<"input">,
  | "type"
  | "autoComplete"
  | "autoFocus"
  | "disabled"
  | "placeholder"
  | "maxLength"
  | "readOnly"
>) {
  const id = useId();
  const { register } = useFormContext<T>();
  const { defaultValues } = useFormState<T>({ name });
  const error = useFieldError<T>(name);

  return (
    <Field data-invalid={!!error} data-disabled={disabled}>
      <div className="flex items-baseline justify-between gap-3">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        {hint ? (
          <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>
        ) : null}
        {maxLength ? (
          <CharacterCount<T>
            id={`${id}-count`}
            name={name}
            maxLength={maxLength}
          />
        ) : null}
      </div>
      <Input
        {...input}
        {...register(name)}
        defaultValue={get(defaultValues, name)}
        id={id}
        disabled={disabled}
        aria-invalid={!!error}
        aria-describedby={
          [
            hint && `${id}-hint`,
            maxLength && `${id}-count`,
            error && `${id}-error`,
          ]
            .filter(Boolean)
            .join(" ") || undefined
        }
      />
      {error ? <FieldError id={`${id}-error`} errors={[error]} /> : null}
    </Field>
  );
}
