import type { Metadata } from "next";

import { requireAuth } from "@/lib/auth/requireAuth";

export const metadata: Metadata = { title: "Inicio" };

export default async function AdminHomePage() {
  await requireAuth();

  return (
    <div className="flex flex-col items-start gap-4 p-8">
      <h1 className="type-heading-md">BOTICA</h1>
      <p>La administración está en construcción.</p>
    </div>
  );
}
