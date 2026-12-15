"use client";

import { useAction } from "next-safe-action/hooks";

import { signOut } from "@/actions/auth/signOut";
import { Button } from "@/components/ui/button";

export function SignOutButton() {
  const { execute, isPending } = useAction(signOut);

  return (
    <Button variant="outline" onClick={() => execute()} disabled={isPending}>
      Cerrar sesión
    </Button>
  );
}
