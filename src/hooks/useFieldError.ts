import {
  get,
  useFormState,
  type FieldError,
  type FieldPath,
  type FieldValues,
} from "react-hook-form";

export function useFieldError<T extends FieldValues>(name: FieldPath<T>) {
  const { errors } = useFormState<T>({ name });

  return get(errors, name) as FieldError | undefined;
}
