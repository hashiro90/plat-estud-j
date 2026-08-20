import type { ReactNode } from "react";

import { AppShell } from "@/components/app-shell";
import { loadStudyWorkspace } from "@/lib/study-data";
import { StudyProvider } from "@/providers/study-provider";

export default async function PrivateAppLayout({ children }: { children: ReactNode }) {
  const workspace = await loadStudyWorkspace();
  return (
    <StudyProvider initialState={workspace.state}>
      <AppShell user={workspace.user}>{children}</AppShell>
    </StudyProvider>
  );
}
