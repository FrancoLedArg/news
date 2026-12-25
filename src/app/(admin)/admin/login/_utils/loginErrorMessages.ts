import { requestFailedMessage } from "@/utils/requestFailedMessage";

type AuthError = { code?: string | undefined; status: number };

const codeMessages: Record<string, string> = {
  INVALID_OTP: "El código no es correcto.",
  OTP_EXPIRED: "El código venció. Pida otro con «Enviar otro código».",
  TOO_MANY_ATTEMPTS:
    "Demasiados intentos con este código. Pida otro con «Enviar otro código».",
};

export function codeErrorMessage(error: AuthError) {
  return error.code ? codeMessages[error.code] : undefined;
}

// With no error, the request never reached the server.
export function generalErrorMessage(error?: AuthError) {
  if (error?.status === 429) {
    return "Demasiados intentos. Espere un minuto y vuelva a intentarlo.";
  }
  return requestFailedMessage;
}
