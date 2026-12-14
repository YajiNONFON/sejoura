import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { currentSessionOrRedirect } from "@/modules/auth";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const session = await currentSessionOrRedirect();
  if (session.kind === "PLATFORM_ADMIN") redirect("/admin");
  // `active` est déterminé par chaque page via son propre Shell ; ce layout ne fait que garder l'accès.
  return <>{children}</>;
}
