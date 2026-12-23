"use client";

import { useId } from "react";
import {
  get,
  useFormContext,
  useFormState,
  type FieldPath,
  type FieldValues,
} from "react-hook-form";

import { CharacterCount } from "@/components/form/CharacterCount";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { useFieldError } from "@/hooks/useFieldError";

// Grows with what is written, so the page is the only thing that scrolls.
export function GrowingTextareaField<T extends FieldValues>({
  name,
  label,
  placeholder,
  maxLength,
}: {
  name: FieldPath<T>;
  label: string;
  placeholder: string;
  maxLength: number;
}) {
  const id = useId();
  const { register } = useFormContext<T>();
  const { defaultValues } = useFormState<T>({ name });
  const error = useFieldError<T>(name);

  return (
    <Field data-invalid={!!error}>
      <div className="flex items-baseline justify-between gap-3">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <CharacterCount<T>
          id={`${id}-count`}
          name={name}
          maxLength={maxLength}
        />
      </div>
      <Textarea
        {...register(name)}
        defaultValue={get(defaultValues, name)}
        id={id}
        placeholder={placeholder}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-count ${id}-error` : `${id}-count`}
        className="max-h-none"
      />
      {error ? <FieldError id={`${id}-error`} errors={[error]} /> : null}
    </Field>
  );
}
