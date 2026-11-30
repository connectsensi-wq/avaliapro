import { NextResponse } from "next/server";

export interface BrazilMunicipality {
  code: string; // IBGE 7 dígitos
  name: string;
  uf: string;
  searchKey: string;
}

let cachedMunicipalities: BrazilMunicipality[] | null = null;
let loadPromise: Promise<BrazilMunicipality[]> | null = null;

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

async function getAllMunicipalities(): Promise<BrazilMunicipality[]> {
  if (cachedMunicipalities && cachedMunicipalities.length > 0) {
    return cachedMunicipalities;
  }

  if (!loadPromise) {
    loadPromise = (async () => {
      const res = await fetch(
        "https://servicodados.ibge.gov.br/api/v1/localidades/municipios?orderBy=nome",
        {
          next: { revalidate: 86400 * 30 },
          signal: AbortSignal.timeout(15000),
        }
      );

      if (!res.ok) {
        throw new Error(`IBGE retornou HTTP ${res.status}`);
      }

      const raw = (await res.json()) as Array<{
        id: number;
        nome: string;
        microrregiao?: {
          mesorregiao?: {
            UF?: { sigla?: string };
          };
        };
        "regiao-imediata"?: {
          "regiao-intermediaria"?: {
            UF?: { sigla?: string };
          };
        };
      }>;

      const list: BrazilMunicipality[] = raw
        .map((m) => {
          const code = String(m.id).padStart(7, "0");
          const name = String(m.nome || "").trim();
          const uf =
            m.microrregiao?.mesorregiao?.UF?.sigla ||
            m["regiao-imediata"]?.["regiao-intermediaria"]?.UF?.sigla ||
            "";
          return {
            code,
            name,
            uf,
            searchKey: `${normalizeText(name)} ${uf.toLowerCase()} ${code}`,
          };
        })
        .filter((m) => m.name && m.uf);

      cachedMunicipalities = list;
      return list;
    })().catch((err) => {
      loadPromise = null;
      throw err;
    });
  }

  return loadPromise;
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const q = normalizeText(searchParams.get("q") || "");
    const ufFilter = (searchParams.get("uf") || "").trim().toUpperCase();
    const limit = Math.min(Number(searchParams.get("limit")) || 50, 100);

    const all = await getAllMunicipalities();

    let filtered = all;
    if (ufFilter) {
      filtered = filtered.filter((m) => m.uf === ufFilter);
    }

    if (q) {
      const tokens = q.split(/\s+/).filter(Boolean);
      filtered = filtered.filter((m) =>
        tokens.every((t) => m.searchKey.includes(t))
      );

      // Prioriza municípios que começam com o termo buscado
      filtered.sort((a, b) => {
        const aStarts = normalizeText(a.name).startsWith(q) ? 0 : 1;
        const bStarts = normalizeText(b.name).startsWith(q) ? 0 : 1;
        if (aStarts !== bStarts) return aStarts - bStarts;
        return a.name.localeCompare(b.name, "pt-BR");
      });
    }

    return NextResponse.json(
      filtered.slice(0, limit).map(({ code, name, uf }) => ({
        code,
        name,
        uf,
      }))
    );
  } catch (error) {
    console.error("GET /api/municipalities error:", error);
    return NextResponse.json(
      { error: "Erro ao consultar lista de municípios do IBGE." },
      { status: 502 }
    );
  }
}
