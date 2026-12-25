import { defineRelations } from "drizzle-orm";

import * as authSchema from "./authSchema";
import * as schema from "./schema";

export const relations = defineRelations({ ...schema, ...authSchema }, (r) => ({
  categories: {
    oldSlugs: r.many.categoryOldSlugs(),
    posts: r.many.posts(),
    // What readers see: published in the category and outside the Papelera.
    publishedPosts: r.many.posts({
      from: r.categories.id.through(r.postVersionCategories.categoryId),
      to: r.posts.publishedVersionId.through(r.postVersionCategories.versionId),
      where: { trashedAt: { isNull: true } },
    }),
    versions: r.many.postVersions(),
  },
  categoryOldSlugs: {
    category: r.one.categories({
      from: r.categoryOldSlugs.categoryId,
      to: r.categories.id,
      optional: false,
    }),
  },
  posts: {
    author: r.one.user({
      from: r.posts.authorId,
      to: r.user.id,
      optional: false,
    }),
    categories: r.many.categories({
      from: r.posts.id.through(r.postCategories.postId),
      to: r.categories.id.through(r.postCategories.categoryId),
    }),
    cover: r.one.images({
      from: r.posts.coverImageId,
      to: r.images.id,
    }),
    publishedVersion: r.one.postVersions({
      from: r.posts.publishedVersionId,
      to: r.postVersions.id,
    }),
    versions: r.many.postVersions({ alias: "versions" }),
  },
  postVersions: {
    post: r.one.posts({
      from: r.postVersions.postId,
      to: r.posts.id,
      optional: false,
      alias: "versions",
    }),
    cover: r.one.images({
      from: r.postVersions.coverImageId,
      to: r.images.id,
    }),
    createdBy: r.one.user({
      from: r.postVersions.createdById,
      to: r.user.id,
      optional: false,
    }),
    categories: r.many.categories({
      from: r.postVersions.id.through(r.postVersionCategories.versionId),
      to: r.categories.id.through(r.postVersionCategories.categoryId),
    }),
  },
}));
