"use client";

import {
  useFormContext,
  useWatch,
  type FieldPath,
  type FieldValues,
} from "react-hook-form";

import { LimitCount } from "@/components/form/LimitCount";

export function CharacterCount<T extends FieldValues>({
  id,
  name,
  maxLength,
}: {
  id: string;
  name: FieldPath<T>;
  maxLength: number;
}) {
  const { control } = useFormContext<T>();
  const length = useWatch({
    control,
    name,
    compute: (value: string) => value.trim().length,
  });

  return <LimitCount id={id} count={length} limit={maxLength} />;
}
