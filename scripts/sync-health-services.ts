import db from "../lib/db";

interface ServiceSyncSpec {
  legacyCode?: number;
  code: number;
  c_trib_nac: string;
  description: string;
  c_nbs: string;
  cnae: string;
}

const DEFAULT_FISCAL_FIELDS = {
  c_trib_mun: "000",
  default_iss_rate: 2,
  default_iss_retained: false,
  trib_issqn: 1,
  tp_imunidade: null,
  c_pais_result: null,
  exig_susp_type: null,
  exig_susp_process: null,
  bm_code: null,
  bm_red_bc: null,
  bm_red_pct: null,
  pis_cofins_cst: "01",
  pis_rate: 0.65,
  cofins_rate: 3,
  c_ind_op: "030101",
  cst_ibs_cbs: "200",
  c_class_trib: "200029",
  tot_trib_mode: 1,
  tot_trib_fed: 13,
  tot_trib_est: 0,
  tot_trib_mun: 2,
  tot_trib_sn: null,
};

const SERVICE_SPECS: ServiceSyncSpec[] = [
  // 04.01 (desmembrado de 401: Medicina e biomedicina)
  {
    legacyCode: 401,
    code: 40101,
    c_trib_nac: "040101",
    description: "Medicina",
    c_nbs: "123012200",
    cnae: "8630503",
  },
  {
    code: 40102,
    c_trib_nac: "040102",
    description: "Biomedicina",
    c_nbs: "123012200",
    cnae: "8630503",
  },

  // 04.02 (desmembrado de 402)
  {
    legacyCode: 402,
    code: 40201,
    c_trib_nac: "040201",
    description: "Análises Clínicas",
    c_nbs: "123019300",
    cnae: "8640202",
  },
  {
    code: 40202,
    c_trib_nac: "040202",
    description: "Patologia e congêneres",
    c_nbs: "123019300",
    cnae: "8640201",
  },
  {
    code: 40203,
    c_trib_nac: "040203",
    description: "Eletricidade Médica",
    c_nbs: "123019300",
    cnae: "8640299",
  },
  {
    code: 40204,
    c_trib_nac: "040204",
    description: "Radioterapia",
    c_nbs: "123019300",
    cnae: "8640210",
  },
  {
    code: 40205,
    c_trib_nac: "040205",
    description:
      "Ultrassonografia, ressonância magnética, radiologia, tomografia e congêneres",
    c_nbs: "123019300",
    cnae: "8640205",
  },

  // 04.03 (desmembrado de 403)
  {
    legacyCode: 403,
    code: 40301,
    c_trib_nac: "040301",
    description: "Hospital e congêneres",
    c_nbs: "123011100",
    cnae: "8610101",
  },
  {
    code: 40302,
    c_trib_nac: "040302",
    description: "Laboratórios e congêneres",
    c_nbs: "123019300",
    cnae: "8640202",
  },
  {
    code: 40303,
    c_trib_nac: "040303",
    description:
      "Clínicas, sanatórios, manicômios, casa de saúde, prontos-socorros, ambulatórios e congêneres",
    c_nbs: "123012100",
    cnae: "8630503",
  },

  // 04.04
  {
    legacyCode: 404,
    code: 40401,
    c_trib_nac: "040401",
    description: "Instrumentação cirúrgica",
    c_nbs: "123011100",
    cnae: "8650099",
  },

  // 04.08 (desmembrado de 408: Terapia ocupacional, fisioterapia e fonoaudiologia)
  {
    legacyCode: 408,
    code: 40801,
    c_trib_nac: "040801",
    description: "Terapia ocupacional",
    c_nbs: "123019200",
    cnae: "8650005",
  },
  {
    code: 40802,
    c_trib_nac: "040802",
    description: "Fisioterapia",
    c_nbs: "123019200",
    cnae: "8650004",
  },
  {
    code: 40803,
    c_trib_nac: "040803",
    description: "Fonoaudiologia",
    c_nbs: "123019900",
    cnae: "8650006",
  },

  // 04.09
  {
    legacyCode: 409,
    code: 40901,
    c_trib_nac: "040901",
    description:
      "Terapias de qualquer espécie destinadas ao tratamento físico, orgânico e mental",
    c_nbs: "123019900",
    cnae: "8650099",
  },

  // 04.10
  {
    legacyCode: 410,
    code: 41001,
    c_trib_nac: "041001",
    description: "Nutrição",
    c_nbs: "123019900",
    cnae: "8650002",
  },

  // 04.12
  {
    legacyCode: 412,
    code: 41201,
    c_trib_nac: "041201",
    description: "Odontologia",
    c_nbs: "123012300",
    cnae: "8630504",
  },

  // 04.13
  {
    legacyCode: 413,
    code: 41301,
    c_trib_nac: "041301",
    description: "Ortóptica",
    c_nbs: "123019900",
    cnae: "8650099",
  },

  // 04.15
  {
    legacyCode: 415,
    code: 41501,
    c_trib_nac: "041501",
    description: "Psicanálise",
    c_nbs: "123012200",
    cnae: "8650003",
  },

  // 04.16
  {
    legacyCode: 416,
    code: 41601,
    c_trib_nac: "041601",
    description: "Psicologia",
    c_nbs: "123019800",
    cnae: "8650003",
  },
];

async function main() {
  let updatedCount = 0;
  let createdCount = 0;

  for (const spec of SERVICE_SPECS) {
    const existing =
      (await db.service.findFirst({
        where: {
          OR: [
            { code: spec.code },
            { c_trib_nac: spec.c_trib_nac },
            ...(spec.legacyCode ? [{ code: spec.legacyCode }] : []),
          ],
        },
      })) || null;

    const data = {
      ...DEFAULT_FISCAL_FIELDS,
      code: spec.code,
      c_trib_nac: spec.c_trib_nac,
      description: spec.description,
      c_nbs: spec.c_nbs,
      cnae: spec.cnae,
      updated_by: "Sistema (Sincronização Fiscal Saúde)",
    };

    if (existing) {
      await db.service.update({
        where: { id: existing.id },
        data,
      });
      updatedCount += 1;
      console.log(
        `[UPDATED] id=${existing.id} ${existing.code} -> ${spec.code} | cTribNac=${spec.c_trib_nac} | NBS=${spec.c_nbs} | ${spec.description}`
      );
    } else {
      const created = await db.service.create({
        data: {
          ...data,
          created_by: "Sistema (Sincronização Fiscal Saúde)",
        },
      });
      createdCount += 1;
      console.log(
        `[CREATED] id=${created.id} code=${spec.code} | cTribNac=${spec.c_trib_nac} | NBS=${spec.c_nbs} | ${spec.description}`
      );
    }
  }

  console.log(
    `\nConcluído! Atualizados: ${updatedCount} | Criados (desmembrados): ${createdCount}`
  );
}

main()
  .catch((err) => {
    console.error("Erro na sincronização:", err);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
