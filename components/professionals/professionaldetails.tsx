"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  UserCheck,
  MapPin,
  KeyRound,
  Loader2,
  ShieldCheck,
  Edit,
} from "lucide-react";
import {
  Frame,
  FrameHeader,
  FramePanel,
  FrameTitle,
} from "@/components/coss/frame";
import { StatusBadge } from "@/components/coss/status-badge";
import { LinearList, LinearRow } from "@/components/coss/linear-list";
import { Professional } from "@/src/types/professional";
import { Specialty } from "@/lib/generated/prisma";
import {
  addressTypes,
  formatCpf,
  formatPhone,
  pixKeyTypes,
  states,
} from "@/lib/utils";
import { toast } from "sonner";

interface ProfessionalDetailsProps {
  professional: Professional;
  specialties: Specialty[];
  onEdit?: () => void;
}

export default function ProfessionalDetails({
  professional,
  specialties,
  onEdit,
}: ProfessionalDetailsProps) {
  const [isSendingReset, setIsSendingReset] = useState(false);

  const getSpecialtyName = (id?: string | null) => {
    if (!id) return "Não informada";
    return specialties.find((s) => s.id === id)?.name || "Não informada";
  };

  const getFullAddress = () => {
    const typeLabel =
      addressTypes.find((a) => a.value === professional.address_type)?.label ||
      "";
    const stateLabel =
      states.find((s) => s.value === professional.state)?.label ||
      professional.state ||
      "";

    const parts = [
      typeLabel,
      professional.street,
      professional.number,
      professional.complement,
      professional.neighborhood,
      professional.cep,
      professional.city,
      stateLabel,
    ]
      .filter(Boolean)
      .join(", ");
    return parts || "Endereço não informado";
  };

  const handleSendPasswordReset = async () => {
    if (!professional.email) {
      toast.error("O profissional não possui e-mail cadastrado.");
      return;
    }

    setIsSendingReset(true);
    try {
      const res = await fetch("/api/clerk/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: professional.email }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao solicitar redefinição de senha");
      }

      toast.success(
        `E-mail de redefinição de senha enviado para ${professional.email}`
      );
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || "Falha ao enviar e-mail de redefinição.");
    } finally {
      setIsSendingReset(false);
    }
  };

  const certValidTo = professional.certificate_valid_to
    ? new Date(professional.certificate_valid_to)
    : null;
  const certDiffDays = certValidTo
    ? Math.ceil((certValidTo.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null;

  const pixTypeLabel =
    (professional.pix_key_type &&
      pixKeyTypes.find((p) => p.value === professional.pix_key_type)?.label) ||
    professional.pix_key_type ||
    "Chave";

  return (
    <div className="space-y-5">
      {/* Cabeçalho do Profissional */}
      <Frame>
        <FramePanel className="p-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="size-10 rounded-lg bg-accent text-accent-foreground border border-primary/20 flex items-center justify-center shrink-0">
              <UserCheck className="size-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-foreground truncate">
                  {professional.name}
                </h3>
                <StatusBadge
                  tone={professional.status === "active" ? "emerald" : "slate"}
                  dot
                >
                  {professional.status === "active" ? "Ativo" : "Inativo"}
                </StatusBadge>
              </div>
              <p className="text-xs font-medium text-primary truncate">
                {getSpecialtyName(professional.specialtyId)}
              </p>
              <p className="text-xs text-muted-foreground tabular-nums">
                Código: <strong className="text-foreground">#{professional.code}</strong> ·
                CRM/Reg:{" "}
                <strong className="text-foreground">
                  {professional.registration_number || "N/A"}
                </strong>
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

      {/* Dados Pessoais */}
      <Frame>
        <FrameHeader className="py-2.5">
          <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
            Dados Pessoais
          </FrameTitle>
        </FrameHeader>
        <FramePanel className="overflow-hidden">
          <LinearList>
            <LinearRow interactive={false} className="py-2.5">
              <span className="text-xs text-muted-foreground">CPF</span>
              <span className="text-xs font-medium text-foreground tabular-nums">
                {formatCpf(professional.cpf) || "N/A"}
              </span>
            </LinearRow>
            <LinearRow interactive={false} className="py-2.5">
              <span className="text-xs text-muted-foreground">E-mail</span>
              <span
                className="text-xs font-medium text-foreground truncate max-w-[260px]"
                title={professional.email || undefined}
              >
                {professional.email || "N/A"}
              </span>
            </LinearRow>
            <LinearRow interactive={false} className="py-2.5">
              <span className="text-xs text-muted-foreground">Telefone</span>
              <span className="text-xs font-medium text-foreground tabular-nums">
                {formatPhone(professional.phone || "") || "N/A"}
              </span>
            </LinearRow>
            {professional.birthday && (
              <LinearRow interactive={false} className="py-2.5">
                <span className="text-xs text-muted-foreground">
                  Data de Nascimento
                </span>
                <span className="text-xs font-medium text-foreground tabular-nums">
                  {new Date(professional.birthday).toLocaleDateString("pt-BR", {
                    timeZone: "UTC",
                  })}
                </span>
              </LinearRow>
            )}
          </LinearList>
        </FramePanel>
      </Frame>

      {/* Dados Financeiros & PIX */}
      <Frame>
        <FrameHeader className="py-2.5">
          <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
            Dados Financeiros & Repasse
          </FrameTitle>
        </FrameHeader>
        <FramePanel className="overflow-hidden">
          <LinearList>
            <LinearRow interactive={false} className="py-2.5">
              <span className="text-xs text-muted-foreground">
                Taxa Administrativa
              </span>
              <span className="text-xs font-semibold text-primary tabular-nums">
                {professional.admin_fee_percentage}%
              </span>
            </LinearRow>
            <LinearRow interactive={false} className="py-2.5">
              <span className="text-xs text-muted-foreground">Banco</span>
              <span className="text-xs font-medium text-foreground">
                {professional.bank || "N/A"}
              </span>
            </LinearRow>
            <LinearRow interactive={false} className="py-2.5">
              <span className="text-xs text-muted-foreground">
                Agência / Conta
              </span>
              <span className="text-xs font-medium text-foreground tabular-nums">
                Ag: {professional.agency || "N/A"} · CC:{" "}
                {professional.account || "N/A"}
              </span>
            </LinearRow>
            {professional.pix_key && (
              <LinearRow interactive={false} className="py-2.5">
                <span className="text-xs text-muted-foreground">
                  PIX ({pixTypeLabel})
                </span>
                <span
                  className="text-xs font-medium text-foreground tabular-nums truncate max-w-[240px]"
                  title={professional.pix_key}
                >
                  {professional.pix_key}
                </span>
              </LinearRow>
            )}
          </LinearList>
        </FramePanel>
      </Frame>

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

      {/* Certificado Digital ICP-Brasil */}
      <Frame>
        <FrameHeader className="py-2.5">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="size-3.5 text-primary" />
            <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
              Certificado Digital (ICP-Brasil)
            </FrameTitle>
          </div>
          {certValidTo && certDiffDays !== null ? (
            <div className="flex items-center gap-1.5">
              <StatusBadge tone="slate">
                Tipo {professional.certificate_type || "A1"}
              </StatusBadge>
              {certDiffDays < 0 ? (
                <StatusBadge tone="rose">Expirado</StatusBadge>
              ) : certDiffDays <= 30 ? (
                <StatusBadge tone="amber" className="tabular-nums">
                  Expira em {certDiffDays}d
                </StatusBadge>
              ) : (
                <StatusBadge tone="emerald">Válido</StatusBadge>
              )}
            </div>
          ) : (
            <StatusBadge tone="slate">Não cadastrado</StatusBadge>
          )}
        </FrameHeader>
        <FramePanel className="overflow-hidden">
          {certValidTo ? (
            <LinearList>
              <LinearRow interactive={false} className="py-2.5">
                <span className="text-xs text-muted-foreground">Titular</span>
                <span
                  className="text-xs font-medium text-foreground truncate max-w-[260px]"
                  title={professional.certificate_subject || undefined}
                >
                  {professional.certificate_subject || "N/A"}
                </span>
              </LinearRow>
              <LinearRow interactive={false} className="py-2.5">
                <span className="text-xs text-muted-foreground">
                  CPF Certificado
                </span>
                <span className="text-xs font-medium text-foreground tabular-nums">
                  {formatCpf(professional.certificate_cpf || "") || "N/A"}
                </span>
              </LinearRow>
              <LinearRow interactive={false} className="py-2.5">
                <span className="text-xs text-muted-foreground">
                  Emissor (AC)
                </span>
                <span
                  className="text-xs font-medium text-foreground truncate max-w-[260px]"
                  title={professional.certificate_issuer || undefined}
                >
                  {professional.certificate_issuer || "N/A"}
                </span>
              </LinearRow>
              <LinearRow interactive={false} className="py-2.5">
                <span className="text-xs text-muted-foreground">Nº Série</span>
                <span
                  className="text-xs font-medium text-foreground tabular-nums truncate max-w-[240px]"
                  title={professional.certificate_serial_number || undefined}
                >
                  {professional.certificate_serial_number || "N/A"}
                </span>
              </LinearRow>
              <LinearRow interactive={false} className="py-2.5">
                <span className="text-xs text-muted-foreground">Validade</span>
                <span className="text-xs font-medium text-foreground tabular-nums">
                  {professional.certificate_valid_from
                    ? new Date(
                        professional.certificate_valid_from
                      ).toLocaleDateString("pt-BR")
                    : "N/A"}{" "}
                  até {certValidTo.toLocaleDateString("pt-BR")}
                  {certDiffDays !== null && certDiffDays >= 0 && (
                    <span className="text-muted-foreground ml-1.5">
                      ({certDiffDays}d restantes)
                    </span>
                  )}
                </span>
              </LinearRow>
            </LinearList>
          ) : (
            <p className="p-4 text-xs text-muted-foreground">
              Nenhum certificado digital A1 ou A3 vinculado a este profissional.
            </p>
          )}
        </FramePanel>
      </Frame>

      {/* Segurança de Acesso (Clerk) */}
      <Frame>
        <FrameHeader className="py-2.5">
          <FrameTitle className="text-xs uppercase tracking-wider text-muted-foreground">
            Segurança & Acesso ao Portal
          </FrameTitle>
        </FrameHeader>
        <FramePanel className="p-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleSendPasswordReset}
            disabled={isSendingReset}
            className="w-full h-9 rounded-lg text-xs font-medium"
          >
            {isSendingReset ? (
              <>
                <Loader2 className="size-3.5 mr-2 animate-spin text-primary" />
                Enviando e-mail de redefinição...
              </>
            ) : (
              <>
                <KeyRound className="size-3.5 mr-2 text-primary" />
                Enviar E-mail de Redefinição de Senha (Clerk)
              </>
            )}
          </Button>
        </FramePanel>
      </Frame>
    </div>
  );
}
