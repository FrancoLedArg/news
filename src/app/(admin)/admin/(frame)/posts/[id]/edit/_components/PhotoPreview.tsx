import Image from "next/image";

import type { Size } from "@/lib/validation/images";

import { PhotoStage } from "./PhotoStage";

// The whole photo in the shape of its space, with checkers where it leaves it empty.
export function PhotoPreview({ url, shape }: { url: string; shape: Size }) {
  return (
    <>
      <PhotoStage shape={shape}>
        <div className="absolute inset-0 overflow-hidden rounded-sm bg-[repeating-conic-gradient(#e5e5e5_0_25%,#fafafa_0_50%)] bg-size-[16px_16px] dark:bg-[repeating-conic-gradient(#2a2a2a_0_25%,#1f1f1f_0_50%)]">
          <Image src={url} alt="" fill className="object-contain" />
        </div>
      </PhotoStage>
      <p className="type-body-sm text-muted-foreground">
        Se ve entera; el sitio llena el resto con gris.
      </p>
    </>
  );
}
