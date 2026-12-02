"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import {
  Frame,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/coss/frame";
import { StatusBadge } from "@/components/coss/status-badge";
import { LinearList, LinearRow } from "@/components/coss/linear-list";
import {
  Building2,
  Mail,
  Phone,
  MapPin,
  Edit,
  ShieldCheck,
} from "lucide-react";
import { Company } from "@/src/types/company";
import { addressTypes, formatDocument, states } from "@/lib/utils";

interface CompanyDetailsProps {
  company: Company;
  onEdit?: () => void;
}

export default function CompanyDetails({
  company,
  onEdit,
}: CompanyDetailsProps) {
  const getFullAddress = () => {
    const typeLabel =
      addressTypes.find((a) => a.value === company.address_type)?.label || "";
    const stateLabel =
      states.find((s) => s.value === company.state)?.label ||
      company.state ||
      "";

    const parts = [
      typeLabel,
      company.street,
      company.number,
      company.complement,
      company.neighborhood,
      company.cep,
      company.city,
      stateLabel,
    ]
      .filter(Boolean)
      .join(", ");
    return parts || "Endereço não informado";
  };

  const docTypeStr = company.document_type?.toString().toUpperCase() || "CNPJ";
  const isProd = company.fiscal_environment === "producao";

  return (
    <div className="space-y-5 text-foreground">
      {/* Cabeçalho da Empresa */}
      <Frame>
        <FramePanel className="p-4">
          <div className="flex items-start gap-3">
            <div className="size-10 rounded-xl bg-accent text-accent-foreground border border-primary/20 flex items-center justify-center shrink-0">
              <Building2 className="size-5" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-foreground truncate">
                  {company.name}
                </h2>
                <StatusBadge
                  tone={company.status === "active" ? "emerald" : "slate"}
                  dot
                >
                  {company.status === "active" ? "Ativa" : "Inativa"}
                </StatusBadge>
              </div>
              {company.fantasy_name && (
                <p className="text-xs text-muted-foreground truncate">
                  {company.fantasy_name}
                </p>
              )}
              <p className="text-xs font-medium text-primary tabular-nums pt-0.5">
                {docTypeStr}:{" "}
                {formatDocument(
                  company.document,
                  company.document_type?.toString() || "cnpj"
                )}
              </p>
            </div>
          </div>
        </FramePanel>
      </Frame>

      {/* Dados Fiscais & Registro */}
      <Frame>
        <FrameHeader className="py-2.5">
          <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
            Dados Fiscais & Registro
          </FrameTitle>
        </FrameHeader>
        <FramePanel className="overflow-hidden">
          <LinearList>
            <LinearRow interactive={false} className="py-2.5">
              <span className="text-xs text-muted-foreground">Código</span>
              <span className="text-xs font-semibold text-foreground tabular-nums">
                #{company.code}
              </span>
            </LinearRow>
            {company.municipal_registration && (
              <LinearRow interactive={false} className="py-2.5">
                <span className="text-xs text-muted-foreground">
                  Inscrição Municipal
                </span>
                <span className="text-xs font-medium text-foreground tabular-nums">
                  {company.municipal_registration}
                </span>
              </LinearRow>
            )}
            {company.constitution_date && (
              <LinearRow interactive={false} className="py-2.5">
                <span className="text-xs text-muted-foreground">
                  Data de Constituição
                </span>
                <span className="text-xs font-medium text-foreground tabular-nums">
                  {new Date(company.constitution_date).toLocaleDateString(
                    "pt-BR"
                  )}
                </span>
              </LinearRow>
            )}
            <LinearRow interactive={false} className="py-2.5">
              <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                <ShieldCheck className="size-3.5 text-primary" />
                Provedor & Ambiente NFS-e
              </span>
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-foreground">
                  {company.fiscal_provider === "SEFIN_NACIONAL"
                    ? "Sefin Nacional"
                    : "TINUS Olinda"}
                </span>
                <StatusBadge tone={isProd ? "sky" : "amber"}>
                  {isProd ? "Produção" : "Homologação"}
                </StatusBadge>
              </div>
            </LinearRow>
          </LinearList>
        </FramePanel>
      </Frame>

      {/* Contato Comercial */}
      <Frame>
        <FrameHeader className="py-2.5">
          <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
            Contato Comercial
          </FrameTitle>
        </FrameHeader>
        <FramePanel className="p-4 space-y-2.5 text-xs">
          <div className="flex items-center gap-2 text-foreground">
            <Mail className="size-3.5 text-primary shrink-0" />
            <span className="truncate">
              {company.email || "Sem e-mail cadastrado"}
            </span>
          </div>
          {(company.ddd || company.phone) && (
            <div className="flex items-center gap-2 text-foreground tabular-nums">
              <Phone className="size-3.5 text-primary shrink-0" />
              <span>
                ({company.ddd}) {company.phone}
              </span>
            </div>
          )}
        </FramePanel>
      </Frame>

      {/* Endereço Sede */}
      <Frame>
        <FrameHeader className="py-2.5">
          <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
            Endereço Sede
          </FrameTitle>
        </FrameHeader>
        <FramePanel className="p-4">
          <div className="flex items-start gap-2.5 text-xs text-foreground">
            <MapPin className="size-3.5 text-primary mt-0.5 shrink-0" />
            <p className="leading-relaxed">{getFullAddress()}</p>
          </div>
        </FramePanel>
      </Frame>

      {onEdit && (
        <div className="flex justify-end pt-2">
          <Button
            type="button"
            size="sm"
            onClick={onEdit}
            className="h-9 px-4 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold"
          >
            <Edit className="size-3.5 mr-1.5" />
            Editar Empresa
          </Button>
        </div>
      )}
    </div>
  );
}
