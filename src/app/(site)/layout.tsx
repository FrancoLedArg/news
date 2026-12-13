import type { Metadata } from "next";
import { Archivo, Archivo_Black } from "next/font/google";

import "./styles.css";

import { env } from "@/env";

// The width axis gives headlines and labels their narrower cuts of the same family.
const archivo = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-archivo",
});

const archivoBlack = Archivo_Black({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-archivo-black",
});

export const metadata: Metadata = {
  metadataBase: new URL(env.SITE_URL),
  title: "BOTICA",
};

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${archivo.variable} ${archivoBlack.variable}`}>
      <body className="bg-paper font-sans text-text antialiased">
        {children}
      </body>
    </html>
  );
}
