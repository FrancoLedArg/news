"use client";

import { useId } from "react";
import {
  useFormContext,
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
import {
  InputGroup,
  InputGroupAddon,
  InputGroupTextarea,
} from "@/components/ui/input-group";
import { useFieldError } from "@/hooks/useFieldError";

export function TextareaField<T extends FieldValues>({
  name,
  label,
  help,
  maxLength,
}: {
  name: FieldPath<T>;
  label: string;
  help: string;
  maxLength: number;
}) {
  const id = useId();
  const { register } = useFormContext<T>();
  const error = useFieldError<T>(name);

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <InputGroup>
        <InputGroupTextarea
          {...register(name)}
          id={id}
          aria-invalid={!!error}
          aria-describedby={
            error
              ? `${id}-help ${id}-count ${id}-error`
              : `${id}-help ${id}-count`
          }
        />
        <InputGroupAddon align="block-end">
          <CharacterCount<T>
            id={`${id}-count`}
            name={name}
            maxLength={maxLength}
          />
        </InputGroupAddon>
      </InputGroup>
      <FieldDescription id={`${id}-help`}>{help}</FieldDescription>
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
