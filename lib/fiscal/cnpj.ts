/**
 * Validacao e normalizacao de CPF e CNPJ (Numerico e Alfanumerico - RFB / NT 009).
 * Regra oficial RFB para CNPJ alfanumerico:
 * - 12 primeiras posicoes: [0-9A-Z] (exceto I, O, U, Q, F em emissoes futuras, mas algoritmo usa ASCII - 48)
 * - 2 ultimas posicoes (DVs): sempre numericas [0-9]
 * - Calculo modulo 11: cada caractere tem valor = charCodeAt(0) - 48
 */

export function normalizeDocument(input: string): string {
  return input.toUpperCase().replace(/[^0-9A-Z]/g, "");
}

export function extractCnpjRoot(cnpj: string): string {
  const clean = normalizeDocument(cnpj);
  if (clean.length !== 14) {
    throw new Error("CNPJ deve conter exatamente 14 caracteres alfanumericos");
  }
  return clean.slice(0, 8);
}

export function isValidCnpj(raw: string): boolean {
  const clean = normalizeDocument(raw);
  if (!/^[0-9A-Z]{12}[0-9]{2}$/.test(clean)) return false;
  if (/^([0-9A-Z])\1{13}$/.test(clean)) return false;

  const calcDigit = (base: string, weights: number[]): number => {
    let sum = 0;
    for (let i = 0; i < weights.length; i++) {
      const value = base.charCodeAt(i) - 48;
      sum += value * weights[i];
    }
    const mod = sum % 11;
    return mod < 2 ? 0 : 11 - mod;
  };

  const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const w2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

  const d1 = calcDigit(clean.slice(0, 12), w1);
  const d2 = calcDigit(clean.slice(0, 12) + String(d1), w2);

  return clean.endsWith(`${d1}${d2}`);
}

export function isValidCpf(raw: string): boolean {
  const clean = raw.replace(/\D/g, "");
  if (!/^\d{11}$/.test(clean)) return false;
  if (/^(\d)\1{10}$/.test(clean)) return false;

  const calc = (slice: string, factorStart: number): number => {
    let sum = 0;
    for (let i = 0; i < slice.length; i++) {
      sum += Number(slice[i]) * (factorStart - i);
    }
    const rem = (sum * 10) % 11;
    return rem === 10 ? 0 : rem;
  };

  const d1 = calc(clean.slice(0, 9), 10);
  const d2 = calc(clean.slice(0, 10), 11);

  return Number(clean[9]) === d1 && Number(clean[10]) === d2;
}

export function formatCnpj(raw: string): string {
  const clean = normalizeDocument(raw);
  if (clean.length !== 14) return raw;
  return `${clean.slice(0, 2)}.${clean.slice(2, 5)}.${clean.slice(5, 8)}/${clean.slice(8, 12)}-${clean.slice(12)}`;
}
