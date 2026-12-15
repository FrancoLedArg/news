import * as z from "zod";

export const loginSchema = z.object({
  email: z.email("Escriba un correo electrónico válido."),
  code: z.string().regex(/^\d{6}$/, "Escriba los 6 dígitos del código."),
});

export type LoginValues = z.infer<typeof loginSchema>;
