"use server";

import { eq } from "drizzle-orm";
import { updateTag } from "next/cache";
import { notFound } from "next/navigation";

import { db } from "@/lib/db";
import { categories } from "@/lib/db/schema";
import { adminActionClient } from "@/lib/safeAction";
import { categoryIdSchema } from "@/lib/validation/categories";

export const deleteCategory = adminActionClient
  .bindArgsSchemas([categoryIdSchema])
  .action(async ({ bindArgsParsedInputs: [id] }) => {
    const [deleted] = await db
      .delete(categories)
      .where(eq(categories.id, id))
      .returning({ id: categories.id });
    if (!deleted) notFound();

    updateTag("categories");
  });
