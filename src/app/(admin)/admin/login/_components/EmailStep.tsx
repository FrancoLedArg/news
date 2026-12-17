"use client";

import { TextField } from "@/components/TextField";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";

import type { LoginValues } from "../_utils/loginSchema";

export function EmailStep({ isWaiting }: { isWaiting: boolean }) {
  return (
    <FieldGroup>
      <h1 className="text-center text-2xl font-semibold">Ingresar al panel</h1>
      <TextField<LoginValues>
        name="email"
        label="Correo electrónico"
        type="email"
        autoComplete="email"
        disabled={isWaiting}
      />
      <Button type="submit" size="lg" disabled={isWaiting}>
        {isWaiting && <Spinner data-icon="inline-start" aria-label="Espere" />}
        Enviar código
      </Button>
    </FieldGroup>
  );
}
