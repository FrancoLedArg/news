import Image from "next/image";

// The whole photo in the shape of its space, with checkers where it leaves it empty.
export function PhotoPreview({ url }: { url: string }) {
  return (
    <div className="relative aspect-16/10 overflow-hidden rounded-md bg-neutral-900">
      <div className="absolute inset-x-[6%] top-[12%] aspect-video overflow-hidden rounded-sm bg-[repeating-conic-gradient(#e5e5e5_0_25%,#fafafa_0_50%)] bg-size-[16px_16px] outline-2 outline-neutral-950 dark:bg-[repeating-conic-gradient(#2a2a2a_0_25%,#1f1f1f_0_50%)] dark:outline-white">
        <Image src={url} alt="" fill className="object-contain" />
        <span className="absolute top-2 left-2 rounded-sm bg-neutral-950 px-1.5 py-0.5 type-label-sm text-white">
          16:9
        </span>
      </div>
    </div>
  );
}
