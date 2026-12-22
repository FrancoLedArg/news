import * as z from "zod";

// PostgreSQL refuses a NUL and half an emoji, which a pasted text can carry.
export const text = z
  .string()
  .overwrite((value) => value.replace(/\0|\p{Surrogate}/gu, ""));
