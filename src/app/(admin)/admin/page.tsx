import { requireAuth } from "@/lib/auth/requireAuth";

import { SignOutButton } from "./_components/SignOutButton";

export default async function AdminHomePage() {
  await requireAuth();

  return (
    <main className="flex flex-col items-start gap-4 p-8">
      <h1 className="text-3xl font-semibold">BOTICA</h1>
      <p>La administración está en construcción.</p>
      <SignOutButton />
    </main>
  );
}
