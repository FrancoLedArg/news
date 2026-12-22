import { TextareaField } from "@/components/form/TextareaField";
import { TextField } from "@/components/form/TextField";
import { FieldGroup } from "@/components/ui/field";
import {
  descriptionMaxLength,
  type CategoryValues,
} from "@/lib/validation/categories";

export function CategoryFields() {
  return (
    <FieldGroup>
      <TextField<CategoryValues>
        name="name"
        label="Nombre"
        autoComplete="off"
      />
      <TextareaField<CategoryValues>
        name="description"
        label="Descripción (opcional)"
        help="Sale debajo del nombre y en Google."
        maxLength={descriptionMaxLength}
      />
    </FieldGroup>
  );
}
