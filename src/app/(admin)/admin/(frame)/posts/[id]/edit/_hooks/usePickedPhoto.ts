import { useEffect, useRef, useState } from "react";

import {
  imageTypes,
  maxImageBytes,
  maxImagePixels,
} from "@/lib/validation/images";

const tooManyPixels = `La foto tiene demasiados píxeles: se admiten hasta ${maxImagePixels / 1_000_000} megapíxeles. Elija una más chica.`;

// The photo taken from a file, before it is sent. A refusal comes as the status the upload would answer.
export function usePickedPhoto({
  onPicked,
  onRefused,
}: {
  onPicked: () => void;
  onRefused: (status: number, message?: string) => void;
}) {
  const [picked, setPicked] = useState<{
    file: File;
    url: string;
    width: number;
    height: number;
  } | null>(null);
  const [isReading, setIsReading] = useState(false);
  const isClosed = useRef(false);

  useEffect(() => {
    isClosed.current = false;
    return () => {
      isClosed.current = true;
    };
  }, []);

  useEffect(
    () => () => {
      if (picked) URL.revokeObjectURL(picked.url);
    },
    [picked],
  );

  async function pick(file: File) {
    if (!imageTypes.includes(file.type)) return onRefused(422);
    if (file.size > maxImageBytes) return onRefused(413);

    const url = URL.createObjectURL(file);
    const photo = new Image();
    photo.src = url;
    setIsReading(true);
    const canBeRead = await photo.decode().then(
      () => true,
      () => false,
    );
    setIsReading(false);
    const isTooLarge =
      photo.naturalWidth * photo.naturalHeight > maxImagePixels;
    if (isClosed.current || !canBeRead || isTooLarge) {
      URL.revokeObjectURL(url);
      if (!canBeRead) onRefused(422);
      else if (isTooLarge) onRefused(422, tooManyPixels);
      return;
    }

    setPicked({
      file,
      url,
      width: photo.naturalWidth,
      height: photo.naturalHeight,
    });
    onPicked();
  }

  return { picked, isReading, pick };
}
