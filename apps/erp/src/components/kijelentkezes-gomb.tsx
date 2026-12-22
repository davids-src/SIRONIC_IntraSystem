"use client";

import { signOut } from "next-auth/react";
import { Button } from "@erp/ui";

/** Shared sign-out button: clears the session and lands on the login page. */
export function KijelentkezesGomb({
  variant,
  className = "w-full",
}: {
  variant?: "default" | "outline";
  className?: string;
}) {
  return (
    <Button
      variant={variant}
      onClick={() => signOut({ callbackUrl: "/login" })}
      className={className}
      data-testid="kijelentkezes"
    >
      Kijelentkezés
    </Button>
  );
}
