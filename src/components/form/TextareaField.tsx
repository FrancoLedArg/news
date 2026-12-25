"use client";

import { useId } from "react";
import {
  get,
  useFormContext,
  useFormState,
  useWatch,
  type FieldPath,
  type FieldValues,
} from "react-hook-form";

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupText,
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
  const { control, register } = useFormContext<T>();
  const { defaultValues } = useFormState<T>({ name });
  const error = useFieldError<T>(name);
  const length = useWatch({
    control,
    name,
    compute: (value: string) => value.trim().length,
  });

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <InputGroup>
        <InputGroupTextarea
          {...register(name)}
          defaultValue={get(defaultValues, name)}
          id={id}
          aria-invalid={!!error}
          aria-describedby={
            error
              ? `${id}-help ${id}-count ${id}-error`
              : `${id}-help ${id}-count`
          }
        />
        <InputGroupAddon align="block-end">
          <InputGroupText id={`${id}-count`} className="tabular-nums">
            {length} / {maxLength}
          </InputGroupText>
        </InputGroupAddon>
      </InputGroup>
      <FieldDescription id={`${id}-help`}>{help}</FieldDescription>
      {error ? <FieldError id={`${id}-error`} errors={[error]} /> : null}
    </Field>
  );
}
