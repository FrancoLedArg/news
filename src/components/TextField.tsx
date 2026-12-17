"use client";

import { useId, type ComponentProps } from "react";
import {
  useFormContext,
  type FieldPath,
  type FieldValues,
} from "react-hook-form";

import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useFieldError } from "@/hooks/useFieldError";

export function TextField<T extends FieldValues>({
  name,
  label,
  disabled,
  ...input
}: {
  name: FieldPath<T>;
  label: string;
} & Pick<ComponentProps<"input">, "type" | "autoComplete" | "disabled">) {
  const id = useId();
  const { register } = useFormContext<T>();
  const error = useFieldError<T>(name);

  return (
    <Field data-invalid={!!error} data-disabled={disabled}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        {...input}
        {...register(name)}
        id={id}
        disabled={disabled}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error ? <FieldError id={`${id}-error`} errors={[error]} /> : null}
    </Field>
  );
}
