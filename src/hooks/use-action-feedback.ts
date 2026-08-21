"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState, useTransition } from "react";

import type { ActionResult } from "@/lib/action-result";

export function useActionFeedback() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<ActionResult | null>(null);

  const run = useCallback(
    <T,>(operation: () => Promise<ActionResult<T>>, onSuccess?: (result: ActionResult<T>) => void) => {
      setFeedback(null);
      startTransition(async () => {
        try {
          const result = await operation();
          setFeedback({ ok: result.ok, message: result.message });
          if (result.ok) {
            onSuccess?.(result);
            router.refresh();
          }
        } catch (error) {
          setFeedback({
            ok: false,
            message: error instanceof Error ? error.message : "Não foi possível concluir a ação.",
          });
        }
      });
    },
    [router],
  );

  return { pending, feedback, setFeedback, run };
}
