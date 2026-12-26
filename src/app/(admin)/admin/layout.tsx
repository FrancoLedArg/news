import type { Metadata } from "next";
import { NuqsAdapter } from "nuqs/adapters/next/app";

import "./styles.css";

import { Toaster } from "@/components/ui/toast";

import { ThemeProvider } from "./_components/ThemeProvider";

export const metadata: Metadata = {
  title: { template: "%s · BOTICA", default: "BOTICA · Administración" },
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    // next-themes sets the theme class on <html> before React loads.
    <html lang="es" suppressHydrationWarning>
      <body>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {/* Every param in the admin's address changes what the server shows. */}
          <NuqsAdapter defaultOptions={{ shallow: false }}>
            {children}
          </NuqsAdapter>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
