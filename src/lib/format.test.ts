import { describe, expect, it } from "vitest";

import { activityLabel, clampPercent, formatDuration, formatMinutes, formatTimer } from "./format";

describe("format helpers", () => {
  it("formats a running timer with hours", () => {
    expect(formatTimer(3665)).toBe("01:01:05");
  });

  it("formats friendly study durations", () => {
    expect(formatDuration(25 * 60)).toBe("25min");
    expect(formatMinutes(120)).toBe("2h");
    expect(formatMinutes(135)).toBe("2h 15min");
  });

  it("keeps percentages inside their visual range", () => {
    expect(clampPercent(-12)).toBe(0);
    expect(clampPercent(72.4)).toBe(72);
    expect(clampPercent(130)).toBe(100);
  });

  it("uses Portuguese activity labels", () => {
    expect(activityLabel("questions")).toBe("Questões");
  });
});
