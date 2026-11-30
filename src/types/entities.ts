// =============================
// MODELS

export interface Specialty {
  id: string;
  name: string;
  description?: string;
}

export interface Service {
  id: string;
  code: number;
  description: string;

  // Códigos Fiscais
  c_trib_nac?: string | null;
  c_trib_mun?: string | null;
  c_nbs?: string | null;
  cnae?: string | null;
  default_iss_rate?: number | null;
  default_iss_retained?: boolean;

  // Tributação Municipal (ISSQN)
  trib_issqn?: number;
  tp_imunidade?: number | null;
  c_pais_result?: string | null;
  exig_susp_type?: number | null;
  exig_susp_process?: string | null;
  bm_code?: string | null;
  bm_red_bc?: number | null;
  bm_red_pct?: number | null;

  // Tributação Federal e IBS/CBS (RTC)
  pis_cofins_cst?: string | null;
  pis_rate?: number | null;
  cofins_rate?: number | null;
  c_ind_op?: string | null;
  cst_ibs_cbs?: string | null;
  c_class_trib?: string | null;

  // Valor Aproximado dos Tributos (Lei 12.741/2012)
  tot_trib_mode?: number;
  tot_trib_fed?: number | null;
  tot_trib_est?: number | null;
  tot_trib_mun?: number | null;
  tot_trib_sn?: number | null;
}
