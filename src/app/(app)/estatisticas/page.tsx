import type { Metadata } from "next";

import { StatsView } from "@/components/stats-view";

export const metadata: Metadata = { title: "Estatísticas" };

export default function StatisticsPage() {
  return <StatsView />;
}
