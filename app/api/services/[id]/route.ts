import { NextResponse } from "next/server";
import db from "@/lib/db";
import { getClerkUserName, getBRTDate } from "@/lib/get-user-name";

const toNullableFloat = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const toNullableInt = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = parseInt(String(v), 10);
  return Number.isFinite(n) ? n : null;
};

const toNullableStr = (v: unknown): string | null => {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s.length > 0 ? s : null;
};

export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await req.json();
  const userName = await getClerkUserName();
  const now = getBRTDate();

  const service = await db.service.update({
    where: { id },
    data: {
      code: Number(body.code),
      description: body.description,
      c_trib_nac: toNullableStr(body.c_trib_nac),
      c_trib_mun: toNullableStr(body.c_trib_mun),
      c_nbs: toNullableStr(body.c_nbs),
      cnae: toNullableStr(body.cnae),
      default_iss_rate: toNullableFloat(body.default_iss_rate),
      default_iss_retained: Boolean(body.default_iss_retained),
      trib_issqn: toNullableInt(body.trib_issqn) ?? 1,
      tp_imunidade: toNullableInt(body.tp_imunidade),
      c_pais_result: toNullableStr(body.c_pais_result),
      exig_susp_type: toNullableInt(body.exig_susp_type),
      exig_susp_process: toNullableStr(body.exig_susp_process),
      bm_code: toNullableStr(body.bm_code),
      bm_red_bc: toNullableFloat(body.bm_red_bc),
      bm_red_pct: toNullableFloat(body.bm_red_pct),
      pis_cofins_cst: toNullableStr(body.pis_cofins_cst),
      pis_rate: toNullableFloat(body.pis_rate),
      cofins_rate: toNullableFloat(body.cofins_rate),
      c_ind_op: toNullableStr(body.c_ind_op),
      cst_ibs_cbs: toNullableStr(body.cst_ibs_cbs),
      c_class_trib: toNullableStr(body.c_class_trib),
      tot_trib_mode: toNullableInt(body.tot_trib_mode) ?? 4,
      tot_trib_fed: toNullableFloat(body.tot_trib_fed),
      tot_trib_est: toNullableFloat(body.tot_trib_est),
      tot_trib_mun: toNullableFloat(body.tot_trib_mun),
      tot_trib_sn: toNullableFloat(body.tot_trib_sn),
      updated_at: now,
      ...(userName ? { updated_by: userName } : {}),
    },
  });

  return NextResponse.json(service);
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  await db.service.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
