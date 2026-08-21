export interface ReviewIntervalValidation {
  values: number[];
  error: string | null;
}

export function parseReviewIntervals(input: string): ReviewIntervalValidation {
  const tokens = input.split(/[;,\s]+/).filter(Boolean);
  const values = tokens.map(Number);

  if (!tokens.length) return { values, error: "Informe pelo menos um intervalo." };
  if (tokens.length > 20) return { values, error: "Use no máximo 20 intervalos." };
  if (values.some((value) => !Number.isInteger(value) || value < 1 || value > 3650)) {
    return { values, error: "Use somente dias inteiros entre 1 e 3650." };
  }
  if (new Set(values).size !== values.length || values.some((value, index) => index > 0 && value <= values[index - 1])) {
    return { values, error: "Os intervalos precisam ser únicos e estar em ordem crescente." };
  }

  return { values, error: null };
}
