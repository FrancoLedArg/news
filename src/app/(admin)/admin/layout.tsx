import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "BOTICA · Administración",
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
