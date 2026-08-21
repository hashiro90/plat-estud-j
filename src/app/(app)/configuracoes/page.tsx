import type { Metadata } from "next";

import { SettingsView } from "@/components/settings-view";
import { loadStudyWorkspace } from "@/lib/study-data";

export const metadata: Metadata = { title: "Configurações" };

export default async function SettingsPage() {
  const workspace = await loadStudyWorkspace();
  return <SettingsView displayName={workspace.user.displayName} email={workspace.user.email} timezone={workspace.state.timezone} weekStartsOn={workspace.state.weekStartsOn} />;
}
