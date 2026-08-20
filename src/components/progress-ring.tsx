interface ProgressRingProps {
  value: number;
  size?: "small" | "medium" | "large";
  label?: string;
  sublabel?: string;
}

export function ProgressRing({
  value,
  size = "medium",
  label = `${Math.round(value)}%`,
  sublabel,
}: ProgressRingProps) {
  const safeValue = Math.min(100, Math.max(0, value));

  return (
    <div
      className={`progress-ring progress-ring-${size}`}
      style={{ "--progress": `${safeValue * 3.6}deg` } as CSSProperties}
      role="img"
      aria-label={`${label}${sublabel ? `, ${sublabel}` : ""}`}
    >
      <div className="progress-ring-inner">
        <strong>{label}</strong>
        {sublabel && <span>{sublabel}</span>}
      </div>
    </div>
  );
}
import type { CSSProperties } from "react";
