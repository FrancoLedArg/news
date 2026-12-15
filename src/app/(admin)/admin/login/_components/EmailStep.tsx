"use client";

import { Controller, useFormContext } from "react-hook-form";

import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

import type { LoginValues } from "../_utils/loginSchema";

export function EmailStep({ isWaiting }: { isWaiting: boolean }) {
  const { control } = useFormContext<LoginValues>();

  return (
    <FieldGroup>
      <h1 className="text-center text-2xl font-semibold">Ingresar al panel</h1>
      <Controller
        name="email"
        control={control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid} data-disabled={isWaiting}>
            <FieldLabel htmlFor={field.name}>Correo electrónico</FieldLabel>
            <Input
              {...field}
              id={field.name}
              disabled={isWaiting}
              type="email"
              autoComplete="email"
              aria-invalid={fieldState.invalid}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />
      <Button type="submit" size="lg" disabled={isWaiting}>
        {isWaiting && <Spinner data-icon="inline-start" aria-label="Espere" />}
        Enviar código
      </Button>
    </FieldGroup>
  );
}
