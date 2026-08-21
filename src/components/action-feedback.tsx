import { AlertCircle, CheckCircle2, X } from "lucide-react";

import type { ActionResult } from "@/lib/action-result";

export function ActionFeedback({
  result,
  onDismiss,
}: {
  result: ActionResult | null;
  onDismiss?: () => void;
}) {
  if (!result) return null;
  const Icon = result.ok ? CheckCircle2 : AlertCircle;
  return (
    <div className={`action-feedback ${result.ok ? "success" : "error"}`} role={result.ok ? "status" : "alert"}>
      <Icon size={17} />
      <span>{result.message}</span>
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label="Fechar mensagem">
          <X size={15} />
        </button>
      )}
    </div>
  );
}
