import { InvoiceStatus, OperationNature, YesNo } from "./enums";
import { AccountsPayable, AccountsReceivable } from "./payment";
import { Client } from "./client";
import { FiscalEnvironment, FiscalProvider } from "./company";

export type FiscalStatus =
  | "draft"
  | "processing"
  | "authorized"
  | "rejected"
  | "cancelled";

export interface Invoice {
  id: string;
  companyId: string;
  client_id: string;
  invoice_number: string;
  issue_date: string;
  competence_date?: string | null;
  tax_retained: boolean;
  operation_nature: OperationNature;
  service_code: string;
  service_description?: string;
  service_location: string;
  service_municipality_code?: string | null;
  service_municipality_name?: string | null;
  is_substitute: YesNo;
  substitute_number?: string;
  from_rps: YesNo;
  rps_number?: string;
  rps_date?: string;
  base_amount: number;
  tax_rate: number;
  iss_amount: number;
  total_amount: number;
  total_retentions: number;
  observations?: string;
  complementary_info?: string | null;
  status: InvoiceStatus;
  locked: boolean;

  // Campos fiscais NFS-e (null para notas historicas/legadas)
  fiscal_status?: FiscalStatus | null;
  fiscal_provider?: FiscalProvider | null;
  fiscal_environment?: FiscalEnvironment | null;
  access_key?: string | null;
  nfse_number?: string | null;
  verification_code?: string | null;
  rps_series?: string | null;
  protocol?: string | null;
  rejection_code?: string | null;
  rejection_message?: string | null;
  has_nfse_xml?: boolean;
  cancellation_code?: string | null;
  cancellation_reason?: string | null;
  emitted_at?: string | null;
  cancelled_at?: string | null;

  // Flag transitória enviada no POST/PUT pelo InvoiceForm
  emit_nfse?: boolean;

  service_items?: InvoiceServiceItem[];
  retentions?: Retentions;
  accounts_receivable?: AccountsReceivable;
  accounts_payable?: AccountsPayable[];
  client?: Client;
  client_name?: string;
}

export interface InvoiceServiceItem {
  id: string;
  invoice_id?: string;
  professional_id: string;
  professional_name?: string;
  service_value: number;
  description: string;
  sequence?: number;
}

export interface Retentions {
  id?: string;
  invoice_id?: string;
  inss_percentage: number;
  inss: number;
  irpj_percentage: number;
  irpj: number;
  csll_percentage: number;
  csll: number;
  cofins_percentage: number;
  cofins: number;
  pis_pasep_percentage: number;
  pis_pasep: number;
  other_retentions_percentage: number;
  other_retentions: number;
}
