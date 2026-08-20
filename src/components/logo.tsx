import { BookOpenCheck } from "lucide-react";

export function Logo({ compact = false, light = false }: { compact?: boolean; light?: boolean }) {
  return (
    <div className={`brand${light ? " brand-light" : ""}`} aria-label="Atlas Estudos">
      <span className="brand-mark" aria-hidden="true">
        <BookOpenCheck size={20} strokeWidth={2.2} />
      </span>
      {!compact && (
        <span className="brand-name">
          atlas<span>.</span>
        </span>
      )}
    </div>
  );
}
