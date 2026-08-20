import type { Metadata } from "next";

import { PlanningView } from "@/components/planning-view";

export const metadata: Metadata = { title: "Planejamento" };

export default function PlanningPage() {
  return <PlanningView />;
}
