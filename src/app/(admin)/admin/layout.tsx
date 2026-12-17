import type { Metadata } from "next";

import "./styles.css";

import { Toaster } from "@/components/ui/toast";

import { ThemeProvider } from "./_components/ThemeProvider";

export const metadata: Metadata = {
  title: "BOTICA · Administración",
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
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
