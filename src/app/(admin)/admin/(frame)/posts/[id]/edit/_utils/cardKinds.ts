import {
  HelpCircleIcon,
  QuoteDownIcon,
  Video01Icon,
} from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";

import type { CardType } from "@/lib/validation/postBody";

export const cardKinds: Record<
  CardType,
  { label: string; icon: IconSvgElement }
> = {
  embed: { label: "Video o red social", icon: Video01Icon },
  "quote-card": { label: "Cita", icon: QuoteDownIcon },
  question: { label: "Pregunta", icon: HelpCircleIcon },
};
