/**
 * Catálogo oficial de Tributação Nacional (Anexo B — Grupo 04 Saúde)
 * e códigos NBS correlacionados, compatível simultaneamente com:
 *
 * - Emissor Nacional (SEFIN Nacional / DPS):
 *     cTribNac = 6 dígitos (ex: "040101")
 *     cNBS     = 9 dígitos (ex: "123012200")
 *
 * - Portal / Webservice TINUS (ABRASF 2.03):
 *     Exibição no portal = 9 dígitos com sufixo "000" (ex: "040101000")
 *     ItemListaServico   = LC 116 XX.XX derivado dos 4 primeiros dígitos (ex: "04.01")
 *     CodigoNbs          = 9 dígitos (ex: "123012200")
 */

export interface NbsCatalogEntry {
  code: string; // 9 dígitos
  description: string;
}

export interface HealthTaxCatalogEntry {
  /** Código de Tributação Nacional — 6 dígitos (padrão Emissor Nacional / DPS) */
  cTribNac: string;
  /** Código exibido no portal TINUS — 9 dígitos (cTribNac + "000") */
  tinusCode: string;
  /** Item da Lista de Serviços LC 116 — formato XX.XX */
  lc116: string;
  /** Sugestão de código numérico interno (sem colisão entre subitens do mesmo LC 116) */
  suggestedCode: number;
  /** Descrição oficial do serviço */
  description: string;
  /** Lista de códigos NBS (9 dígitos) permitidos/correlacionados para esta Tributação Nacional */
  allowedNbs: string[];
}

export const NBS_CATALOG: Record<string, NbsCatalogEntry> = {
  "123011100": {
    code: "123011100",
    description: "Serviços de internação hospitalar, incluindo cirúrgicos e obstétricos",
  },
  "123011200": {
    code: "123011200",
    description: "Serviços hospitalares de emergência e pronto-socorro",
  },
  "123011300": {
    code: "123011300",
    description: "Serviços hospitalares ambulatoriais",
  },
  "123011400": {
    code: "123011400",
    description: "Serviços hospitalares psiquiátricos",
  },
  "123011500": {
    code: "123011500",
    description: "Serviços hospitalares de reabilitação",
  },
  "123011900": {
    code: "123011900",
    description: "Outros serviços hospitalares não classificados anteriormente",
  },
  "123012100": {
    code: "123012100",
    description: "Serviços de clínica médica e consultas de clínica geral",
  },
  "123012200": {
    code: "123012200",
    description: "Serviços médicos especializados",
  },
  "123012300": {
    code: "123012300",
    description: "Serviços odontológicos",
  },
  "123019200": {
    code: "123019200",
    description: "Serviços de fisioterapia e terapia ocupacional",
  },
  "123019300": {
    code: "123019300",
    description: "Serviços de análises clínicas, patologia e diagnóstico por imagem",
  },
  "123019400": {
    code: "123019400",
    description: "Serviços de bancos de sangue, órgãos, tecidos e exames complementares",
  },
  "123019800": {
    code: "123019800",
    description: "Serviços de psicologia",
  },
  "123019900": {
    code: "123019900",
    description: "Outros serviços de saúde humana não classificados anteriormente",
  },
};

export const HEALTH_TAX_CATALOG: HealthTaxCatalogEntry[] = [
  {
    cTribNac: "040101",
    tinusCode: "040101000",
    lc116: "04.01",
    suggestedCode: 40101,
    description: "Medicina",
    allowedNbs: ["123012200"],
  },
  {
    cTribNac: "040102",
    tinusCode: "040102000",
    lc116: "04.01",
    suggestedCode: 40102,
    description: "Biomedicina",
    allowedNbs: ["123012200"],
  },
  {
    cTribNac: "040201",
    tinusCode: "040201000",
    lc116: "04.02",
    suggestedCode: 40201,
    description: "Análises Clínicas",
    allowedNbs: ["123019300", "123019400"],
  },
  {
    cTribNac: "040202",
    tinusCode: "040202000",
    lc116: "04.02",
    suggestedCode: 40202,
    description: "Patologia e congêneres",
    allowedNbs: ["123019300", "123019400"],
  },
  {
    cTribNac: "040203",
    tinusCode: "040203000",
    lc116: "04.02",
    suggestedCode: 40203,
    description: "Eletricidade Médica",
    allowedNbs: ["123019300", "123019400"],
  },
  {
    cTribNac: "040204",
    tinusCode: "040204000",
    lc116: "04.02",
    suggestedCode: 40204,
    description: "Radioterapia",
    allowedNbs: ["123019300", "123019400"],
  },
  {
    cTribNac: "040205",
    tinusCode: "040205000",
    lc116: "04.02",
    suggestedCode: 40205,
    description:
      "Ultrassonografia, ressonância magnética, radiologia, tomografia e congêneres",
    allowedNbs: ["123019300", "123019400"],
  },
  {
    cTribNac: "040301",
    tinusCode: "040301000",
    lc116: "04.03",
    suggestedCode: 40301,
    description: "Hospital e congêneres",
    allowedNbs: [
      "123011100",
      "123011200",
      "123011300",
      "123011400",
      "123011500",
      "123011900",
      "123012100",
      "123019300",
    ],
  },
  {
    cTribNac: "040302",
    tinusCode: "040302000",
    lc116: "04.03",
    suggestedCode: 40302,
    description: "Laboratórios e congêneres",
    allowedNbs: [
      "123011100",
      "123011200",
      "123011300",
      "123011400",
      "123011500",
      "123011900",
      "123012100",
      "123019300",
    ],
  },
  {
    cTribNac: "040303",
    tinusCode: "040303000",
    lc116: "04.03",
    suggestedCode: 40303,
    description:
      "Clínicas, sanatórios, manicômios, casa de saúde, prontos-socorros, ambulatórios e congêneres",
    allowedNbs: [
      "123011100",
      "123011200",
      "123011300",
      "123011400",
      "123011500",
      "123011900",
      "123012100",
      "123019300",
    ],
  },
  {
    cTribNac: "040401",
    tinusCode: "040401000",
    lc116: "04.04",
    suggestedCode: 40401,
    description: "Instrumentação cirúrgica",
    allowedNbs: ["123011100"],
  },
  {
    cTribNac: "040801",
    tinusCode: "040801000",
    lc116: "04.08",
    suggestedCode: 40801,
    description: "Terapia ocupacional",
    allowedNbs: ["123019200", "123019900"],
  },
  {
    cTribNac: "040802",
    tinusCode: "040802000",
    lc116: "04.08",
    suggestedCode: 40802,
    description: "Fisioterapia",
    allowedNbs: ["123019200", "123019900"],
  },
  {
    cTribNac: "040803",
    tinusCode: "040803000",
    lc116: "04.08",
    suggestedCode: 40803,
    description: "Fonoaudiologia",
    allowedNbs: ["123019900", "123019200"],
  },
  {
    cTribNac: "040901",
    tinusCode: "040901000",
    lc116: "04.09",
    suggestedCode: 40901,
    description:
      "Terapias de qualquer espécie destinadas ao tratamento físico, orgânico e mental",
    allowedNbs: ["123019900"],
  },
  {
    cTribNac: "041001",
    tinusCode: "041001000",
    lc116: "04.10",
    suggestedCode: 41001,
    description: "Nutrição",
    allowedNbs: ["123019900"],
  },
  {
    cTribNac: "041201",
    tinusCode: "041201000",
    lc116: "04.12",
    suggestedCode: 41201,
    description: "Odontologia",
    allowedNbs: ["123012300"],
  },
  {
    cTribNac: "041301",
    tinusCode: "041301000",
    lc116: "04.13",
    suggestedCode: 41301,
    description: "Ortóptica",
    allowedNbs: ["123019900"],
  },
  {
    cTribNac: "041501",
    tinusCode: "041501000",
    lc116: "04.15",
    suggestedCode: 41501,
    description: "Psicanálise",
    allowedNbs: ["123012200"],
  },
  {
    cTribNac: "041601",
    tinusCode: "041601000",
    lc116: "04.16",
    suggestedCode: 41601,
    description: "Psicologia",
    allowedNbs: ["123019800"],
  },
];

/**
 * Normaliza um código de Tributação Nacional para 6 dígitos (Emissor Nacional).
 * Aceita 6 dígitos ("040101") ou formato TINUS de 9 dígitos ("040101000").
 */
export function normalizeCTribNac(raw?: string | null): string {
  const digits = (raw || "").replace(/\D/g, "");
  if (digits.length === 9 && digits.endsWith("000")) {
    return digits.slice(0, 6);
  }
  return digits.slice(0, 6);
}

/**
 * Encontra a entrada do catálogo de saúde a partir do cTribNac (6 ou 9 dígitos).
 */
export function findHealthTaxEntry(
  cTribNac?: string | null
): HealthTaxCatalogEntry | undefined {
  const normalized = normalizeCTribNac(cTribNac);
  if (!normalized) return undefined;
  return HEALTH_TAX_CATALOG.find((item) => item.cTribNac === normalized);
}

/**
 * Retorna os objetos NBS permitidos para um cTribNac do catálogo.
 */
export function getAllowedNbsForTaxCode(
  cTribNac?: string | null
): NbsCatalogEntry[] {
  const entry = findHealthTaxEntry(cTribNac);
  if (!entry) return [];
  return entry.allowedNbs.map(
    (code) =>
      NBS_CATALOG[code] || {
        code,
        description: `NBS ${code}`,
      }
  );
}

/**
 * Verifica se a combinação (cTribNac, cNbs) está compatível com o catálogo de saúde.
 * Retorna "compatible", "incompatible" (quando cTribNac está no catálogo mas cNbs não está na lista)
 * ou "custom" (quando cTribNac não faz parte do catálogo de saúde).
 */
export function validateHealthNbsCompatibility(
  cTribNac?: string | null,
  cNbs?: string | null
): "compatible" | "incompatible" | "custom" {
  const entry = findHealthTaxEntry(cTribNac);
  if (!entry) return "custom";
  const cleanNbs = (cNbs || "").replace(/\D/g, "");
  if (!cleanNbs) return "incompatible";
  return entry.allowedNbs.includes(cleanNbs) ? "compatible" : "incompatible";
}
