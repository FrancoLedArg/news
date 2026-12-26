"use client";

import { REGEXP_ONLY_DIGITS } from "input-otp";
import { Controller, useFormContext, useWatch } from "react-hook-form";

import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { Spinner } from "@/components/ui/spinner";

import type { LoginValues } from "../_utils/loginSchema";

export function CodeStep({
  notice,
  isWaiting,
  onSendAnotherCode,
  onUseAnotherEmail,
}: {
  notice: string | undefined;
  isWaiting: boolean;
  onSendAnotherCode: () => void;
  onUseAnotherEmail: () => void;
}) {
  const { control } = useFormContext<LoginValues>();
  const email = useWatch({ control, name: "email" });

  return (
    <FieldGroup>
      <div className="flex flex-col gap-2 text-center">
        <h1 className="type-heading-sm">Revise su correo</h1>
        <p className="text-muted-foreground">
          Le enviamos un código a <strong>{email}</strong>. Escríbalo aquí.
        </p>
      </div>
      <Controller
        name="code"
        control={control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid} data-disabled={isWaiting}>
            <FieldLabel htmlFor={field.name}>Código</FieldLabel>
            <InputOTP
              {...field}
              id={field.name}
              disabled={isWaiting}
              maxLength={6}
              pattern={REGEXP_ONLY_DIGITS}
              aria-invalid={fieldState.invalid}
              aria-describedby={
                fieldState.error ? `${field.name}-error` : undefined
              }
              containerClassName="w-full"
            >
              <InputOTPGroup className="grid w-full grid-cols-6 gap-2 *:data-[slot=input-otp-slot]:rounded-lg *:data-[slot=input-otp-slot]:border">
                {[0, 1, 2, 3, 4, 5].map((index) => (
                  <InputOTPSlot
                    key={index}
                    index={index}
                    className="h-14 w-full type-heading-sm"
                  />
                ))}
              </InputOTPGroup>
            </InputOTP>
            <FieldError
              id={`${field.name}-error`}
              errors={[fieldState.error]}
            />
            {notice && (
              <FieldDescription role="status">{notice}</FieldDescription>
            )}
          </Field>
        )}
      />
      <Button type="submit" size="lg" disabled={isWaiting}>
        {isWaiting && <Spinner data-icon="inline-start" />}
        Ingresar
      </Button>
      <div className="flex flex-wrap justify-between gap-3">
        <Button
          type="button"
          variant="link"
          onClick={onSendAnotherCode}
          disabled={isWaiting}
        >
          Enviar otro código
        </Button>
        <Button
          type="button"
          variant="link"
          onClick={onUseAnotherEmail}
          disabled={isWaiting}
        >
          Usar otro correo
        </Button>
      </div>
    </FieldGroup>
  );
}
