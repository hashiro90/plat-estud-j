import { describe, expect, it } from "vitest";

import { parseReviewIntervals } from "./review-intervals";

describe("parseReviewIntervals", () => {
  it("aceita espaços, vírgulas e ponto e vírgula", () => {
    expect(parseReviewIntervals("1, 7; 30 90")).toEqual({ values: [1, 7, 30, 90], error: null });
  });

  it("recusa valores fora de ordem ou repetidos", () => {
    expect(parseReviewIntervals("7, 1").error).toMatch(/ordem crescente/);
    expect(parseReviewIntervals("1, 7, 7").error).toMatch(/únicos/);
  });

  it("recusa valores que não sejam dias inteiros válidos", () => {
    expect(parseReviewIntervals("1, dois, 30").error).toMatch(/dias inteiros/);
    expect(parseReviewIntervals("0, 7").error).toMatch(/dias inteiros/);
  });

  it("exige entre um e vinte intervalos", () => {
    expect(parseReviewIntervals("").error).toMatch(/pelo menos um/);
    expect(parseReviewIntervals(Array.from({ length: 21 }, (_, index) => index + 1).join(",")).error).toMatch(/no máximo 20/);
  });
});
