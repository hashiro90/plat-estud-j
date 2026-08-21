import type { Metadata } from "next";

import { HistoryView } from "@/components/history-view";
import { loadHistoryCatalog, loadHistoryPage } from "@/lib/study-data";

export const metadata: Metadata = { title: "Histórico" };

export default async function HistoryPage() {
  const filters = { days: 30 as const, planId: null, subjectId: null, activity: null, search: "" };
  const [initialPage, catalog] = await Promise.all([
    loadHistoryPage(filters),
    loadHistoryCatalog(),
  ]);
  return <HistoryView initialPage={initialPage} catalog={catalog} />;
}
