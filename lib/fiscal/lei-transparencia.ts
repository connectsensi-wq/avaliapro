const round2 = (v: number): number =>
  Math.round((Number(v) + Number.EPSILON) * 100) / 100;

function fmtBrl(value: number): string {
  return round2(value).toFixed(2).replace(".", ",");
}

function fmtPct(value: number): string {
  const rounded = round2(value);
  return Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(2).replace(".", ",");
}

export interface LeiTransparenciaInput {
  mode: number; // 1=Monetário (da NFS-e), 2=Percentuais, 3=Simples Nacional %, 4=Não informar
  serviceValue: number;
  // Valores da própria NFS-e (usados no modo 1)
  nfseFederalTotal: number; // IRRF + CSLL + COFINS + PIS + INSS
  nfseEstadualTotal?: number;
  nfseMunicipalTotal: number; // ISS
  // Percentuais cadastrados no Serviço (usados nos modos 2 e 3)
  pctFederal?: number | null;
  pctEstadual?: number | null;
  pctMunicipal?: number | null;
  pctSn?: number | null;
}

export interface LeiTransparenciaResult {
  text: string | null;
  totalMonetary: number | undefined;
  vFed: number;
  vEst: number;
  vMun: number;
}

export function buildLeiTransparencia(
  input: LeiTransparenciaInput
): LeiTransparenciaResult {
  const mode = input.mode ?? 4;

  if (mode === 1) {
    const vFed = round2(input.nfseFederalTotal || 0);
    const vEst = round2(input.nfseEstadualTotal || 0);
    const vMun = round2(input.nfseMunicipalTotal || 0);
    const totalMonetary = round2(vFed + vEst + vMun);
    return {
      text: `Totais aproximados dos Tributos cfe. Lei n° 12.741/2012: Federais: R$${fmtBrl(vFed)}; Estaduais: R$${fmtBrl(vEst)}; Municipais: R$${fmtBrl(vMun)}`,
      totalMonetary: totalMonetary > 0 ? totalMonetary : undefined,
      vFed,
      vEst,
      vMun,
    };
  }

  if (mode === 2) {
    const pFed = round2(input.pctFederal ?? 0);
    const pEst = round2(input.pctEstadual ?? 0);
    const pMun = round2(input.pctMunicipal ?? 0);
    const vFed = round2((input.serviceValue * pFed) / 100);
    const vEst = round2((input.serviceValue * pEst) / 100);
    const vMun = round2((input.serviceValue * pMun) / 100);
    const totalMonetary = round2(vFed + vEst + vMun);
    return {
      text: `Totais aproximados dos Tributos cfe. Lei n° 12.741/2012: Federais: ${fmtPct(pFed)}%; Estaduais: ${fmtPct(pEst)}%; Municipais: ${fmtPct(pMun)}%`,
      totalMonetary: totalMonetary > 0 ? totalMonetary : undefined,
      vFed,
      vEst,
      vMun,
    };
  }

  if (mode === 3) {
    const pSn = round2(input.pctSn ?? 0);
    const totalMonetary = round2((input.serviceValue * pSn) / 100);
    return {
      text: `Totais aproximados dos Tributos cfe. Lei n° 12.741/2012: Simples Nacional: ${fmtPct(pSn)}%`,
      totalMonetary: totalMonetary > 0 ? totalMonetary : undefined,
      vFed: 0,
      vEst: 0,
      vMun: totalMonetary,
    };
  }

  return {
    text: null,
    totalMonetary: undefined,
    vFed: 0,
    vEst: 0,
    vMun: 0,
  };
}
