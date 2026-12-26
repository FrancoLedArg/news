"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useMemo } from "react";
import { FormProvider, useForm, type FieldErrors } from "react-hook-form";

import { FieldError } from "@/components/ui/field";
import { authClient } from "@/lib/auth/client";

import {
  codeErrorMessage,
  generalErrorMessage,
} from "../_utils/loginErrorMessages";
import { loginSchema, type LoginValues } from "../_utils/loginSchema";

import { CodeStep } from "./CodeStep";
import { EmailStep } from "./EmailStep";

type LoginState =
  | { step: "email"; message?: string }
  | { step: "code"; notice?: string; codeError?: string; message?: string }
  | { step: "loggedIn" };

type LoginAction =
  | { type: "sendCode"; email: string }
  | { type: "logIn"; values: LoginValues }
  | { type: "backToEmail" };

const firstStep: LoginState = { step: "email" };

export function LoginForm() {
  const router = useRouter();

  async function login(
    previous: LoginState,
    action: LoginAction,
  ): Promise<LoginState> {
    switch (action.type) {
      case "backToEmail":
        return firstStep;
      case "sendCode": {
        const isResend = previous.step === "code";
        let message: string | undefined;
        try {
          const { error } = await authClient.emailOtp.sendVerificationOtp({
            email: action.email,
            type: "sign-in",
          });
          if (error) message = generalErrorMessage(error);
        } catch {
          message = generalErrorMessage();
        }
        if (message) return { step: isResend ? "code" : "email", message };
        return isResend
          ? { step: "code", notice: "Le enviamos un código nuevo." }
          : { step: "code" };
      }
      case "logIn": {
        try {
          const { error } = await authClient.signIn.emailOtp({
            email: action.values.email,
            otp: action.values.code,
          });
          if (error) {
            const codeError = codeErrorMessage(error);
            return codeError
              ? { step: "code", codeError }
              : { step: "code", message: generalErrorMessage(error) };
          }
        } catch {
          return { step: "code", message: generalErrorMessage() };
        }
        router.replace("/");
        return { step: "loggedIn" };
      }
    }
  }

  const [state, dispatch, isPending] = useActionState(login, firstStep);

  const serverErrors = useMemo<FieldErrors<LoginValues> | undefined>(
    () =>
      state.step === "code" && state.codeError
        ? { code: { type: "server", message: state.codeError } }
        : undefined,
    [state],
  );
  const methods = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", code: "" },
    mode: "onTouched",
    errors: serverErrors,
  });
  const { getValues, handleSubmit, resetField, trigger } = methods;

  async function goToCodeStep() {
    const isValid = await trigger("email", {
      shouldFocus: true,
      shouldTouch: true,
    });
    if (!isValid) return;
    startTransition(() =>
      dispatch({ type: "sendCode", email: getValues("email") }),
    );
  }

  function sendAnotherCode() {
    resetField("code");
    startTransition(() =>
      dispatch({ type: "sendCode", email: getValues("email") }),
    );
  }

  function backToEmailStep() {
    resetField("code");
    startTransition(() => dispatch({ type: "backToEmail" }));
  }

  const isWaiting = isPending || state.step === "loggedIn";

  return (
    <FormProvider {...methods}>
      <form
        noValidate
        onSubmit={
          state.step === "code"
            ? handleSubmit((values) => {
                startTransition(() => dispatch({ type: "logIn", values }));
              })
            : (event) => {
                event.preventDefault();
                void goToCodeStep();
              }
        }
      >
        {state.step === "email" ? (
          <EmailStep isWaiting={isWaiting} />
        ) : (
          <CodeStep
            notice={state.step === "code" ? state.notice : undefined}
            isWaiting={isWaiting}
            onSendAnotherCode={sendAnotherCode}
            onUseAnotherEmail={backToEmailStep}
          />
        )}
        {state.step !== "loggedIn" && state.message && (
          <FieldError className="mt-4" errors={[{ message: state.message }]} />
        )}
      </form>
    </FormProvider>
  );
}
