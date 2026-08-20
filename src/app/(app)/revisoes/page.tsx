import type { Metadata } from "next";

import { ReviewsView } from "@/components/reviews-view";

export const metadata: Metadata = { title: "Revisões" };

export default function ReviewsPage() {
  return <ReviewsView />;
}
