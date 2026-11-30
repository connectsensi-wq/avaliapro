import { Client } from "./client";
import { AddressType, State, Status } from "./enums";
import { Invoice } from "./invoice";
import { AccountsPayable, AccountsReceivable } from "./payment";
import { Professional } from "./professional";

export type FiscalProvider = "TINUS_OLINDA" | "SEFIN_NACIONAL";
export type FiscalEnvironment = "homologacao" | "producao";

export interface CompanyCertificateSummary {
  id: string;
  companyId: string;
  label?: string | null;
  subject_cn: string;
  cnpj_cert?: string | null;
  serial_number: string;
  issuer?: string | null;
  valid_from: string;
  valid_to: string;
  is_active: boolean;
  created_at?: string;
}

export interface Company {
  id: string;
  code: string;
  document: string;
  document_type: string;
  name: string;
  fantasy_name?: string;
  address_type?: AddressType;
  street?: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  cep?: string;
  state?: State;
  ddd?: string;
  phone?: string;
  email?: string;
  municipal_registration?: string;
  municipality_code?: string | null;
  fiscal_provider?: FiscalProvider;
  fiscal_environment?: FiscalEnvironment;
  simples_optant?: boolean;
  simples_regime?: number | null;
  special_tax_regime?: number | null;
  cnae?: string | null;
  rps_series?: string;
  last_rps_number?: number;
  enable_ibs_cbs?: boolean;
  constitution_date?: Date;
  status: Status;

  certificates?: CompanyCertificateSummary[];
  professionals?: Professional[];
  clients?: Client[];
  invoices?: Invoice[];
  accounts_receivable?: AccountsReceivable[];
  accounts_payable?: AccountsPayable[];
}
