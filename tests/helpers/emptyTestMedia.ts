import { rm } from "node:fs/promises";

// Tests write photos in a folder of their own, never in the dev site's: each run starts and ends without it.
export default async function emptyTestMedia() {
  const remove = () =>
    rm(process.env.MEDIA_DIR!, { recursive: true, force: true });
  await remove();
  return remove;
}
