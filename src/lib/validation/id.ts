import * as z from "zod";

// Plain digits only, so a post or a category has one address.
export const idSchema = z.coerce
  .string()
  .regex(/^[1-9]\d*$/)
  .transform(Number)
  .pipe(z.int32());
