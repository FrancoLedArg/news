import type { Metadata } from "next";

import { Logo } from "../_components/Logo";

export const metadata: Metadata = { title: "Ingresar · BOTICA" };

export default function LoginLayout({ children }: LayoutProps<"/admin/login">) {
  return (
    <main className="grid min-h-svh place-items-center px-5 py-10">
      <div className="flex w-full max-w-sm flex-col items-center gap-8">
        <Logo />
        <div className="w-full">{children}</div>
      </div>
    </main>
  );
}
