import { env } from "@/env";

export async function sendLoginEmail({
  email,
  otp,
}: {
  email: string;
  otp: string;
}) {
  if (env.NODE_ENV === "production") {
    console.error("Login email not sent: no email service is set up.");
    return;
  }

  console.info(
    [
      `Dev mail to ${email}: Entrar al panel de BOTICA`,
      `  Código: ${otp}`,
    ].join("\n"),
  );
}
