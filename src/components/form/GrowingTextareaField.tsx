"use client";

import { useId } from "react";
import {
  useFormContext,
  type FieldPath,
  type FieldValues,
} from "react-hook-form";

import { CharacterCount } from "@/components/form/CharacterCount";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { useFieldError } from "@/hooks/useFieldError";
import { cn } from "@/lib/utils";

// Grows with what is written, so the page is the only thing that scrolls.
export function GrowingTextareaField<T extends FieldValues>({
  name,
  label,
  placeholder,
  maxLength,
  className,
}: {
  name: FieldPath<T>;
  label: string;
  placeholder: string;
  maxLength?: number;
  className?: string;
}) {
  const id = useId();
  const { register } = useFormContext<T>();
  const error = useFieldError<T>(name);

  return (
    <Field data-invalid={!!error}>
      <div className="flex items-baseline justify-between gap-3">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        {maxLength ? (
          <CharacterCount<T>
            id={`${id}-count`}
            name={name}
            maxLength={maxLength}
          />
        ) : null}
      </div>
      <Textarea
        {...register(name)}
        id={id}
        placeholder={placeholder}
        aria-invalid={!!error}
        aria-describedby={
          [maxLength && `${id}-count`, error && `${id}-error`]
            .filter(Boolean)
            .join(" ") || undefined
        }
        className={cn("max-h-none", className)}
      />
      {error ? <FieldError id={`${id}-error`} errors={[error]} /> : null}
    </Field>
  );
}
