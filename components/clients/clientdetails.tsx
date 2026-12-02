"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { Users, MapPin, Edit, CheckCircle2 } from "lucide-react";
import {
  Frame,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/coss/frame";
import { StatusBadge } from "@/components/coss/status-badge";
import { LinearList, LinearRow } from "@/components/coss/linear-list";
import { Client } from "@/src/types/client";
import { formatDocument, formatPhone } from "@/lib/utils";

interface ClientDetailsProps {
  client: Client;
  onEdit?: () => void;
}

export default function ClientDetails({ client, onEdit }: ClientDetailsProps) {
  const getFullAddress = () => {
    const type = client.address_type ?? "";
    const parts = [
      type ? type.charAt(0).toUpperCase() + type.slice(1) : "",
      client.street,
      client.number,
      client.complement,
      client.neighborhood,
      client.cep,
      client.city,
      client.state,
    ]
      .filter(Boolean)
      .join(", ");
    return parts || "Endereço não informado";
  };

  const activeRetentions = [
    client.iss_retained && {
      label: "ISS Retido",
      rate: `${client.iss_retained_rate ?? 5}%`,
    },
    client.retain_irrf && {
      label: "IRRF / IRPJ",
      rate: `${client.irrf_rate ?? 1.5}%`,
    },
    client.retain_csll && {
      label: "CSLL",
      rate: `${client.csll_rate ?? 1}%`,
    },
    client.retain_cofins && {
      label: "COFINS",
      rate: `${client.cofins_rate ?? 3}%`,
    },
    client.retain_pis && {
      label: "PIS / PASEP",
      rate: `${client.pis_rate ?? 0.65}%`,
    },
    client.retain_inss && {
      label: "INSS",
      rate: `${client.inss_rate ?? 0}%`,
    },
  ].filter(Boolean) as { label: string; rate: string }[];

  return (
    <div className="space-y-5">
      {/* Cabeçalho */}
      <Frame>
        <FramePanel className="p-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="size-10 rounded-lg bg-accent text-accent-foreground border border-primary/20 flex items-center justify-center shrink-0">
              <Users className="size-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-foreground truncate">
                  {client.name}
                </h3>
                <StatusBadge
                  tone={client.status === "active" ? "emerald" : "slate"}
                  dot
                >
                  {client.status === "active" ? "Ativo" : "Inativo"}
                </StatusBadge>
              </div>
              {client.fantasy_name && (
                <p className="text-xs text-muted-foreground truncate">
                  {client.fantasy_name}
                </p>
              )}
              <p className="text-xs font-medium text-primary tabular-nums">
                {(client.document_type || "cnpj").toUpperCase()}:{" "}
                {formatDocument(client.document, client.document_type)}
              </p>
            </div>
          </div>

          {onEdit && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onEdit}
              className="h-8 px-2.5 rounded-lg text-xs shrink-0"
            >
              <Edit className="size-3.5 mr-1.5 text-primary" />
              Editar
            </Button>
          )}
        </FramePanel>
      </Frame>

      {/* Informações Fiscais */}
      <Frame>
        <FrameHeader className="py-2.5">
          <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
            Informações Fiscais
          </FrameTitle>
          {client.is_simple_national_optant && (
            <StatusBadge tone="emerald">
              <CheckCircle2 className="size-3 mr-1" />
              Simples Nacional
            </StatusBadge>
          )}
        </FrameHeader>
        <FramePanel className="overflow-hidden">
          <LinearList>
            <LinearRow interactive={false} className="py-2.5">
              <span className="text-xs text-muted-foreground">Código</span>
              <span className="text-xs font-semibold text-foreground tabular-nums">
                #{client.code}
              </span>
            </LinearRow>
            {client.state_registration && (
              <LinearRow interactive={false} className="py-2.5">
                <span className="text-xs text-muted-foreground">
                  Inscrição Estadual
                </span>
                <span className="text-xs font-medium text-foreground tabular-nums">
                  {client.state_registration}
                </span>
              </LinearRow>
            )}
            {client.municipal_registration && (
              <LinearRow interactive={false} className="py-2.5">
                <span className="text-xs text-muted-foreground">
                  Inscrição Municipal
                </span>
                <span className="text-xs font-medium text-foreground tabular-nums">
                  {client.municipal_registration}
                </span>
              </LinearRow>
            )}
            {client.municipality_code && (
              <LinearRow interactive={false} className="py-2.5">
                <span className="text-xs text-muted-foreground">
                  Código IBGE Município
                </span>
                <span className="text-xs font-medium text-foreground tabular-nums">
                  {client.municipality_code}
                </span>
              </LinearRow>
            )}
          </LinearList>
        </FramePanel>
      </Frame>

      {/* Retenções Tributárias Configuradas */}
      <Frame>
        <FrameHeader className="py-2.5">
          <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
            Retenções Tributárias do Tomador
          </FrameTitle>
        </FrameHeader>
        <FramePanel className="p-4">
          {activeRetentions.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {activeRetentions.map((ret) => (
                <StatusBadge
                  key={ret.label}
                  tone="slate"
                  className="tabular-nums"
                >
                  {ret.label}: {ret.rate}
                </StatusBadge>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Nenhuma retenção tributária configurada para este tomador.
            </p>
          )}
        </FramePanel>
      </Frame>

      {/* Contato Principal */}
      <Frame>
        <FrameHeader className="py-2.5">
          <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
            Contato Principal
          </FrameTitle>
        </FrameHeader>
        <FramePanel className="overflow-hidden">
          <LinearList>
            <LinearRow interactive={false} className="py-2.5">
              <span className="text-xs text-muted-foreground">E-mail</span>
              <span
                className="text-xs font-medium text-foreground truncate max-w-[260px]"
                title={client.email || undefined}
              >
                {client.email || "Sem e-mail cadastrado"}
              </span>
            </LinearRow>
            <LinearRow interactive={false} className="py-2.5">
              <span className="text-xs text-muted-foreground">Telefone</span>
              <span className="text-xs font-medium text-foreground tabular-nums">
                {client.ddd || client.phone
                  ? `(${client.ddd || ""}) ${client.phone || ""}`.trim()
                  : "Sem telefone cadastrado"}
              </span>
            </LinearRow>
          </LinearList>
        </FramePanel>
      </Frame>

      {/* Contatos Adicionais */}
      {client.contacts && client.contacts.length > 0 && (
        <Frame>
          <FrameHeader className="py-2.5">
            <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
              Contatos Adicionais ({client.contacts.length})
            </FrameTitle>
          </FrameHeader>
          <FramePanel className="overflow-hidden">
            <LinearList>
              {client.contacts.map((contact, index) => (
                <LinearRow key={index} interactive={false} className="py-2.5">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground truncate">
                      {contact.name || "Sem nome"}
                    </p>
                    {contact.email && (
                      <p className="text-[11px] text-muted-foreground truncate">
                        {contact.email}
                      </p>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground tabular-nums shrink-0">
                    {contact.phone ? formatPhone(contact.phone) : "—"}
                  </span>
                </LinearRow>
              ))}
            </LinearList>
          </FramePanel>
        </Frame>
      )}

      {/* Endereço */}
      <Frame>
        <FrameHeader className="py-2.5">
          <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
            Endereço
          </FrameTitle>
        </FrameHeader>
        <FramePanel className="p-4">
          <div className="flex items-start gap-2.5 text-xs text-foreground">
            <MapPin className="size-3.5 text-primary mt-0.5 shrink-0" />
            <p className="leading-relaxed">{getFullAddress()}</p>
          </div>
        </FramePanel>
      </Frame>
    </div>
  );
}
