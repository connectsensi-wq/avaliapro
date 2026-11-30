import { AddressType, State, Status, DocumentType } from "@/lib/generated/prisma";
import { Invoice } from "./invoice";
import { AccountsReceivable } from "./payment";

export interface ClientContact {
  id: string;
  clientId: string;
  name: string;
  phone?: string | null;
  email?: string | null;
}

export interface Client {
  id: string;
  companyId: string;
  code: string;
  document: string;
  document_type: DocumentType;
  name: string;
  fantasy_name?: string | null;
  address_type?: AddressType | null;
  street?: string | null;
  number?: string | null;
  complement?: string | null;
  neighborhood?: string | null;
  city?: string | null;
  cep?: string | null;
  state?: State | null;
  municipality_code?: string | null;
  ddd?: string | null;
  phone?: string | null;
  email?: string | null;
  state_registration?: string | null;
  municipal_registration?: string | null;
  is_simple_national_optant: boolean;

  // Retenções tributárias do tomador
  iss_retained?: boolean;
  iss_retained_rate?: number;
  retain_irrf?: boolean;
  irrf_rate?: number;
  retain_csll?: boolean;
  csll_rate?: number;
  retain_cofins?: boolean;
  cofins_rate?: number;
  retain_pis?: boolean;
  pis_rate?: number;
  retain_inss?: boolean;
  inss_rate?: number;

  status: Status;

  contacts?: ClientContact[];
  invoices?: Invoice[];
  accounts_receivable?: AccountsReceivable[];
}
