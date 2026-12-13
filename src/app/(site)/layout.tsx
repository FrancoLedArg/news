import type { Metadata } from "next";

import { env } from "@/env";

export const metadata: Metadata = {
  metadataBase: new URL(env.SITE_URL),
  title: "BOTICA",
};

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
