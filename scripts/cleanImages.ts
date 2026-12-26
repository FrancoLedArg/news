import "dotenv/config";

import { db } from "@/lib/db";

import { deleteUnusedImages } from "./images";

const deleted = await deleteUnusedImages();
console.info(`Image clean-up: deleted ${deleted} images nothing uses.`);
await db.$client.end();
