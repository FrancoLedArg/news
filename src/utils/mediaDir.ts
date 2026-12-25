import path from "node:path";

import { env } from "@/env";

// Without the comment the build would trace the whole project, as it can't know the folder.
export const mediaDir = path.resolve(/* turbopackIgnore: true */ env.MEDIA_DIR);
