import "dotenv/config";

import { db } from "@/lib/db";

import { deleteUnusedImages } from "./images";

const deleted = await deleteUnusedImages();
console.info(
  `Image clean-up: deleted ${deleted.images} images nothing uses and ${deleted.files} files.`,
);
await db.$client.end();
