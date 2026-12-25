"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { FormProvider, useForm } from "react-hook-form";

import type { SelectOption } from "@/components/form/SelectPopup";
import { GrowingTextareaField } from "@/components/form/GrowingTextareaField";
import { TextField } from "@/components/form/TextField";
import type { State } from "@/components/PostState";
import { FieldGroup, FieldSet } from "@/components/ui/field";
import { captionMaxLength } from "@/lib/validation/images";
import {
  postSchema,
  summaryMaxLength,
  titleMaxLength,
  type PostValues,
} from "@/lib/validation/posts";

import { CoverField } from "./CoverField";
import { PostEditor } from "./PostEditor";
import { PostPanel } from "./PostPanel";
import { PostPanelSheet } from "./PostPanelSheet";
import { PostText } from "./PostText";

export function PostForm({
  id,
  staffId,
  state,
  siteUrl,
  values,
  categoryOptions,
  isAdmin,
}: {
  id: number;
  staffId: number;
  state: State;
  siteUrl: string | null;
  values: PostValues;
  categoryOptions: SelectOption[];
  isAdmin: boolean;
}) {
  const form = useForm<PostValues>({
    // Read once: each save refreshes the page, which must not undo what was just typed.
    defaultValues: values,
    resolver: zodResolver(postSchema),
    // The autosave validates while someone writes, so it never moves the focus.
    shouldFocusError: false,
  });

  return (
    <FormProvider {...form}>
      <PostEditor
        id={id}
        staffId={staffId}
        state={state}
        siteUrl={siteUrl}
        values={values}
        canPublish={isAdmin}
      >
        {/* Off until the form listens: what is typed before that is lost. */}
        <FieldSet
          disabled={!form.formState.isReady}
          className="contents disabled:[&_button]:cursor-not-allowed disabled:[&_button]:opacity-40"
        >
          <div className="border-b px-4 py-2 sm:px-8 lg:hidden">
            <PostPanelSheet
              categoryOptions={categoryOptions}
              canCreateCategory={isAdmin}
            />
          </div>
          <div className="flex flex-1 items-start gap-12 px-4 sm:px-8">
            <FieldGroup className="mx-auto max-w-[680px] min-w-0 flex-1 gap-6 pt-6 pb-10">
              <TextField<PostValues>
                name="title"
                label="Título"
                placeholder="Título de la nota"
                autoComplete="off"
                maxLength={titleMaxLength}
              />
              <GrowingTextareaField<PostValues>
                name="summary"
                label="Bajada"
                placeholder="De qué trata la nota, en una o dos frases"
                maxLength={summaryMaxLength}
              />
              <CoverField />
              <TextField<PostValues>
                name="caption"
                label="Epígrafe"
                placeholder="Qué se ve en la foto"
                autoComplete="off"
                maxLength={captionMaxLength}
              />
              <PostText />
            </FieldGroup>
            <aside className="sticky top-26 w-64 shrink-0 pt-6 max-lg:hidden">
              <PostPanel
                categoryOptions={categoryOptions}
                canCreateCategory={isAdmin}
                onPick={form.setFocus}
              />
            </aside>
          </div>
        </FieldSet>
      </PostEditor>
    </FormProvider>
  );
}
